/**
 * Workshop page sections — the orderable storytelling band on /workshops/:id.
 *
 * Deliberately NOT shared with types/program.ts. A workshop page has fixed chrome
 * (hero, date/time, hosts, registration form) rendered from the Workshop record;
 * only this middle band is authored. Reusing ProgramSection would drag in 17 types
 * that make no sense here (pricing, enrollment CTA, immersive gallery) and would
 * couple two independently-evolving page builders.
 *
 * This file is the single shared contract between the public renderers
 * (components/workshops/sections/*) and the admin builder
 * (components/admin/workshops/*). It imports nothing, so it can never participate
 * in a circular dependency — in particular the Lucide icon for each type lives in
 * the registry, never here.
 */

// ─── Tokens ──────────────────────────────────────────────────────────────────

/**
 * Accent colours are a closed union, never an author-supplied hex.
 *
 * Two reasons. Tailwind is the CDN JIT build (index.html:298) with no purge, so a
 * class name interpolated from author input cannot be compiled — the renderer must
 * hold literal strings in a static map. And a closed set keeps the page on-brand
 * without handing marketing a colour picker.
 */
export type WorkshopAccent = 'turquoise' | 'leaf' | 'yellow';

/** Background tint for a full-bleed band. */
export type WorkshopTint = 'cream' | 'sky' | 'surface' | 'leaf-soft' | 'turquoise-soft';

/** Rotation used when a row/card does not name its own accent. */
export const WORKSHOP_ACCENT_CYCLE: readonly WorkshopAccent[] = [
  'turquoise',
  'leaf',
  'yellow',
];

// ─── Length caps ─────────────────────────────────────────────────────────────

/**
 * Sections are embedded in the workshop document, which Firestore caps at 1 MB.
 * The admin has no maxLength on any field today, so without these an author can
 * paste an article and hit an opaque write failure. These are also the numbers the
 * pre-save size guard and the editors share — change them in one place.
 *
 * The mobile app downloads the ENTIRE workshops collection with no limit
 * (workshop_repository.dart:239,273,312,370 and a .snapshots() stream at L637), so
 * every byte here is downloaded by every app client on every listen.
 */
export const WORKSHOP_SECTION_LIMITS = {
  heading: 160,
  intro: 600,
  body: 4000,
  cardBody: 600,
  itemTitle: 160,
  itemBody: 1200,
  timeLabel: 40,
  stopLabel: 60,
  statValue: 24,
  statLabel: 80,
  quote: 1000,
  authorName: 80,
  note: 200,
  /**
   * Uploaded HTML, in BYTES. Was 20,000 characters, enforced by the textarea's
   * maxLength — which SILENTLY discarded everything past the cap on paste. A real
   * designer upload (27.8 KB) lost its last 28%: two testimonials, the whole FAQ and
   * the <script> block, with no error shown. Now 100 KB, and enforced at write time
   * with a message instead of by truncation. Images belong as URLs; pasted base64 is
   * what would blow through this.
   */
  customHtml: 100 * 1024, // shows as "100 KB" — 100_000 displayed as a confusing "98 KB"
} as const;

/** Whole-array ceiling, checked before write. Well under Firestore's 1 MB document limit. */
export const WORKSHOP_SECTIONS_MAX_BYTES = 700_000;

// ─── Base ────────────────────────────────────────────────────────────────────

/** Mirrors types/program.ts BaseSection (L59-64) so the admin mental model transfers. */
export interface WorkshopBaseSection {
  id: string;
  type: string;
  order: number;
  isVisible: boolean;
}

// ─── 1. statement ────────────────────────────────────────────────────────────

export interface WorkshopStatementCard {
  heading: string;
  body: string;
  /** Coloured top border. Falls back to the accent cycle by index when absent. */
  accent?: WorkshopAccent;
}

export interface WorkshopStatementSection extends WorkshopBaseSection {
  type: 'statement';
  heading: string;
  body?: string;
  /** 0-2 supporting cards. The row is omitted entirely when empty. */
  cards?: WorkshopStatementCard[];
}

// ─── 2. agenda ───────────────────────────────────────────────────────────────

export interface WorkshopAgendaItem {
  /** "0-10 min". Free text — hosts also write "Opening", "Q&A". */
  timeLabel: string;
  title: string;
  description?: string;
  accent?: WorkshopAccent;
}

export interface WorkshopAgendaSection extends WorkshopBaseSection {
  type: 'agenda';
  heading: string;
  intro?: string;
  items: WorkshopAgendaItem[];
}

// ─── 3. pathway ──────────────────────────────────────────────────────────────

export interface WorkshopPathwayStop {
  label: string;
}

export interface WorkshopPathwaySection extends WorkshopBaseSection {
  type: 'pathway';
  heading: string;
  body?: string;
  stops: WorkshopPathwayStop[];
  /** Which stop gets the emphasised marker. Defaults to 0 when absent or out of range. */
  emphasisIndex?: number;
}

