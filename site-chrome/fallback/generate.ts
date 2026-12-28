import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createServer, type Plugin } from 'vite';
import { renderDropdownPanel, renderMobileMenu, renderSiteNav, type SiteCmsNavItem, type SiteNavItem, type SiteNavTemplates } from './navMarkup';
import { YEAR_TOKEN, type ChromeFallbackParts } from './parts';

// Builds what blog/server/siteChrome.ts serves inside #lifeline-site-nav and #lifeline-site-footer until the
// React chrome takes over: the real Navbar/Footer rendered in Node, with <details> versions of the menus that
// need JavaScript, so the takeover is invisible and the menus still work without JavaScript. The navbar's menu
// items are filled in per request (the CMS navigation), so it is stored as a skeleton plus item templates cut
// from a render of the real Navbar, and checked against that Navbar before it is written.

export const GENERATED_FALLBACK_PATH = 'blog/server/siteChromeFallback.generated.ts';
// The blog pages link their stylesheet with this file's content hash (blog/server/articleParts.ts), so a release
// reaches readers at once instead of after the browser's cached copy expires.
export const BLOG_STYLESHEET_PATH = 'public/styles/blog-article.css';
export const blogStylesheetVersion = (root: string) => createHash('sha256').update(readFileSync(path.join(root, BLOG_STYLESHEET_PATH))).digest('hex').slice(0, 10);

export interface SiteChromeFallback {
  templates: SiteNavTemplates;
  builtInNav: SiteNavItem[];
  footer: string;
  stylesheetVersion: string;
}

// One CMS menu with every item shape the Navbar renders, used to cut the templates: a link, the active link,
// a dropdown, the active dropdown (its child is the current page) and an external link.
const TOKEN = (index: number) => `LSCLABEL${index}`;
export const TOKEN_NAVIGATION: SiteCmsNavItem[] = [
  { href: '/lsc-href-0', children: [] },
  { href: '/blog', children: [] },
  { href: '/lsc-href-2', children: [{ label: 'LSCCHILD2', href: '/lsc-child-2' }] },
  { href: '/lsc-href-3', children: [{ label: 'LSCCHILD3', href: '/blog' }] },
  { href: 'https://lsc.example/lsc-href-4', children: [] },
].map((item, index) => ({ ...item, id: `lsc-${index}`, label: TOKEN(index), order: index, showInHeader: true, showInMobile: true }));

function replaceOnce(html: string, search: string | RegExp, replacement: (match: string, ...groups: string[]) => string, label: string): string {
  const matches = typeof search === 'string' ? html.split(search).length - 1 : (html.match(new RegExp(search.source, 'g')) ?? []).length;
  if (matches !== 1) throw new Error(`Site chrome fallback: expected exactly one ${label} in the rendered Navbar, found ${matches}.`);
  return html.replace(search, replacement);
}

// React 19 hoists <link rel="preload"> tags for images to the start of a static render; the images are in
// the markup anyway, so keep the fallback to the component markup itself.
const withoutHoistedPreloads = (html: string) => html.replace(/^(?:<link rel="preload"[^>]*\/>)+/, '');

function withClass(svg: string, className: string): string {
  if (!svg.includes('class="lucide ')) throw new Error('Site chrome fallback: unexpected icon markup.');
  return svg.replace('class="lucide ', `class="${className} lucide `);
}

// The rendered Navbar with its theme toggle and hamburger made static: both theme icons (CSS picks one, like the
// React toggle) and the hamburger as a <details> around `mobileMenu`.
function staticNav(parts: ChromeFallbackParts, mobileMenu: string): string {
  let nav = withoutHoistedPreloads(parts.nav);
  nav = replaceOnce(nav, parts.icons.moon, moon => withClass(moon, 'lsc-light-only') + withClass(parts.icons.sun, 'lsc-dark-only'), 'theme icon');
  return replaceOnce(nav, /<button class="lg:hidden (w-10 h-10 [^"]*)"[^>]*>(<svg[^]*?<\/svg>)<\/button>/, (_match, classes, menuIcon) =>
    `<details class="lg:hidden"><summary class="${classes} relative z-50" aria-label="Menu">${withClass(menuIcon, 'lsc-when-closed')}${withClass(parts.icons.close, 'lsc-when-open')}</summary>${mobileMenu}</details>`,
  'mobile menu button');
}

