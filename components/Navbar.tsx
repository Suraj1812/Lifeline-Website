import React, { useState, useEffect, useMemo } from 'react';
import { motion, useScroll, useMotionValueEvent, AnimatePresence } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ChevronDown, Sun, Moon, ShoppingCart, Smartphone, User, LogOut, Phone, Settings, Package, LayoutDashboard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme } from './ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { decryptName, decryptEmail, decryptPhone } from '../services/encryption';
import GoogleTranslate from './GoogleTranslate';
import { trackNavigationClick, trackMenuOpen } from '@/services/analytics';
import {
  trackNavLinkClicked,
  trackMobileMenuOpened,
  trackThemeToggled,
  trackDropdownOpened,
  trackProfileMenuOpened,
  trackCartIconClicked,
} from '@/services/analytics/engagement';
import { useNavigation } from '@/contexts/SiteContentContext';
import { isBlogHref, withBlogNavigation } from '@/services/blogPublicApi';

interface NavbarProps {
  onCartClick?: () => void;
  // The page behind the navbar is light at the top (e.g. server-rendered blog pages), so never use the
  // white logo meant for dark hero sections.
  lightSurface?: boolean;
  // Slide the navbar in on mount. Off where it takes over an identical server-rendered navbar.
  animateEntrance?: boolean;
  // Sit below the main site's sale strip (`--promo-ticker-h`, 0px when there is none). Only the main
  // site sets it; the blog's navbar markup stays exactly as before.
  promoOffset?: boolean;
}

// With the sale strip the navbar's `top` changes; it must jump with the strip, never slide.
const PROMO_NAV_STYLE: React.CSSProperties = {
  top: 'var(--promo-ticker-h, 0px)',
  transitionProperty: 'background-color, border-color, padding, box-shadow, backdrop-filter, -webkit-backdrop-filter',
};
const PROMO_MENU_PANEL_STYLE: React.CSSProperties = { paddingTop: 'calc(6rem + var(--promo-ticker-h, 0px))' };

// Header and mobile navigation items: the CMS navigation when it exists, otherwise the built-in structure.
export function useNavbarItems() {
  const { t } = useTranslation();

  // Get dynamic navigation from CMS
  const { headerNav, mobileNav } = useNavigation();

  // Fallback navigation if CMS is empty
  const fallbackProgramsLinks = [
    { name: t('nav.allPrograms'), href: '/programs' },
    { name: t('nav.howItWorks'), href: '/how-it-works' },
    { name: t('nav.assessments'), href: '/assessments' },
  ];

  const fallbackAboutLinks = [
    { name: t('nav.aboutUs'), href: '/about' },
    { name: t('nav.ourFacilities'), href: '/facilities' },
    { name: t('nav.pricing'), href: '/pricing' },
    { name: t('nav.carePartners'), href: '/care-partners' },
    { name: t('nav.lawsOfNature'), href: '/laws-of-nature' },
  ];

  // Build nav items - use CMS data or fall back to static
  const navItems = useMemo(() => {
    if (headerNav && headerNav.length > 0) {
      return withBlogNavigation(headerNav);
    }
    // Fallback to static navigation structure
    return withBlogNavigation([
      { id: 'home', label: t('nav.home'), href: '/', children: [], order: 0, isActive: true, showInHeader: true, showInFooter: false, showInMobile: true, createdAt: '', updatedAt: '' },
      { id: 'programs', label: t('nav.programs'), href: '/programs', children: fallbackProgramsLinks.map((l, i) => ({ label: l.name, href: l.href, order: i })), order: 1, isActive: true, showInHeader: true, showInFooter: true, showInMobile: true, createdAt: '', updatedAt: '' },
      { id: 'about', label: t('nav.about'), href: '/about', children: fallbackAboutLinks.map((l, i) => ({ label: l.name, href: l.href, order: i })), order: 2, isActive: true, showInHeader: true, showInFooter: true, showInMobile: true, createdAt: '', updatedAt: '' },
      { id: 'testimonials', label: t('nav.testimonials'), href: '/testimonials', children: [], order: 3, isActive: true, showInHeader: true, showInFooter: false, showInMobile: true, createdAt: '', updatedAt: '' },
      { id: 'app', label: t('nav.app'), href: '/app', children: [], order: 4, isActive: true, showInHeader: true, showInFooter: true, showInMobile: true, createdAt: '', updatedAt: '' },
      { id: 'contact', label: t('nav.contact'), href: '/contact', children: [], order: 5, isActive: true, showInHeader: true, showInFooter: true, showInMobile: true, createdAt: '', updatedAt: '' },
    ]);
  }, [headerNav, t]);

  const mobileNavItems = useMemo(() => {
    if (mobileNav && mobileNav.length > 0) {
      return withBlogNavigation(mobileNav);
    }
    return navItems;
  }, [mobileNav, navItems]);

  return { navItems, mobileNavItems };
}