// ─── 4. checklist ────────────────────────────────────────────────────────────

export interface WorkshopChecklistItem {
  text: string;
  accent?: WorkshopAccent;
}

export interface WorkshopChecklistSection extends WorkshopBaseSection {
  type: 'checklist';
  heading: string;
  /**
   * An exact substring of `heading` that the renderer wraps in the highlight style.
   * A substring rather than markup, so the value stays plain text and the public
   * page never parses HTML. The renderer highlights the FIRST match only and
   * no-ops when the substring is absent.
   */
  headingHighlight?: string;
  intro?: string;
  items: WorkshopChecklistItem[];
}

// ─── 5. stats ────────────────────────────────────────────────────────────────

export interface WorkshopStatItem {
  /** "94%", "1,200+", "3x" — a string, because the unit is part of the design. */
  value: string;
  label: string;
}

export interface WorkshopTestimonial {
  quote: string;
  authorName: string;
  /** Avatar fallback; derived from authorName by the editor when left blank. */
  authorInitials?: string;
  note?: string;
}

export interface WorkshopStatsSection extends WorkshopBaseSection {
  type: 'stats';
  heading?: string;
  intro?: string;
  /** The design is a 3-up row. The renderer tolerates 1, 2 or 4+. */
  stats: WorkshopStatItem[];
  testimonial?: WorkshopTestimonial;
}

// ─── 6. faq ──────────────────────────────────────────────────────────────────

export interface WorkshopFaqItem {
  question: string;
  answer: string;
}

export interface WorkshopFaqSection extends WorkshopBaseSection {
  type: 'faq';
  heading?: string;
  items: WorkshopFaqItem[];
}

// ─── 7. richText ─────────────────────────────────────────────────────────────

export interface WorkshopRichTextSection extends WorkshopBaseSection {
  type: 'richText';
  heading?: string;
  /**
   * PLAIN TEXT, never HTML. Blank lines split paragraphs in the renderer.
   *
   * This is load-bearing, not a preference: the auto-derived fallback for a
   * workshop with no authored sections carries `workshop.description` through this
   * type, and WorkshopDetailPage.tsx:224 renders that field as plain text today.
   * Switching to innerHTML would change how every existing workshop's copy renders.
   * The `custom` type is the escape hatch for real HTML.
   */
  body: string;
  tint: WorkshopTint;
}

// ─── 8. custom ───────────────────────────────────────────────────────────────

/**
 * Proof for the mobile app that staff approved this exact HTML. Made by the server
 * (POST /api/workshops/:id/sign-sections) with a key no client can read, over the
 * workshop id, the section id and the html, so it is void as soon as any of them changes.
 *
 * The app renders pasted HTML only with a valid one, because `workshops` is writable by
 * any signed-in client. The admin editor checks it with the server's public key
 * (services/workshopHtmlSignatureRules.ts); a stored object alone proves nothing. The
 * public page renders the section with or without it.
 *
 * It does NOT say who signed. This document is world-readable, and a list of signer uids
 * tells an attacker which accounts to go after. The server logs the signer.
 */
export interface WorkshopHtmlSignature {
  v: 1;
  keyId: string;
  /** base64 of the 64 raw signature bytes. */
  sig: string;
  /** ISO time. */
  signedAt: string;
}

/**
 * The section as it may be written: its signature without `signedBy`. An earlier build
 * stored the signer's uid there. The write path calls this, so a stored `signedBy` is gone
 * the next time its workshop is saved. Everything else is kept, and the signature is as
 * good as before: who signed was never part of what is signed. Returns the same object
 * when there is nothing to drop.
 */
export function withoutSignedBy<T extends object>(section: T): T {
  const signature = (section as { signature?: unknown }).signature;
  if (!signature || typeof signature !== 'object' || !('signedBy' in signature)) return section;
  const { signedBy: _signedBy, ...kept } = signature as Record<string, unknown>;
  return { ...section, signature: kept };
}

export interface WorkshopCustomSection extends WorkshopBaseSection {
  type: 'custom';
  /**
   * A full HTML document or a fragment, rendered in a SANDBOXED IFRAME — see
   * components/workshops/sections/customSectionDocument.ts. Its scripts run and its
   * CSS applies, but only inside the frame, which has an opaque origin and cannot
   * reach the page, cookies, localStorage or the Firebase session.
   *
   * This superseded a dangerouslySetInnerHTML renderer, under which scripts never ran,
   * the upload's CSS restyled the whole site, and — because firestore.rules is a
   * wildcard — anyone able to write a workshop could run script as the visitor.
   * Capped at WORKSHOP_SECTION_LIMITS.customHtml bytes.
   */
  html: string;
  /** For `html` exactly as stored. The editor drops it when the HTML is edited. */
  signature?: WorkshopHtmlSignature | null;
}