// Desktop dropdown buttons (Programs, About, ...) become <details> holding their link panels, in order.
const TRIGGER = /<button class="(px-4 py-2 text-sm font-medium rounded-full [^"]*)"[^>]*>([^]*?)<\/button>/g;
function triggersToDetails(html: string, panels: string[]): string {
  const triggers = html.match(TRIGGER) ?? [];
  if (triggers.length !== panels.length) throw new Error(`Site chrome fallback: ${triggers.length} dropdown buttons but ${panels.length} dropdown panels.`);
  let index = 0;
  return html.replace(TRIGGER, (_match, classes: string, inner: string) => `<details><summary class="${classes}">${inner}</summary>${panels[index++]}</details>`);
}

// The start and end of the desktop pill's contents (its menu items).
function pillContents(html: string): [number, number] {
  const marker = '<div class="hidden lg:flex items-center gap-1 ', open = html.indexOf(marker);
  if (open < 0 || html.indexOf(marker, open + 1) >= 0) throw new Error('Site chrome fallback: expected exactly one desktop menu pill in the rendered Navbar.');
  const start = html.indexOf('>', open) + 1;
  let depth = 1;
  for (const tag of html.slice(start).matchAll(/<(\/?)div[\s>]/g)) {
    depth += tag[1] ? -1 : 1;
    if (depth === 0) return [start, start + (tag.index ?? 0)];
  }
  throw new Error('Site chrome fallback: the desktop menu pill is not closed.');
}

// What the static navbar must be for these parts: the rendered Navbar, made static, with the no-JS menus for the
// items it listed. The per-request templates are checked against this.
export function referenceNav(parts: ChromeFallbackParts): string {
  const nav = staticNav(parts, renderMobileMenu(parts, parts.items.mobile));
  return `<div data-lsc-fallback="">${triggersToDetails(nav, parts.items.desktop.filter(item => item.children.length > 0).map(renderDropdownPanel))}</div>`;
}

