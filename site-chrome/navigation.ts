import type { NavigationItem } from '@/types/siteContent';
import type { SiteCmsNavItem } from './fallback/navMarkup';

// The server renders the static navbar from the CMS navigation and passes the same items to the React chrome
// (data-lsc-navigation on #lifeline-site-nav), so the React Navbar's first render lists exactly what is on screen.
export function toNavigationItems(items: SiteCmsNavItem[]): NavigationItem[] {
  return items.map(item => ({
    id: item.id,
    label: item.label,
    href: item.href,
    children: item.children.map((child, order) => ({ label: child.label, href: child.href, order })),
    order: item.order,
    isActive: true,
    showInHeader: item.showInHeader,
    showInFooter: false,
    showInMobile: item.showInMobile,
    createdAt: '',
    updatedAt: '',
  }));
}

export function readPageNavigation(navElement: HTMLElement): NavigationItem[] | undefined {
  const encoded = navElement.getAttribute('data-lsc-navigation');
  if (!encoded) return undefined;
  try {
    const items: unknown = JSON.parse(encoded);
    return Array.isArray(items) ? toNavigationItems(items as SiteCmsNavItem[]) : undefined;
  } catch {
    return undefined;
  }
}