// ─── Union ───────────────────────────────────────────────────────────────────

export type WorkshopSection =
  | WorkshopStatementSection
  | WorkshopAgendaSection
  | WorkshopPathwaySection
  | WorkshopChecklistSection
  | WorkshopStatsSection
  | WorkshopFaqSection
  | WorkshopRichTextSection
  | WorkshopCustomSection;

export type WorkshopSectionType = WorkshopSection['type'];

/** Display order in the "Add section" picker — the authoring order of the design. */
export const WORKSHOP_SECTION_TYPES = [
  'statement',
  'agenda',
  'pathway',
  'checklist',
  'stats',
  'faq',
  'richText',
  'custom',
] as const satisfies readonly WorkshopSectionType[];

export function isWorkshopSectionType(value: unknown): value is WorkshopSectionType {
  return (
    typeof value === 'string' &&
    (WORKSHOP_SECTION_TYPES as readonly string[]).includes(value)
  );
}

// ─── Ids ─────────────────────────────────────────────────────────────────────

/**
 * Section id.
 *
 * Programs use `section_${Date.now()}_${Math.random().toString(36).substr(2,9)}`
 * (types/program.ts:423). Differences here, and why:
 *  - `substr` is deprecated; `slice` is the modern equivalent.
 *  - `Date.now()` alone collides when a starter preset creates seven sections in
 *    one synchronous loop — every one lands in the same millisecond, so only the
 *    random tail separates them. crypto.randomUUID is used when available.
 *  - crypto.randomUUID needs a secure context, so the Math.random branch still
 *    covers http staging.
 *  - `ws_` prefix rather than `section_`, so it is obvious in the Firestore console
 *    that this is a workshop section and not a program one.
 */
export function createWorkshopSectionId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14).padEnd(12, '0');
  return `ws_${Date.now().toString(36)}_${rand}`;
}

// ─── Read-path normalisation ─────────────────────────────────────────────────

/**
 * Normalise `sections` coming out of Firestore. Called by docToWorkshop.
 *
 * Returns `undefined` when the field is absent or not an array — the renderer
 * treats that as "never authored" and derives a body from the Workshop record.
 * Returns `[]` when the author deleted every section — the renderer shows an empty
 * band. That distinction is load-bearing; do not collapse `undefined` into `[]`.
 *
 * Unknown `type` values are KEPT, not dropped. `workshops` is a shared, unprefixed
 * collection, so a staging admin on a newer bundle may save a section type that
 * production does not know about yet. Dropping it here would silently destroy that
 * work the next time a production admin pressed Save. The registry lookup returning
 * undefined is the single guard for both render and edit.
 *
 * Entries that can never render meaningfully — null, non-objects, anything without
 * a string `type` — are dropped.
 */
export function normalizeWorkshopSections(raw: unknown): WorkshopSection[] | undefined {
  if (!Array.isArray(raw)) return undefined;

  const cleaned = raw
    .filter(
      (item): item is Record<string, unknown> =>
        !!item &&
        typeof item === 'object' &&
        !Array.isArray(item) &&
        typeof (item as { type?: unknown }).type === 'string'
    )
    .map((item, index) => ({
      // The spread keeps every stored field, including a custom section's `signature`.
      ...item,
      id:
        typeof item.id === 'string' && item.id
          ? item.id
          : createWorkshopSectionId(),
      order: typeof item.order === 'number' ? item.order : index,
      isVisible: item.isVisible !== false,
    })) as WorkshopSection[];

  // Renumber on read so a duplicate or gapped `order` can never produce a
  // nondeterministic render. That is the exact bug the program builder ships:
  // ProgramEditPage.tsx:96 sets order = sections.length on add and never
  // renumbers on delete.
  return cleaned
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((section, i) => (section.order === i ? section : { ...section, order: i }));
}

/** True when the array holds a type this bundle can neither render nor edit. */
export function hasUnknownWorkshopSections(sections?: WorkshopSection[]): boolean {
  return !!sections?.some((section) => !isWorkshopSectionType(section.type));
}

/**
 * Visible sections in render order.
 *
 * Note the caller must decide "authored" from the RAW array, not from this result:
 * a workshop whose sections are all hidden is still authored, and must render an
 * empty band rather than falling back to the derived description.
 */
export function visibleWorkshopSections(sections?: WorkshopSection[]): WorkshopSection[] {
  return (sections ?? [])
    .filter((section) => section.isVisible)
    .sort((a, b) => a.order - b.order);
}

/** True when an author has ever built this page, regardless of what is hidden. */
export function hasAuthoredWorkshopSections(sections?: WorkshopSection[]): boolean {
  return Array.isArray(sections) && sections.length > 0;
}
