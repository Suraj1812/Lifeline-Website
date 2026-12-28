import { createHash } from 'node:crypto';
import { SITE_CHROME_BUILT_IN_NAV, SITE_CHROME_FALLBACK_FOOTER, SITE_CHROME_NAV_TEMPLATES, SITE_CHROME_YEAR_TOKEN } from './siteChromeFallback.generated.ts';
import { escapeLikeReact, navigationFromDocs, renderSiteNav, siteNavItems, type SiteCmsNavItem } from '../../site-chrome/fallback/navMarkup.ts';

// The website's real Navbar and Footer on server-rendered blog pages.
// The HTML carries a static render of both (generated from the React components by `npm run build:chrome`),
// so the page is complete and crawlable without JavaScript. /site-chrome/chrome.js then mounts the React
// versions and hides the static ones in the same frame (site-chrome/SiteChrome.tsx).

// Measured on the SPA: the fixed Navbar is 88px tall below 1024px and 90px from 1024px up (74/76px once scrolled).
export const SITE_NAV_HEIGHT = { base: 88, desktop: 90 };
// The Navbar and Footer only use Plus Jakarta Sans (the SPA's font-sans, same weights as index.html); the blog
// pages load their own article fonts.
const SITE_FONTS = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap';

// Applies the visitor's theme (components/ThemeContext.tsx: light, unless localStorage "theme" is "dark")
// before the first paint, so readers who chose dark never see a light flash. Its hash is in the CSP below.
export const SITE_CHROME_INLINE_SCRIPT = "(function(){try{document.documentElement.classList.toggle('dark',localStorage.getItem('theme')==='dark')}catch(e){}})();";
const INLINE_SCRIPT_HASH = `'sha256-${createHash('sha256').update(SITE_CHROME_INLINE_SCRIPT).digest('base64')}'`;

// Reserves the fixed navbar's height in the flow, exposes it to the blog CSS, and hides the static chrome once
// React has taken over. The height is fixed and clipped (the navbar itself is position:fixed, so it isn't) so
// that if chrome.css ever fails to load, the unstyled fallback can't push the article down.
// The Google Translate rules match index.html (hide Google's banner and its body offset).
const CRITICAL_CSS = [
  `#lifeline-site-nav{display:block;position:relative;z-index:1000;height:${SITE_NAV_HEIGHT.base}px;overflow:hidden}`,
  // The navbar is transparent at the top, so its band carries the blog's page colour; over an imported design it stays readable.
  '#lifeline-site-nav{background:#F7FAF8}html.dark #lifeline-site-nav{background:#0F1419}',
  // The Footer's top margin shows whatever is behind it: the same page colour, never an imported design's own background.
  '#lifeline-site-footer{display:flow-root;background:#F7FAF8}html.dark #lifeline-site-footer{background:#0F1419}',
  `:root{--lifeline-nav-offset:${SITE_NAV_HEIGHT.base}px}`,
  'html{scroll-padding-top:calc(var(--lifeline-nav-offset) + 16px)}',
  `@media (min-width:1024px){#lifeline-site-nav{height:${SITE_NAV_HEIGHT.desktop}px}:root{--lifeline-nav-offset:${SITE_NAV_HEIGHT.desktop}px}}`,
  'html[data-lifeline-chrome=ready] #lifeline-site-nav>[data-lsc-fallback],html[data-lifeline-chrome=ready] #lifeline-site-footer>[data-lsc-fallback]{display:none!important}',
  '.goog-te-banner-frame,.skiptranslate,.goog-te-gadget,#goog-gt-tt,.goog-te-balloon-frame,.goog-tooltip,.goog-tooltip:hover{display:none!important}',
  'body{top:0!important}',
  '.goog-text-highlight{background:none!important;box-shadow:none!important}',
].join('');

export function siteChromeHead(): string {
  return `<script>${SITE_CHROME_INLINE_SCRIPT}</script>`
    + '<link rel="icon" type="image/png" href="/favicon.png">'
    + '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
    + `<link rel="stylesheet" href="${SITE_FONTS.replace(/&/g, '&amp;')}">`
    + '<link rel="stylesheet" href="/site-chrome/chrome.css">'
    + `<style>${CRITICAL_CSS}</style>`
    + '<script type="module" src="/site-chrome/chrome.js" defer></script>';
}

