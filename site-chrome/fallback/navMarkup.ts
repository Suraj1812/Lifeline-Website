// The static navbar's menu items, rendered as plain strings so the blog function can list the CMS navigation
// (lifeline_navigation) on every request without React. Shared by the build-time generator (generate.ts), which
// derives the desktop link templates from the real Navbar and checks the result against it, and by
// blog/server/siteChrome.ts at request time. The classes of the no-JS menus mirror components/Navbar.tsx.

export interface SiteNavLink { label: string; href: string }
export interface SiteNavItem extends SiteNavLink { id: string; children: SiteNavLink[] }
// A CMS navigation document, as the SPA's useNavigation() filters and orders it.
export interface SiteCmsNavItem extends SiteNavItem { order: number; showInHeader: boolean; showInMobile: boolean }

export interface SiteNavTemplates {
  // The whole static navbar, with %%LSC_PILL%% (desktop items) and %%LSC_MOBILE%% (the no-JS mobile menu) slots.
  skeleton: string;
  // Desktop items, copied from the real Navbar's markup: %%LABEL%%, %%HREF%% and, for dropdowns, %%PANEL%%.
  link: string;
  linkActive: string;
  linkExternal: string;
  dropdown: string;
  dropdownActive: string;
  icons: { cart: string; phone: string; user: string };
  labels: { shopProducts: string; signIn: string };
}

