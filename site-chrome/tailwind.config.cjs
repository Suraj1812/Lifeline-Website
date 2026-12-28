// Compiles only the Tailwind classes the site chrome uses, with the SPA's theme (theme.cjs).
// `important` puts every utility under a placeholder id that postcss-scope.cjs turns into the two chrome
// containers, so utilities beat the host page's element and class rules without leaking out of the chrome.
const path = require('node:path');
const { darkMode, theme } = require('./theme.cjs');

const root = path.resolve(__dirname, '..');

// Every file whose class names can reach the chrome. The chrome build fails if a .tsx in its module graph is
// missing here (site-chrome/vite.config.ts), so add new imports of Navbar/Footer to this list.
const content = [
  'components/Navbar.tsx',
  'components/Footer.tsx',
  'components/FooterLinks.tsx',
  'components/GoogleTranslate.tsx',
  'components/DonationBox.tsx',
  'components/cart/CartDrawer.tsx',
  'components/cart/RollingNumber.tsx',
  'components/promos/PromoCodeChip.tsx',
  'components/common/SiteConsent.tsx',
  'components/common/ConsentDialog.tsx',
  'components/common/LanguageFlag.tsx',
  'components/ThemeContext.tsx',
  'contexts/ToastContext.tsx',
  'contexts/AuthContext.tsx',
  'contexts/CartContext.tsx',
  'contexts/ConsentContext.tsx',
  'contexts/GoogleTranslateContext.tsx',
  'contexts/SiteContentContext.tsx',
  'constants.tsx',
  'site-chrome/**/*.{ts,tsx}',
].map(file => path.join(root, file));

module.exports = {
  darkMode,
  important: '#lifeline-chrome-scope',
  content,
  theme,
};