// The SPA's CMS navigation (lifeline_navigation). The blog function refreshes it (blog/functions/src/app.ts); until
// then, and in the local studio, the navbar lists the built-in menu, exactly as the SPA does with no CMS items.
let cmsNavigation: SiteCmsNavItem[] = [];
export function setSiteChromeNavigation(items: SiteCmsNavItem[]): void {
  cmsNavigation = items;
}
export const siteNavigationFromDocs = navigationFromDocs;

// The static navbar lists the same menu the React Navbar will, and hands those items to it
// (data-lsc-navigation), so the takeover changes nothing and readers without JavaScript get the real menu.
export function siteChromeNav(): string {
  const { desktop, mobile } = siteNavItems(cmsNavigation, SITE_CHROME_BUILT_IN_NAV);
  const data = cmsNavigation.length > 0 ? ` data-lsc-navigation="${escapeLikeReact(JSON.stringify(cmsNavigation))}"` : '';
  return `<div id="lifeline-site-nav"${data}>${renderSiteNav(SITE_CHROME_NAV_TEMPLATES, desktop, mobile)}</div>`;
}

export function siteChromeFooter(): string {
  return `<div id="lifeline-site-footer">${SITE_CHROME_FALLBACK_FOOTER.split(SITE_CHROME_YEAR_TOKEN).join(String(new Date().getUTCFullYear()))}</div>`;
}

// Public blog pages are cached by the CDN for 60s, so this is an allowlist with no per-request nonce.
// Scheme-less Translate hosts match the page's own scheme (https in production, http on the local dev server,
// where the Translate widget's protocol-relative script URL resolves to http).
const TRANSLATE_HOSTS = 'translate.google.com translate.googleapis.com translate-pa.googleapis.com';
// The Translate widget runs one inline script: its JSONP loader, inside an about:srcdoc iframe that inherits this
// policy. Hash of Google's current loader (widget build vTE_20260916, found by loading the real widget under this
// CSP). If Google changes it, translation on blog pages stops (Chrome logs the new hash) until this is updated.
const TRANSLATE_LOADER_HASH = "'sha256-R6kjt5FwTd5vAw94Q08NLDZsSaGTzg4NsdIfKtECSp0='";
const FIREBASE_APIS = 'https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebasestorage.googleapis.com';
// Google Analytics 4, loaded by chrome.js only after the reader agrees (site-chrome/analyticsLoader.ts): the tag
// from googletagmanager, its hits to the regional google-analytics and analytics.google hosts. Ad consent is never
// granted on blog pages, so no ad host is allowed: GA4's copy of each hit to www.google.com/g/collect (for the
// linked Google Ads account) is blocked on purpose, and the browser logs one line for it. This rule covers written
// articles and listings only. Imported designs run as made under importedPageCsp (blog/core/importedPage.ts), so on
// them that copy goes through (accepted 2026-10-16).
const GA4_TAG_HOST = 'https://www.googletagmanager.com';
const GA4_COLLECT_HOSTS = 'https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com';

export function publicPageCsp(_origin: string): string {
  return [
    "default-src 'none'",
    // apis.google.com: Firebase Auth loads Google's iframe helper on Safari and every mobile browser (and it pings back, below).
    `script-src 'self' ${INLINE_SCRIPT_HASH} ${TRANSLATE_LOADER_HASH} ${TRANSLATE_HOSTS} www.gstatic.com https://apis.google.com ${GA4_TAG_HOST}`,
    "style-src 'self' 'unsafe-inline' https:",
    "img-src 'self' https: data:",
    "font-src 'self' https: data:",
    `connect-src 'self' ${FIREBASE_APIS} https://apis.google.com ${TRANSLATE_HOSTS} ${GA4_COLLECT_HOSTS}`,
    "frame-src 'self' https://*.firebaseapp.com translate.google.com",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; ');
}
