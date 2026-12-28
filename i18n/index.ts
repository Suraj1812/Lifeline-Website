import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import commonJson from '@/public/locales/en/common.json?raw';
import homeJson from '@/public/locales/en/home.json?raw';
import programsJson from '@/public/locales/en/programs.json?raw';
import aboutJson from '@/public/locales/en/about.json?raw';
import contactJson from '@/public/locales/en/contact.json?raw';
import authJson from '@/public/locales/en/auth.json?raw';
import storeJson from '@/public/locales/en/store.json?raw';

// English-only i18n configuration
// Google Translate handles all other language translations automatically.
// The English text is bundled (about 16 KB, 4 KB compressed) and set up synchronously, so no page waits on
// a network request for its labels and the app never shows the Root "Loading..." screen for them.
i18n
    .use(initReactI18next)
    .init({
        lng: 'en', // Force English - Google Translate handles other languages
        fallbackLng: 'en',
        supportedLngs: ['en'],

        // Namespaces
        ns: ['common', 'home', 'programs', 'about', 'contact', 'auth', 'store'],
        defaultNS: 'common',

        resources: {
            en: {
                common: JSON.parse(commonJson),
                home: JSON.parse(homeJson),
                programs: JSON.parse(programsJson),
                about: JSON.parse(aboutJson),
                contact: JSON.parse(contactJson),
                auth: JSON.parse(authJson),
                store: JSON.parse(storeJson),
            },
        },
        initAsync: false,

        // Interpolation
        interpolation: {
            escapeValue: false, // React already escapes
        },

        // React specific
        react: {
            useSuspense: true,
        },
    });

export default i18n;
