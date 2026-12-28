import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { Moon, ShoppingCart, Smartphone, Sun, User, X } from 'lucide-react';
import Navbar, { useNavbarItems } from '@/components/Navbar';
import Footer from '@/components/Footer';
import { ThemeProvider } from '@/components/ThemeContext';
import { GoogleTranslateProvider } from '@/contexts/GoogleTranslateContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { SiteContentProvider } from '@/contexts/SiteContentContext';
import { CartProvider } from '@/contexts/CartContext';
import type { NavigationItem } from '@/types/siteContent';
import FullPageRouter from '../fullPageRouter';
import { chromeI18nOptions } from '../i18n';
import { toNavigationItems } from '../navigation';
import type { SiteCmsNavItem, SiteNavItem } from './navMarkup';
import { YEAR_TOKEN, type ChromeFallbackParts } from './parts';

// Server-side render (vite ssrLoadModule, see generate.ts) of the real Navbar and Footer in the state a
// first-time visitor's browser renders before anything loads: signed out, empty cart, light theme, on a /blog
// page, with the given CMS navigation (or none: the built-in menu). Dark mode is handled with CSS in chrome.css.

const toSiteNavItem = (item: NavigationItem): SiteNavItem => ({
  id: item.id, label: item.label, href: item.href, children: (item.children ?? []).map(child => ({ label: child.label, href: child.href })),
});

export function renderChromeFallbackParts(navigation?: SiteCmsNavItem[]): ChromeFallbackParts {
  const options = chromeI18nOptions();
  const common = options.resources!.en.common as { footer: { copyright: string } };
  common.footer.copyright = common.footer.copyright.replace('{{year}}', YEAR_TOKEN);
  const i18n = createInstance();
  void i18n.use(initReactI18next).init({ ...options, initAsync: false });
  const initialNavigation = navigation ? toNavigationItems(navigation) : undefined;

  const render = (node: React.ReactNode) => renderToStaticMarkup(
    <I18nextProvider i18n={i18n}>
      <GoogleTranslateProvider>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <SiteContentProvider preload={[]} initialNavigation={initialNavigation}>
                <CartProvider>
                  <FullPageRouter pathname="/blog">{node}</FullPageRouter>
                </CartProvider>
              </SiteContentProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </GoogleTranslateProvider>
    </I18nextProvider>,
  );
  // ToastProvider renders its (empty) toast container after its children; drop it from each part.
  const providersOnly = render(null);
  const part = (node: React.ReactNode) => {
    const html = render(node);
    if (!html.endsWith(providersOnly)) throw new Error('Unexpected provider markup in the site chrome fallback.');
    return html.slice(0, html.length - providersOnly.length);
  };
  // The menus the Navbar lists, read with its own hook in the same render.
  let items: ChromeFallbackParts['items'] = { desktop: [], mobile: [] };
  function CaptureItems() {
    const { navItems, mobileNavItems } = useNavbarItems();
    items = { desktop: navItems.map(toSiteNavItem), mobile: mobileNavItems.map(toSiteNavItem) };
    return null;
  }
  const nav = part(<><Navbar lightSurface animateEntrance={false} /><CaptureItems /></>);
  return {
    nav,
    footer: part(<Footer />),
    items,
    icons: {
      moon: renderToStaticMarkup(<Moon size={18} className="text-brand-primary" />),
      sun: renderToStaticMarkup(<Sun size={18} className="text-brand-secondary" />),
      close: renderToStaticMarkup(<X size={20} />),
      cart: renderToStaticMarkup(<ShoppingCart size={20} />),
      phone: renderToStaticMarkup(<Smartphone size={20} className="text-brand-primary" />),
      user: renderToStaticMarkup(<User size={18} />),
    },
    labels: { shopProducts: i18n.t('nav.shopProducts'), signIn: i18n.t('nav.signIn') },
  };
}
