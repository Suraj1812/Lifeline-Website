import React, { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/cart/CartDrawer';
import SiteConsent from '@/components/common/SiteConsent';
import { ThemeProvider } from '@/components/ThemeContext';
import { GoogleTranslateProvider } from '@/contexts/GoogleTranslateContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { SiteContentProvider } from '@/contexts/SiteContentContext';
import { CartProvider } from '@/contexts/CartContext';
import type { NavigationItem } from '@/types/siteContent';
import FullPageRouter from './fullPageRouter';

// While this attribute is set, the server-rendered fallback nav and footer are hidden (see blog/server/siteChrome.ts).
export const CHROME_READY_ATTRIBUTE = 'data-lifeline-chrome';
const markReady = () => document.documentElement.setAttribute(CHROME_READY_ATTRIBUTE, 'ready');
const clearReady = () => document.documentElement.removeAttribute(CHROME_READY_ATTRIBUTE);

// If the React chrome ever fails, unmount it and let the static fallback show again.
class ChromeErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    clearReady();
    console.error('[site-chrome] The site navigation failed; showing the static version.', error);
  }
  render() { return this.state.failed ? null : this.props.children; }
}

// The cookie sheet in its own boundary: if it ever fails, the navigation stays.
class SheetErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error('[site-chrome] The cookie sheet failed.', error); }
  render() { return this.state.failed ? null : this.props.children; }
}

// Runs in the same commit that inserts the React nav, so the fallback disappears in the same frame.
function ReadyFlag() {
  useLayoutEffect(() => { markReady(); return clearReady; }, []);
  return null;
}

function Chrome({ footerElement }: { footerElement: HTMLElement | null }) {
  const [isCartOpen, setIsCartOpen] = useState(false);
  return (
    <>
      <Navbar lightSurface animateEntrance={false} onCartClick={() => setIsCartOpen(true)} />
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
      {footerElement && createPortal(<Footer />, footerElement)}
      <SheetErrorBoundary>
        <SiteConsent onBlogDocument />
      </SheetErrorBoundary>
      <ReadyFlag />
    </>
  );
}

interface Props {
  footerElement: HTMLElement | null;
  // The CMS navigation the server-rendered navbar lists (undefined when it shows the built-in menu).
  initialNavigation?: NavigationItem[];
}

export default function SiteChrome({ footerElement, initialNavigation }: Props) {
  const { pathname, search, hash } = window.location;
  return (
    <ChromeErrorBoundary>
      <GoogleTranslateProvider>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <SiteContentProvider preload={['settings', 'navigation']} initialNavigation={initialNavigation}>
                <CartProvider>
                  <FullPageRouter pathname={pathname} search={search} hash={hash}>
                    <Chrome footerElement={footerElement} />
                  </FullPageRouter>
                </CartProvider>
              </SiteContentProvider>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </GoogleTranslateProvider>
    </ChromeErrorBoundary>
  );
}