export function buildNavTemplates(builtIn: ChromeFallbackParts, tokens: ChromeFallbackParts): SiteNavTemplates {
  const skeletonNav = staticNav(builtIn, '%%LSC_MOBILE%%');
  const [start, end] = pillContents(skeletonNav);
  const tokenNav = withoutHoistedPreloads(tokens.nav), [tokenStart, tokenEnd] = pillContents(tokenNav);
  const fragments = tokenNav.slice(tokenStart, tokenEnd).split(/(?=<a class="px-4 |<div class="relative">)/).filter(Boolean);
  if (fragments.length !== TOKEN_NAVIGATION.length) throw new Error(`Site chrome fallback: expected ${TOKEN_NAVIGATION.length} desktop menu items, found ${fragments.length}.`);
  const template = (index: number, withHref: boolean) => {
    let fragment = TOKEN_NAVIGATION[index].children.length > 0 ? triggersToDetails(fragments[index], ['%%PANEL%%']) : fragments[index];
    fragment = replaceOnce(fragment, TOKEN(index), () => '%%LABEL%%', `menu label ${index}`);
    return withHref ? replaceOnce(fragment, `href="${TOKEN_NAVIGATION[index].href}"`, () => 'href="%%HREF%%"', `menu link ${index}`) : fragment;
  };
  return {
    skeleton: `<div data-lsc-fallback="">${skeletonNav.slice(0, start)}%%LSC_PILL%%${skeletonNav.slice(end)}</div>`,
    link: template(0, true), linkActive: template(1, true), dropdown: template(2, false), dropdownActive: template(3, false), linkExternal: template(4, true),
    icons: { cart: builtIn.icons.cart, phone: builtIn.icons.phone, user: builtIn.icons.user },
    labels: builtIn.labels,
  };
}

// Renders the parts with Vite's SSR loader (TSX, the @ alias and import.meta.env all work as in the app), once per
// navigation (undefined = no CMS navigation). Firebase is stubbed and no .env file is read, so the output is the
// same on every machine and in every mode.
export async function loadFallbackParts(root: string, navigations: Array<SiteCmsNavItem[] | undefined> = [undefined]): Promise<ChromeFallbackParts[]> {
  const firebaseModule = path.join(root, 'services/firebase.ts');
  const stubFirebase: Plugin = {
    name: 'lifeline-site-chrome-fallback-firebase-stub',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      return resolved?.id === firebaseModule ? path.join(root, 'site-chrome/fallback/firebaseStub.ts') : null;
    },
  };
  const server = await createServer({
    root,
    configFile: false,
    envDir: path.join(root, 'site-chrome/fallback'),
    mode: 'production',
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    plugins: [stubFirebase],
    resolve: { alias: { '@': root } },
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: [] },
    // Prefer packages' ESM builds (react-router ships its ESM for Node under "module-sync"); their CommonJS
    // builds hide named exports from Node's import.
    ssr: { resolve: { externalConditions: ['module-sync'] } },
    define: { 'process.env.API_KEY': 'undefined', 'process.env.GEMINI_API_KEY': 'undefined' },
  });
  try {
    const module = await server.ssrLoadModule('/site-chrome/fallback/render.tsx');
    const render = module.renderChromeFallbackParts as (navigation?: SiteCmsNavItem[]) => ChromeFallbackParts;
    return navigations.map(navigation => render(navigation));
  } finally {
    await server.close();
  }
}

export async function renderSiteChromeFallback(root: string): Promise<SiteChromeFallback> {
  const [builtIn, tokens] = await loadFallbackParts(root, [undefined, TOKEN_NAVIGATION]);
  const templates = buildNavTemplates(builtIn, tokens);
  for (const parts of [builtIn, tokens]) {
    if (renderSiteNav(templates, parts.items.desktop, parts.items.mobile) !== referenceNav(parts)) {
      throw new Error('Site chrome fallback: the menu templates no longer reproduce components/Navbar.tsx. Update site-chrome/fallback/generate.ts or navMarkup.ts.');
    }
  }
  return { templates, builtInNav: builtIn.items.desktop, footer: `<div data-lsc-fallback="">${withoutHoistedPreloads(builtIn.footer)}</div>`, stylesheetVersion: blogStylesheetVersion(root) };
}

export function generatedFallbackModule({ templates, builtInNav, footer, stylesheetVersion }: SiteChromeFallback): string {
  return [
    '// GENERATED by `npm run build:chrome` (site-chrome/fallback/generate.ts) from components/Navbar.tsx,',
    '// components/Footer.tsx and public/styles/blog-article.css. Do not edit by hand: blog/tests/siteChrome.test.ts',
    '// fails when this file is stale.',
    "import type { SiteNavItem, SiteNavTemplates } from '../../site-chrome/fallback/navMarkup.ts';",
    `export const SITE_CHROME_YEAR_TOKEN = ${JSON.stringify(YEAR_TOKEN)};`,
    `export const SITE_CHROME_NAV_TEMPLATES: SiteNavTemplates = ${JSON.stringify(templates, null, 2)};`,
    `export const SITE_CHROME_BUILT_IN_NAV: SiteNavItem[] = ${JSON.stringify(builtInNav, null, 2)};`,
    `export const SITE_CHROME_FALLBACK_FOOTER = ${JSON.stringify(footer)};`,
    `export const BLOG_STYLESHEET_VERSION = ${JSON.stringify(stylesheetVersion)};`,
    '',
  ].join('\n');
}
