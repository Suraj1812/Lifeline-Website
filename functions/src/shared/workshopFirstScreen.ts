/**
 * Workshop first screen (6 Nov 2026).
 *
 * For a person (not a bot) opening /workshops/:id, the page server puts three things into the HTML:
 *   1. a light copy of the workshop hero (title, date, poster, Register link) inside <div id="root">,
 *      so the workshop shows before the page code and the database answer arrive;
 *   2. the public part of the workshop record as JSON (#ll-workshop-preload), so the page code can show
 *      the full page at once instead of waiting for Firestore;
 *   3. a high-priority preload of the poster.
 * The page code moves node (1) into its own tree and replaces it with the real hero (see
 * components/workshops/WorkshopFirstScreen.tsx and services/workshopPreload.ts).
 *
 * Only imports ./workshopText (no imports either): pure string work, easy to test. Firestore rules are open, so every value is
 * treated as hostile: text is escaped, URLs are checked, and only allowlisted fields leave the server.
 */

import { WORKSHOP_TEXT, spanishWhen, toWorkshopLanguage, workshopTime } from "./workshopText";

/** Fields the page may receive before the browser reads the record itself. Never emailConfig,
 *  meetingLink or videoUrl: the page's own read fills those a moment later. */
const PRELOAD_FIELDS = [
  "title", "shortDescription", "description", "thumbnailUrl", "scheduledDate", "durationMinutes",
  "instructor", "coInstructor", "tags", "registrationUrl", "registeredCount", "maxCapacity",
  "statusOverride", "isPublished", "heroBadge", "formatLabel", "sections", "createdAt", "updatedAt",
  "language",
] as const;

export const PRELOAD_MAX_BYTES = 250 * 1024;
const MAX_DEPTH = 12;

export interface PosterSize { width: number; height: number }

export interface WorkshopPreload {
  v: 1;
  id: string;
  /** The workshop was not found or is not published: the page shows "not found" at once. */
  missing?: true;
  data?: Record<string, unknown>;
  /** The record was too big, so `sections` was left out; the page's own read brings them. */
  sectionsOmitted?: true;
  poster?: PosterSize;
}

function isTimestampLike(value: object): value is { toDate: () => Date } {
  return typeof (value as { toDate?: unknown }).toDate === "function";
}

/** Firestore values to plain JSON: timestamps become ISO strings; functions, undefined and
 *  non-finite numbers are dropped. */
export function toJsonSafe(value: unknown, depth = 0): unknown {
  if (value === null) return null;
  if (depth > MAX_DEPTH) return undefined;
  switch (typeof value) {
    case "string":
    case "boolean":
      return value;
    case "number":
      return Number.isFinite(value) ? value : undefined;
    case "object": {
      if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
      if (isTimestampLike(value)) {
        try {
          const d = value.toDate();
          return d instanceof Date && !Number.isNaN(d.getTime()) ? d.toISOString() : undefined;
        } catch {
          return undefined;
        }
      }
      if (Array.isArray(value)) {
        const out: unknown[] = [];
        for (const item of value) {
          const safe = toJsonSafe(item, depth + 1);
          if (safe !== undefined) out.push(safe);
        }
        return out;
      }
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(value as Record<string, unknown>)) {
        const safe = toJsonSafe((value as Record<string, unknown>)[key], depth + 1);
        if (safe !== undefined) out[key] = safe;
      }
      return out;
    }
    default:
      return undefined;
  }
}

/** JSON that is safe inside <script type="application/json">: no `<`, `>`, `&`, U+2028 or U+2029. */
export function serializePreload(preload: WorkshopPreload): string {
  return JSON.stringify(preload)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .split(String.fromCharCode(0x2028)).join("\\u2028")
    .split(String.fromCharCode(0x2029)).join("\\u2029");
}

function startMs(data: Record<string, unknown>): number | null {
  const raw = data.scheduledDate;
  const ms = typeof raw === "string" ? Date.parse(raw) : NaN;
  return Number.isFinite(ms) ? ms : null;
}

/**
 * The preload for one workshop record, or null when nothing should be injected (bad date).
 * `raw` is the Firestore document data; null means the document does not exist.
 */