const Navbar: React.FC<NavbarProps> = ({ onCartClick, lightSurface = false, animateEntrance = true, promoOffset = false }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOverHero, setIsOverHero] = useState(true); // Track if navbar is over dark hero section
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const { scrollY } = useScroll();
  const { theme, toggleTheme, isDark } = useTheme();
  const { user, userProfile, signOut } = useAuth();
  const { itemCount, subtotal } = useCart();
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { navItems, mobileNavItems } = useNavbarItems();
  // Glass once the page moves; on the main site also while the phone menu is open under it.
  const isGlass = isScrolled || (promoOffset && isMobileMenuOpen);
  // The main site's white logo goes when the glass comes (pages that start light never show it: styles/site.css).
  const showLightLogo = (promoOffset ? !isGlass : isOverHero && !lightSurface) || isDark;

  // All pages have hero sections, so we use scroll position on all pages
  // to determine when to switch logos
  useMotionValueEvent(scrollY, "change", (latest) => {
    setIsScrolled(latest > 50);
    // Show light logo in hero section (top ~400px) of all pages
    // After scrolling past this threshold, switch to dark logo
    const heroThreshold = 400;
    setIsOverHero(latest < heroThreshold);
  });

  // Reset isOverHero when route changes (start at top = over hero)
  useEffect(() => {
    setIsOverHero(true);
  }, [location.pathname]);

  // Close menus on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setOpenDropdown(null);
    setUserDropdownOpen(false);
  }, [location.pathname]);

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await signOut();
      setUserDropdownOpen(false);
      navigate('/');
    } catch (err) {
      console.error('Failed to sign out:', err);
    }
  };

  const isActive = (href: string) => location.pathname === href || (href === '/blog' && isBlogHref(location.pathname));
  const isDropdownActive = (links: { href: string }[]) => links.some(l => isActive(l.href));

  const toggleDropdown = (name: string) => {
    // Fire `dropdown_opened` only on open transitions, not close.
    if (openDropdown !== name) {
      trackDropdownOpened(name);
    }
    setOpenDropdown(openDropdown === name ? null : name);
  };

  const DropdownMenu = ({
    label,
    links,
    isOpen,
    onToggle
  }: {
    label: string;
    links: { name: string; href: string }[];
    isOpen: boolean;
    onToggle: () => void;
  }) => (
    <div className="relative">
      <motion.button
        onClick={onToggle}
        className={`px-4 py-2 text-sm font-medium rounded-full transition-all duration-300 flex items-center gap-1 ${isDropdownActive(links)
          ? 'bg-brand-primary text-white'
          : 'text-brand-text/80 dark:text-dark-text/80 hover:text-brand-primary hover:bg-brand-primaryLight dark:hover:bg-dark-primaryLight'
          }`}
        whileHover={{ scale: 1.02 }}
      >
        {label}
        <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown size={14} />
        </motion.div>
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute top-full left-0 mt-2 w-48 bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-xl border border-brand-text/10 dark:border-dark-border overflow-hidden py-2"
          >
            {links.map((link) => (
              <Link
                key={link.name}
                to={link.href}
                onClick={() => trackNavLinkClicked(link.name, link.href, 'dropdown', !!user)}
                className={`block px-4 py-2.5 text-sm font-medium transition-all ${isActive(link.href)
                  ? 'bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary'
                  : 'text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg'
                  }`}
              >
                {link.name}
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <>
      <motion.nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 px-4 md:px-8 ${isGlass ? 'glass py-3 shadow-lg' : 'bg-transparent py-5'
          }${promoOffset ? ` site-nav${isGlass ? ' is-glass' : ''}` : ''}`}
        style={promoOffset ? PROMO_NAV_STYLE : undefined}
        initial={animateEntrance && !promoOffset ? { y: -100 } : false}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Logo - with smooth transition between light and dark variants */}
          {/* Light logo shows: when over hero OR when dark mode is on */}
          {/* Dark logo shows: only when NOT over hero AND light mode is on */}
          <Link to="/" className="flex items-center group flex-shrink-0 relative">
            <motion.div
              whileHover={{ scale: 1.05 }}
              transition={{ type: "spring", stiffness: 300 }}
              className="relative w-[140px] h-12 overflow-visible"
            >
              {/* Light logo (for dark backgrounds or dark mode) */}
              <img
                src="/logo.png"
                alt="Lifeline Wellness Institute"
                className="h-12 w-auto object-contain transition-opacity duration-500 ease-in-out"
                style={{ opacity: showLightLogo ? 1 : 0 }}
              />
              {/* Dark logo (for light backgrounds in light mode only) */}
              <img
                src="/logo-dark.png"
                alt="Lifeline Wellness Institute"
                className="h-12 w-auto object-contain absolute top-0 left-0 transition-opacity duration-500 ease-in-out origin-left"
                style={{
                  opacity: showLightLogo ? 0 : 1,
                  transform: 'scale(1.17)'
                }}
              />
            </motion.div>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-1 bg-white/60 dark:bg-dark-bgSecondary/80 px-2 py-1.5 rounded-full border border-brand-primary/10 dark:border-dark-border shadow-sm backdrop-blur-sm">
            {navItems.map((item) => {
              const hasChildren = item.children && item.children.length > 0;

              if (hasChildren) {
                // Dropdown menu for items with children
                return (
                  <DropdownMenu
                    key={item.id}
                    label={item.label}
                    links={item.children!.map(c => ({ name: c.label, href: c.href }))}
                    isOpen={openDropdown === item.id}
                    onToggle={() => toggleDropdown(item.id)}
                  />
                );
              }

              // Direct link for items without children
              return (
                <Link
                  key={item.id}
                  to={item.href}
                  onClick={() => {
                    trackNavigationClick(item.label, item.href, 'direct', !!user);
                    trackNavLinkClicked(item.label, item.href, 'primary', !!user);
                  }}
                  className={`px-4 py-2 text-sm font-medium rounded-full transition-all duration-300 ${isActive(item.href)
                    ? 'bg-brand-primary text-white'
                    : 'text-brand-text/80 dark:text-dark-text/80 hover:text-brand-primary hover:bg-brand-primaryLight dark:hover:bg-dark-primaryLight'
                    }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Right Side: CTAs & Icons */}
          <div className="flex items-center gap-2">
            {/* Store CTA */}
            <Link
              to="/store"
              className="hidden md:flex items-center gap-2 bg-brand-primary hover:bg-brand-primaryDark text-white px-5 py-2.5 rounded-full text-sm font-semibold transition-all shadow-lg hover:shadow-xl"
            >
              <ShoppingCart size={16} />
              {t('nav.shopProducts')}
            </Link>

            {/* Theme Toggle - hidden on mobile, available in hamburger menu */}
            <motion.button
              onClick={() => {
                // Theme value flips after toggleTheme — report the *next* value.
                trackThemeToggled(isDark ? 'light' : 'dark');
                toggleTheme();
              }}
              className="hidden md:flex w-10 h-10 items-center justify-center rounded-full bg-white/80 dark:bg-dark-bgSecondary border border-brand-primary/10 dark:border-dark-border text-brand-text dark:text-dark-text shadow-sm hover:shadow-md transition-all"
              whileHover={{ scale: 1.1, rotate: 15 }}
              whileTap={{ scale: 0.9 }}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={theme}
                  initial={{ scale: 0, rotate: -90, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0, rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {isDark ? (
                    <Sun size={18} className="text-brand-secondary" />
                  ) : (
                    <Moon size={18} className="text-brand-primary" />
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.button>

            {/* Mobile Store Pill - visible only on mobile */}
            <Link
              to="/store"
              className="md:hidden flex items-center gap-1.5 bg-brand-primary hover:bg-brand-primaryDark text-white px-3.5 py-2 rounded-full text-xs font-semibold transition-all shadow-md"
            >
              <ShoppingCart size={14} />
              Store
            </Link>

            {/* Language Selector - hidden on mobile, available in hamburger menu */}
            <div className="hidden sm:block">
              <GoogleTranslate variant="navbar" hasFlags={promoOffset} />
            </div>

            {/* User Profile / Login */}
            {user ? (
              <div className="relative hidden md:block">
                <motion.button
                  onClick={() => {
                    if (!userDropdownOpen) {
                      trackProfileMenuOpened();
                    }
                    setUserDropdownOpen(!userDropdownOpen);
                  }}
                  className="w-10 h-10 flex items-center justify-center rounded-full bg-brand-primary text-white shadow-md hover:shadow-lg transition-all overflow-hidden ring-2 ring-white/80 dark:ring-white/60"
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  aria-label="User menu"
                >
                  {user?.photoURL ? (
                    <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
                  ) : decryptName(userProfile?.name) ? (
                    <span className="text-sm font-semibold">{decryptName(userProfile?.name).charAt(0).toUpperCase()}</span>
                  ) : (
                    <User size={18} />
                  )}
                </motion.button>

                <AnimatePresence>
                  {userDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="absolute top-full right-0 mt-2 w-56 bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-xl border border-brand-text/10 dark:border-dark-border overflow-hidden py-2"
                    >
                      {/* User Info */}
                      <div className="px-4 py-3 border-b border-brand-text/10 dark:border-dark-border">
                        <p className="font-semibold text-brand-text dark:text-dark-text truncate">
                          {decryptName(userProfile?.name) || t('nav.welcome')}
                        </p>
                        <p className="text-sm text-brand-textLight dark:text-dark-textLight truncate">
                          {decryptPhone(userProfile?.phone) || user?.phoneNumber || decryptEmail(userProfile?.email)}
                        </p>
                      </div>

                      {/* Menu Items */}
                      <Link
                        to="/account"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg transition-all"
                        onClick={() => setUserDropdownOpen(false)}
                      >
                        <LayoutDashboard size={16} />
                        {t('nav.dashboard')}
                      </Link>
                      <Link
                        to="/account/programs"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg transition-all"
                        onClick={() => setUserDropdownOpen(false)}
                      >
                        <Package size={16} />
                        My Programs
                      </Link>
                      <Link
                        to="/account/inquiries"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg transition-all"
                        onClick={() => setUserDropdownOpen(false)}
                      >
                        <Phone size={16} />
                        My Inquiries
                      </Link>
                      <Link
                        to="/account/profile"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg transition-all"
                        onClick={() => setUserDropdownOpen(false)}
                      >
                        <Settings size={16} />
                        Profile
                      </Link>

                      <div className="border-t border-brand-text/10 dark:border-dark-border mt-1 pt-1">
                        <button
                          onClick={handleSignOut}
                          className="flex items-center gap-3 px-4 py-2.5 w-full text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all"
                        >
                          <LogOut size={16} />
                          {t('nav.signOut')}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                to="/login"
                aria-label={promoOffset ? t('nav.signIn') : undefined}
                className="hidden md:flex w-10 h-10 items-center justify-center rounded-full bg-white/80 dark:bg-dark-bgSecondary border border-brand-primary/10 dark:border-dark-border text-brand-text dark:text-dark-text shadow-sm hover:shadow-md transition-all"
              >
                <User size={18} />
              </Link>
            )}

            {/* Cart Icon */}
            <motion.button
              aria-label={promoOffset ? (itemCount > 0 ? `Cart, ${itemCount} in it` : 'Cart') : undefined}
              onClick={() => {
                trackCartIconClicked(itemCount, subtotal);
                onCartClick?.();
              }}
              className="relative w-10 h-10 flex items-center justify-center rounded-full bg-white/80 dark:bg-dark-bgSecondary border border-brand-primary/10 dark:border-dark-border text-brand-text dark:text-dark-text shadow-sm hover:shadow-md transition-all"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
            >
              <ShoppingCart size={18} />
              {itemCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute -top-1 -right-1 w-5 h-5 bg-brand-primary text-white text-xs font-bold rounded-full flex items-center justify-center"
                >
                  {itemCount > 99 ? '99+' : itemCount}
                </motion.span>
              )}
            </motion.button>

            {/* Mobile Menu Button */}
            <motion.button
              aria-label={promoOffset ? 'Menu' : undefined}
              aria-expanded={promoOffset ? isMobileMenuOpen : undefined}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-white/80 dark:bg-dark-bgSecondary border border-brand-primary/10 dark:border-dark-border text-brand-text dark:text-dark-text"
              onClick={() => {
                if (!isMobileMenuOpen) {
                  trackMenuOpen('mobile');
                  trackMobileMenuOpened();
                }
                setIsMobileMenuOpen(!isMobileMenuOpen);
              }}
              whileTap={{ scale: 0.9 }}
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </motion.button>
          </div>
        </div>

        {/* Click outside to close dropdowns */}
        {(openDropdown || userDropdownOpen) && (
          <div
            className="fixed inset-0 z-[-1]"
            onClick={() => {
              setOpenDropdown(null);
              setUserDropdownOpen(false);
            }}
          />
        )}
      </motion.nav>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, x: '100%' }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: '100%' }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 z-40 lg:hidden"
          >
            <div
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              className={`absolute right-0 top-0 bottom-0 w-80 max-w-[calc(100vw-1rem)] bg-white dark:bg-dark-bgSecondary shadow-2xl p-6 pt-24 overflow-y-auto${promoOffset ? ' site-menu' : ''}`}
              style={promoOffset ? PROMO_MENU_PANEL_STYLE : undefined}
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
            >
              {/* Dynamic Mobile Navigation */}
              {mobileNavItems.map((item) => {
                const hasChildren = item.children && item.children.length > 0;

                if (hasChildren) {
                  // Section with children
                  return (
                    <div key={item.id} className="mb-6">
                      <p className="text-xs font-bold uppercase tracking-wider text-brand-textLight dark:text-dark-textLight mb-3 px-4">
                        {item.label}
                      </p>
                      <div className="space-y-1">
                        {item.children!.map((child, idx) => (
                          <Link
                            key={`${item.id}-${idx}`}
                            to={child.href}
                            onClick={() => {
                              trackNavLinkClicked(child.label, child.href, 'mobile', !!user);
                              setIsMobileMenuOpen(false);
                            }}
                            className={`block px-4 py-2.5 text-base font-medium rounded-xl transition-all ${isActive(child.href)
                              ? 'bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary'
                              : 'text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg'
                              }`}
                          >
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                }

                // Simple link without children
                // Special styling for App link
                if (item.href === '/app') {
                  return (
                    <div key={item.id} className="mb-6">
                      <Link
                        to={item.href}
                        onClick={() => {
                          trackNavLinkClicked(item.label, item.href, 'mobile', !!user);
                          setIsMobileMenuOpen(false);
                        }}
                        className="block px-4 py-4 text-lg font-semibold rounded-2xl bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text border-2 border-brand-primary/20 hover:border-brand-primary transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <Smartphone size={20} className="text-brand-primary" />
                          {item.label}
                        </div>
                      </Link>
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.id}
                    to={item.href}
                    onClick={() => {
                      trackNavLinkClicked(item.label, item.href, 'mobile', !!user);
                      setIsMobileMenuOpen(false);
                    }}
                    className={`block px-4 py-2.5 mb-4 text-base font-medium rounded-xl transition-all ${isActive(item.href)
                      ? 'bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary'
                      : 'text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg'
                      }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              {/* Shop Products */}
              <Link
                to="/store"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-3 px-4 py-4 mb-4 text-lg font-semibold rounded-2xl bg-brand-primary text-white hover:bg-brand-primaryDark transition-all"
              >
                <ShoppingCart size={20} />
                {t('nav.shopProducts')}
              </Link>

              {/* Divider */}
              <div className="border-t border-brand-text/10 dark:border-dark-border my-4" />

              {/* Theme Toggle */}
              <motion.button
                onClick={() => {
                  trackThemeToggled(isDark ? 'light' : 'dark');
                  toggleTheme();
                }}
                className="flex items-center justify-center gap-3 w-full bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text px-6 py-3 rounded-xl font-medium border border-brand-primary/10 dark:border-dark-border mb-3"
              >
                {isDark ? <Sun size={18} className="text-brand-secondary" /> : <Moon size={18} className="text-brand-primary" />}
                {isDark ? t('nav.lightMode') : t('nav.darkMode')}
              </motion.button>

              {/* Language Selector */}
              <div className="mb-3">
                <GoogleTranslate variant="mobile" hasFlags={promoOffset} />
              </div>

              {/* User Account Section */}
              {user ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-3 px-4 py-3 bg-brand-primaryLight/50 dark:bg-dark-primaryLight/50 rounded-xl">
                    <div className="w-10 h-10 bg-brand-primary rounded-full flex items-center justify-center text-white font-semibold overflow-hidden ring-2 ring-brand-primary/30 dark:ring-white/30">
                      {user?.photoURL ? (
                        <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
                      ) : decryptName(userProfile?.name) ? (
                        decryptName(userProfile?.name).charAt(0).toUpperCase()
                      ) : (
                        <User size={18} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-brand-text dark:text-dark-text truncate">
                        {decryptName(userProfile?.name) || t('nav.welcome')}
                      </p>
                      <p className="text-sm text-brand-textLight dark:text-dark-textLight truncate">
                        {decryptPhone(userProfile?.phone) || user?.phoneNumber}
                      </p>
                    </div>
                  </div>

                  <Link
                    to="/account"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg rounded-xl transition-all"
                  >
                    <LayoutDashboard size={18} />
                    {t('nav.dashboard')}
                  </Link>
                  <Link
                    to="/account/programs"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg rounded-xl transition-all"
                  >
                    <Package size={18} />
                    My Programs
                  </Link>

                  <button
                    onClick={() => {
                      handleSignOut();
                      setIsMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-3 px-4 py-3 w-full text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"
                  >
                    <LogOut size={18} />
                    {t('nav.signOut')}
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-3 w-full bg-brand-primary text-white px-6 py-3 rounded-xl font-semibold"
                >
                  <User size={18} />
                  {t('nav.signIn')}
                </Link>
              )}

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