// React's escaping for text and attribute values, so the strings match its server render byte for byte.
const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' };
export const escapeLikeReact = (value: string) => value.replace(/[&<>"']/g, character => ESCAPES[character]);
const fill = (template: string, values: Record<string, string>) => template.replace(/%%([A-Z_]+)%%/g, (token, key: string) => values[key] ?? token);

export const isBlogHref = (href: string) => href === '/blog' || href.startsWith('/blog/');
// The static navbar is only served on blog pages, where the Navbar marks Blogs (and only an exact /blog link) active.
const isActive = (href: string) => href === '/blog';
const isExternal = (href: string) => /^https?:\/\//i.test(href);
const isSafeHref = (href: unknown): href is string =>
  typeof href === 'string' && href.length <= 500 && (/^\/(?!\/)/.test(href) || isExternal(href)) && ![...href].some(character => character.charCodeAt(0) < 32);
const isLabel = (label: unknown): label is string => typeof label === 'string' && label.trim().length > 0 && label.length <= 100;

// The same Blogs entry services/blogPublicApi.ts withBlogNavigation() adds when the CMS menu has no blog link.
export function withBlogNavigation<T extends SiteNavItem>(items: T[], blog: T): T[] {
  if (items.some(item => isBlogHref(item.href) || item.children.some(child => isBlogHref(child.href)))) return items;
  return [...items.slice(0, 3), blog, ...items.slice(3)];
}

// Active documents in `order` order, like navigationApi.list({ isActive: true }). Items or links with an unusable
// label or href are dropped rather than rendered.
export function navigationFromDocs(docs: Array<{ id: string; data: Record<string, unknown> }>): SiteCmsNavItem[] {
  return docs.flatMap(({ id, data }) => {
    if (data.isActive !== true || !isLabel(data.label) || !isSafeHref(data.href) || typeof data.order !== 'number' || !Number.isFinite(data.order)) return [];
    const children = (Array.isArray(data.children) ? data.children : []).flatMap((child: unknown) => {
      const { label, href } = (child && typeof child === 'object' ? child : {}) as Record<string, unknown>;
      return isLabel(label) && isSafeHref(href) ? [{ label, href }] : [];
    });
    return [{ id, label: data.label, href: data.href, order: data.order, showInHeader: Boolean(data.showInHeader), showInMobile: Boolean(data.showInMobile), children }];
  }).sort((a, b) => a.order - b.order);
}

// The Navbar's menus: the CMS header/mobile items (plus Blogs) when there are any, otherwise the built-in menu.
export function siteNavItems(cms: SiteCmsNavItem[], builtIn: SiteNavItem[]): { desktop: SiteNavItem[]; mobile: SiteNavItem[] } {
  const blog: SiteCmsNavItem = { id: 'lifeline-blog', label: 'Blogs', href: '/blog', children: [], order: 3, showInHeader: true, showInMobile: true };
  const header = cms.filter(item => item.showInHeader), mobile = cms.filter(item => item.showInMobile);
  const desktop = header.length > 0 ? withBlogNavigation(header, blog) : builtIn;
  return { desktop, mobile: mobile.length > 0 ? withBlogNavigation(mobile, blog) : desktop };
}

const MENU_LINK = 'transition-all';
const linkState = (href: string) => (isActive(href)
  ? 'bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary'
  : 'text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg');
const anchor = (href: string, className: string, body: string) => `<a href="${escapeLikeReact(href)}" class="${className}">${body}</a>`;

// A desktop dropdown's links, shown by its <details>.
export function renderDropdownPanel(item: SiteNavItem): string {
  const links = item.children.map(child => anchor(child.href, `block px-4 py-2.5 text-sm font-medium ${MENU_LINK} ${linkState(child.href)}`, escapeLikeReact(child.label))).join('');
  return `<div data-lsc-panel="${escapeLikeReact(item.id)}" class="absolute top-full left-0 mt-2 w-48 bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-xl border border-brand-text/10 dark:border-dark-border overflow-hidden py-2">${links}</div>`;
}

// The mobile menu the hamburger's <details> opens: the Navbar's mobile menu, rendered open.
export function renderMobileMenu(assets: Pick<SiteNavTemplates, 'icons' | 'labels'>, items: SiteNavItem[]): string {
  const rows = items.map(item => {
    if (item.children.length > 0) {
      const links = item.children.map(child => anchor(child.href, `block px-4 py-2.5 text-base font-medium rounded-xl ${MENU_LINK} ${linkState(child.href)}`, escapeLikeReact(child.label))).join('');
      return `<div class="mb-6"><p class="text-xs font-bold uppercase tracking-wider text-brand-textLight dark:text-dark-textLight mb-3 px-4">${escapeLikeReact(item.label)}</p><div class="space-y-1">${links}</div></div>`;
    }
    if (item.href === '/app') {
      return `<div class="mb-6">${anchor(item.href, 'block px-4 py-4 text-lg font-semibold rounded-2xl bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text border-2 border-brand-primary/20 hover:border-brand-primary transition-all', `<div class="flex items-center gap-3">${assets.icons.phone}${escapeLikeReact(item.label)}</div>`)}</div>`;
    }
    return anchor(item.href, `block px-4 py-2.5 mb-4 text-base font-medium rounded-xl ${MENU_LINK} ${linkState(item.href)}`, escapeLikeReact(item.label));
  }).join('');
  return '<div class="fixed inset-0 z-40 lg:hidden"><div class="absolute inset-0 bg-black/20 backdrop-blur-sm"></div>'
    + `<div class="absolute right-0 top-0 bottom-0 w-80 max-w-[calc(100vw-1rem)] bg-white dark:bg-dark-bgSecondary shadow-2xl p-6 pt-24 overflow-y-auto">${rows}`
    + anchor('/store', 'flex items-center gap-3 px-4 py-4 mb-4 text-lg font-semibold rounded-2xl bg-brand-primary text-white hover:bg-brand-primaryDark transition-all', `${assets.icons.cart}${escapeLikeReact(assets.labels.shopProducts)}`)
    + '<div class="border-t border-brand-text/10 dark:border-dark-border my-4"></div>'
    + anchor('/login', 'flex items-center justify-center gap-3 w-full bg-brand-primary text-white px-6 py-3 rounded-xl font-semibold', `${assets.icons.user}${escapeLikeReact(assets.labels.signIn)}`)
    + '</div></div>';
}

// The desktop pill's items, in the Navbar's markup (dropdowns as <details> so they open without JavaScript).
export function renderPill(templates: SiteNavTemplates, items: SiteNavItem[]): string {
  return items.map(item => {
    const label = escapeLikeReact(item.label), href = escapeLikeReact(item.href);
    if (item.children.length > 0) {
      return fill(item.children.some(child => isActive(child.href)) ? templates.dropdownActive : templates.dropdown, { LABEL: label, PANEL: renderDropdownPanel(item) });
    }
    return fill(isExternal(item.href) ? templates.linkExternal : isActive(item.href) ? templates.linkActive : templates.link, { LABEL: label, HREF: href });
  }).join('');
}

export function renderSiteNav(templates: SiteNavTemplates, desktop: SiteNavItem[], mobile: SiteNavItem[]): string {
  return fill(templates.skeleton, { LSC_PILL: renderPill(templates, desktop), LSC_MOBILE: renderMobileMenu(templates, mobile) });
}