export function buildWorkshopPreload(
  id: string,
  raw: Record<string, unknown> | null,
  poster?: PosterSize | null,
): WorkshopPreload | null {
  if (!raw) return { v: 1, id, missing: true };
  // Drafts: nothing is injected, so the page behaves exactly as today (an admin can still open it by URL).
  if (raw.isPublished !== true) return null;
  const data: Record<string, unknown> = {};
  for (const field of PRELOAD_FIELDS) {
    const safe = toJsonSafe(raw[field]);
    if (safe !== undefined) data[field] = safe;
  }
  if (startMs(data) === null) return null;
  const preload: WorkshopPreload = { v: 1, id, data };
  if (poster && poster.width > 0 && poster.height > 0) preload.poster = { width: poster.width, height: poster.height };
  if (Buffer.byteLength(serializePreload(preload), "utf8") > PRELOAD_MAX_BYTES) {
    delete data.sections;
    preload.sectionsOmitted = true;
    if (Buffer.byteLength(serializePreload(preload), "utf8") > PRELOAD_MAX_BYTES) return null;
  }
  return preload;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function text(value: unknown, max = 2000): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** An https URL, or "" (javascript:, data: and anything unparsable are refused). */
export function safeHttpsUrl(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  try {
    const u = new URL(value);
    return u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

const CT_DATE = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", year: "numeric" });
const CT_TIME = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "numeric", minute: "2-digit", hour12: true });
const CT_ZONE = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", timeZoneName: "short" });

function zoneLabel(ms: number): string {
  const part = CT_ZONE.formatToParts(new Date(ms)).find((p) => p.type === "timeZoneName");
  return part ? part.value : "CT";
}

// Copies of the hero's look: the public site's version (styles/pages.css, "One workshop", over
// styles/workshopLanding.css + WorkshopHero.tsx). The hero is dark green in both themes. The space above it is
// the site's menu, which the page code draws a moment later: 118 px from 1024 px wide (a 38 px dark row, then the
// white bar), 66 px below. Scoped to #ll-first-screen so nothing leaks into the page, except body{margin:0}, which
// Tailwind's base styles apply anyway a moment later (without it the copy moves 8 px when they arrive). Fonts come
// from the Google Fonts link in <head>. The page code adds the "Past" / "Live" badge and the recording button, which
// this copy never has, so their space is kept (min-height) and the title does not move.
const STYLE = `<style>
html,body{margin:0}
#ll-first-screen{position:relative;min-height:100vh;padding-top:66px;background:#fff;color:#fff;font-family:'Hanken Grotesk','Noto Sans Ethiopic',system-ui,sans-serif;line-height:1.6;-webkit-font-smoothing:antialiased}
#ll-first-screen,#ll-first-screen *{box-sizing:border-box;transition:none}
#ll-first-screen *{margin:0;padding:0}
#ll-first-screen img,#ll-first-screen svg{display:block}
#ll-first-screen a{text-decoration:none}
#ll-first-screen .lfs-hero{overflow:hidden;background:#12332B}
#ll-first-screen .lfs-wrap{padding:20px max(20px,(100% - 1240px)/2) 40px}
#ll-first-screen .lfs-crumbs{display:flex;align-items:center;gap:8px;margin-bottom:18px;font-size:16px;line-height:1.55;color:#BCD3CA}
#ll-first-screen .lfs-crumbs a{color:#BCD3CA}
#ll-first-screen .lfs-crumbs span{max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff}
#ll-first-screen .lfs-grid{display:grid;grid-template-columns:1fr;gap:18px;align-items:center}
#ll-first-screen .lfs-badges{order:-2;min-height:27.75px;display:flex;flex-wrap:wrap;align-items:center;gap:12px}
#ll-first-screen .lfs-media{order:-1;display:flex;justify-content:flex-start;max-width:560px}
#ll-first-screen .lfs-copy{order:0;display:flex;flex-direction:column}
#ll-first-screen .lfs-copy h1{order:1}
#ll-first-screen .lfs-pills{order:2}
#ll-first-screen .lfs-ctas{order:3}
#ll-first-screen .lfs-sub{order:4}
#ll-first-screen .lfs-free{color:#E8B44D;font-size:17px;font-weight:600;line-height:1.6}
#ll-first-screen .lfs-status{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border-radius:6px;background:rgba(255,255,255,.14);font-size:15px;line-height:1.45;font-weight:600;color:#fff}
#ll-first-screen .lfs-status i{display:inline-flex;width:8px;height:8px;border-radius:9999px;background:#9AD6C4}
#ll-first-screen .lfs-poster-link{display:block;width:100%;max-width:560px;border-radius:8px}
#ll-first-screen .lfs-poster{width:100%;max-width:560px;height:auto;border-radius:8px;object-fit:contain}
#ll-first-screen h1{font-weight:600;color:#fff;font-size:clamp(2.1rem,3.7vw,3.25rem);line-height:1.08;letter-spacing:-.024em;text-wrap:balance}
#ll-first-screen .lfs-sub{margin-top:24px;max-width:48ch;font-size:19px;color:#DCEAE4;text-wrap:pretty}
#ll-first-screen .lfs-pills{margin-top:20px;display:flex;flex-direction:column;gap:6px 28px;list-style:none}
#ll-first-screen .lfs-pills li{padding:2px 0;font-size:17px;font-weight:600;color:#fff}
#ll-first-screen .lfs-pills li span{font-weight:400;color:#DCEAE4}
#ll-first-screen .lfs-ctas{margin-top:24px;display:flex;flex-wrap:wrap;gap:12px}
#ll-first-screen .lfs-ctas:empty{min-height:54px}
#ll-first-screen .lfs-ctas a{display:inline-flex;flex:1 1 100%;align-items:center;justify-content:center;min-height:54px;padding:10px 26px;border:1px solid #fff;border-radius:8px;background:#fff;font-size:17px;font-weight:600;color:#12332B}
#ll-first-screen .lfs-ctas .lfs-ghost{border-color:rgba(255,255,255,.6);background:none;color:#fff}
@media (min-width:640px){
#ll-first-screen .lfs-pills{flex-flow:row wrap}
#ll-first-screen .lfs-ctas a{flex:none}
}
@media (min-width:900px){
#ll-first-screen .lfs-wrap{padding-top:44px;padding-bottom:60px}
#ll-first-screen .lfs-crumbs{margin-bottom:26px}
#ll-first-screen .lfs-crumbs span{max-width:44ch}
#ll-first-screen .lfs-grid{grid-template-columns:1.05fr .95fr;column-gap:56px;row-gap:16px}
#ll-first-screen .lfs-badges{grid-column:1;grid-row:1;order:0}
#ll-first-screen .lfs-copy{grid-column:1;grid-row:2;order:0;display:block}
#ll-first-screen .lfs-sub{margin-top:20px}
#ll-first-screen .lfs-pills{margin-top:30px}
#ll-first-screen .lfs-ctas{margin-top:34px}
#ll-first-screen .lfs-media{grid-column:2;grid-row:1/span 2;order:0;align-self:center;max-width:none}
#ll-first-screen .lfs-poster-link,#ll-first-screen .lfs-poster{max-width:none}
}
@media (min-width:1024px){
#ll-first-screen{padding-top:118px}
#ll-first-screen:before{content:"";position:absolute;top:0;left:0;right:0;height:38px;background:#12332B}
}
#ll-first-screen.lfs-dark{background:#14211E}
</style>`;

// Light or dark, decided like components/ThemeContext.tsx (light, unless the stored 'theme' is dark), before any
// hero markup is parsed. It also sets html.dark early, so the page does not fade from light to dark later. ES5.
const THEME_SCRIPT = `<script>(function(){try{if(localStorage.getItem('theme')==='dark'){document.currentScript.parentNode.className+=' lfs-dark';document.documentElement.classList.add('dark');}}catch(x){}})();</script>`;

// Shows the date in the visitor's own time zone (same format as utils/workshopStatus.ts), hides Register
// once the workshop has started, and answers a tap on Register before the page code has arrived. ES5.
const SCRIPT = `<script>(function(){try{
var r=document.getElementById('ll-first-screen');if(!r)return;
var s=Date.parse(r.getAttribute('data-start'));var m=Number(r.getAttribute('data-minutes'))||60;if(!isFinite(s))return;
if(r.getAttribute('lang')==='es'){
var o2={hour:'numeric',minute:'2-digit',hour12:true};var o3={hour:'numeric',minute:'2-digit',hour12:true,timeZone:'America/Chicago'};
var cen=new Intl.DateTimeFormat('es-US',o3).format(new Date(s));var own=new Intl.DateTimeFormat('es-US',o2).format(new Date(s));
var l=r.querySelector('[data-lfs-local]');if(l&&own&&own!==cen)l.textContent=' ('+own+' en tu hora)';
}else{
var D=function(o){return new Intl.DateTimeFormat('en-US',o)};
var tm={hour:'numeric',minute:'2-digit',hour12:true};
var z=(D({timeZoneName:'short'}).formatToParts(new Date()).filter(function(p){return p.type==='timeZoneName'})[0]||{}).value||'';
var w=r.querySelector('[data-lfs-when]');if(w){w.firstChild.nodeValue=D({weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(new Date(s))+' \\u00b7 '+D(tm).format(new Date(s));var ws=w.querySelector('span');if(ws){ws.textContent=z?' \\u00b7 '+z:'';}}
var e=r.querySelector('[data-lfs-end]');if(e)e.textContent=' \\u00b7 ends '+D(tm).format(new Date(s+m*60000));
}
var c=r.querySelector('[data-lfs-register]');var op=r.getAttribute('data-opening')||'';if(c){if(Date.now()>=s){c.style.display='none';}else{c.addEventListener('click',function(){c.textContent=op;});}}
}catch(x){}})();</script>`;

const HOME_ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>';
const CHEVRON = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>';

function firstVisibleSectionId(data: Record<string, unknown>): string {
  const sections = Array.isArray(data.sections) ? data.sections : [];
  for (const s of sections) {
    if (s && typeof s === "object" && (s as Record<string, unknown>).isVisible !== false) {
      const id = (s as Record<string, unknown>).id;
      return typeof id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : "";
    }
  }
  return "";
}

/** The hero copy. `nowMs` decides whether Register shows (only before the start). */
export function renderWorkshopFirstScreenHtml(preload: WorkshopPreload, nowMs: number): string {
  const data = preload.data || {};
  const start = startMs(data);
  if (preload.missing || start === null) return "";
  const raw = typeof data.durationMinutes === "number" && data.durationMinutes > 0 ? Math.round(data.durationMinutes) : 60;
  const minutes = Math.min(raw, 7 * 24 * 60);
  const title = escapeHtml(text(data.title, 300));
  const sub = escapeHtml(text(data.shortDescription, 600));
  const badge = escapeHtml(text(data.heroBadge, 60));
  const format = escapeHtml(text(data.formatLabel, 80));
  const poster = safeHttpsUrl(data.thumbnailUrl);
  const override = data.statusOverride;
  const isUpcoming = nowMs < start && override !== "live" && override !== "past";
  const date = new Date(start);
  const end = new Date(start + minutes * 60000);
  const size = preload.poster ? ` width="${preload.poster.width}" height="${preload.poster.height}"` : "";
  const sectionId = firstVisibleSectionId(data);
  const lang = toWorkshopLanguage(data.language);
  const t = WORKSHOP_TEXT[lang];
  const es = lang === "es";
  // Spanish: the poster's US Central time; the script adds the visitor's own time when it differs.
  const when = es
    ? `${escapeHtml(spanishWhen(date).main)}<span data-lfs-local></span>`
    : `${escapeHtml(`${CT_DATE.format(date)} · ${CT_TIME.format(date)}`)}<span> · ${escapeHtml(zoneLabel(start))}</span>`;
  const length = es
    ? `${escapeHtml(t.minutes(minutes))}<span data-lfs-end>${escapeHtml(t.ends(workshopTime(end, "es", "America/Chicago")))}</span>`
    : `${minutes} minutes<span data-lfs-end> · ends ${escapeHtml(CT_TIME.format(end))}</span>`;
  const img = poster ? `<img class="lfs-poster" src="${escapeHtml(poster)}" alt="" fetchpriority="high" decoding="async"${size}>` : "";
  // The poster's own "Regístrate" is part of the picture: the whole poster goes to the form while upcoming.
  const media = img && isUpcoming ? `<a href="#wk-register" class="lfs-poster-link" aria-hidden="true" tabindex="-1">${img}</a>` : img;
  return [
    `<div id="ll-first-screen"${es ? ' lang="es"' : ""} data-workshop-id="${escapeHtml(preload.id)}" data-start="${escapeHtml(date.toISOString())}" data-minutes="${minutes}" data-opening="${escapeHtml(t.openingForm)}">`,
    STYLE,
    THEME_SCRIPT,
    `<header class="lfs-hero"><div class="lfs-wrap">`,
    `<nav aria-label="${escapeHtml(t.breadcrumbAria)}" class="lfs-crumbs"><a href="/" aria-label="${escapeHtml(t.homeAria)}">${HOME_ICON}</a>${CHEVRON}<a href="/workshops">${escapeHtml(t.workshops)}</a>${CHEVRON}<span>${title}</span></nav>`,
    `<div class="lfs-grid">`,
    `<div class="lfs-badges">${badge ? `<span class="lfs-free">${badge}</span>` : ""}${isUpcoming ? `<span class="lfs-status"><i></i>${escapeHtml(t.statusUpcoming)}</span>` : ""}</div>`,
    `<div class="lfs-copy"><h1>${title}</h1>${sub ? `<p class="lfs-sub">${sub}</p>` : ""}`,
    `<ul class="lfs-pills"><li data-lfs-when>${when}</li>`,
    `<li>${length}</li>${format ? `<li>${format}</li>` : ""}</ul>`,
    `<div class="lfs-ctas">${isUpcoming ? `<a href="#wk-register" class="lfs-cta" data-lfs-register>${escapeHtml(t.ctaRegister)}</a>` : ""}${sectionId ? `<a href="#wk-section-${sectionId}" class="lfs-ghost">${es ? escapeHtml(t.seeWhatsInside) : "See what&rsquo;s inside"}</a>` : ""}</div>`,
    `</div>`,
    `<div class="lfs-media">${media}</div>`,
    `</div></div></header>`,
    SCRIPT,
    `</div>`,
  ].join("");
}

const ROOT_ANCHOR = '<div id="root"></div>';

/**
 * Puts the first screen, the preload JSON and the poster preload into the page. Returns null when the page
 * does not have the exact anchors (then the caller sends the page unchanged). Every insert uses a replacer
 * function, so a `$&` or `$'` in a workshop title cannot copy parts of the page.
 */
export function injectWorkshopFirstScreen(html: string, preload: WorkshopPreload, nowMs: number): string | null {
  if (html.indexOf(ROOT_ANCHOR) === -1 || html.indexOf("</body>") === -1 || html.indexOf("</head>") === -1) return null;
  const screen = renderWorkshopFirstScreenHtml(preload, nowMs);
  const json = `<script id="ll-workshop-preload" type="application/json">${serializePreload(preload)}</script>`;
  const poster = preload.data ? safeHttpsUrl(preload.data.thumbnailUrl) : "";
  let out = html;
  if (poster) {
    const link = `<link rel="preload" as="image" href="${escapeHtml(poster)}" fetchpriority="high">`;
    out = out.replace("</head>", () => `${link}</head>`);
  }
  if (screen) out = out.replace(ROOT_ANCHOR, () => `<div id="root">${screen}</div>`);
  out = out.replace("</body>", () => `${json}</body>`);
  return out;
}

/** Reads an image's size from its first bytes (JPEG, PNG, WebP), or null. */
export function readImageSize(bytes: Uint8Array): PosterSize | null {
  const b = bytes;
  const ok = (w: number, h: number): PosterSize | null => (w > 0 && h > 0 && w < 20000 && h < 20000 ? { width: w, height: h } : null);
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return ok((b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19], (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23]);
  }
  if (b.length >= 30 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    const kind = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (kind === "VP8X") return ok(1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16)));
    if (kind === "VP8 ") return ok((b[26] | (b[27] << 8)) & 0x3fff, (b[28] | (b[29] << 8)) & 0x3fff);
    if (kind === "VP8L") {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return ok((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
    }
    return null;
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker === 0xff) { i += 1; continue; }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return ok((b[i + 7] << 8) | b[i + 8], (b[i + 5] << 8) | b[i + 6]);
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
  }
  return null;
}
