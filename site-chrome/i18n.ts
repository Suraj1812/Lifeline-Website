import i18n, { type InitOptions } from 'i18next';
import { initReactI18next } from 'react-i18next';
import commonJson from '@/public/locales/en/common.json?raw';

// The Navbar and Footer only read the `common` namespace. It is bundled (about 4 KB) so the chrome
// renders the same labels as the server fallback without a second request, and never suspends.
export const chromeI18nOptions = (common: Record<string, unknown> = JSON.parse(commonJson)): InitOptions => ({
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: ['en'],
  ns: ['common'],
  defaultNS: 'common',
  resources: { en: { common } },
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export function initChromeI18n(): Promise<unknown> {
  return i18n.use(initReactI18next).init(chromeI18nOptions());
}
