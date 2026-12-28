import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

// Supported languages for Google Translate
export const LANGUAGES = [
    { code: 'en', name: 'English', nativeName: 'English' },
    { code: 'es', name: 'Spanish', nativeName: 'Español' },
    { code: 'ro', name: 'Romanian', nativeName: 'Română' },
    { code: 'am', name: 'Amharic', nativeName: 'አማርኛ' },
    { code: 'de', name: 'German', nativeName: 'Deutsch' },
    { code: 'pt', name: 'Portuguese', nativeName: 'Português' },
    { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
    { code: 'it', name: 'Italian', nativeName: 'Italiano' },
];

interface GoogleTranslateContextType {
    currentLanguage: string;
    isReady: boolean;
    changeLanguage: (langCode: string) => void;
}

const GoogleTranslateContext = createContext<GoogleTranslateContextType | undefined>(undefined);

// Module-level flags to prevent multiple script loads (survives component remounts)
let scriptLoaded = false;
let scriptLoading = false;

declare global {
    interface Window {
        googleTranslateElementInit?: () => void;
        google?: {
            translate?: {
                TranslateElement: new (options: object, containerId: string) => void;
            };
        };
    }
}

// Get current language from Google Translate cookie
const getLanguageFromCookie = (): string => {
    const match = document.cookie.match(/googtrans=\/[^/]+\/([^;]+)/);
    return match ? match[1] : 'en';
};

// Get persisted language preference.
// Priority: ?lang= URL param (e.g. a CP sharing a Spanish booking link) → localStorage → Google cookie → 'en'.
const getPersistedLanguage = (): string => {
    if (typeof window === 'undefined') return 'en';
    try {
        const param = new URLSearchParams(window.location.search).get('lang');
        if (param && LANGUAGES.some(l => l.code === param)) {
            // Persist so the choice survives in-app navigation that drops the query param.
            localStorage.setItem('lifeline-language', param);
            return param;
        }
    } catch { /* malformed URL — fall through to stored preference */ }
    return localStorage.getItem('lifeline-language') || getLanguageFromCookie();
};

export function GoogleTranslateProvider({ children }: { children: React.ReactNode }) {
    const [currentLanguage, setCurrentLanguage] = useState(getPersistedLanguage);
    const [isReady, setIsReady] = useState(false);
    const pendingLanguageRef = useRef<string | null>(null);

    // Attempt to change language via the Google Translate select element
    const triggerLanguageChange = useCallback((langCode: string) => {
        const select = document.querySelector('.goog-te-combo') as HTMLSelectElement;
        if (select) {
            // Use requestAnimationFrame to ensure DOM is settled (especially after switching to English)
            // Re-query the select element inside RAF in case it was replaced by Google Translate
            requestAnimationFrame(() => {
                const freshSelect = document.querySelector('.goog-te-combo') as HTMLSelectElement;
                if (freshSelect) {
                    freshSelect.value = langCode;
                    // Event must bubble for Google Translate to detect it
                    freshSelect.dispatchEvent(new Event('change', { bubbles: true }));
                }
            });
            return true;
        }
        return false;
    }, []);

    // Poll for .goog-te-combo availability and apply pending language
    const waitForComboAndApply = useCallback((langCode: string) => {
        let attempts = 0;
        const maxAttempts = 50; // 5 seconds max

        const checkAndApply = () => {
            attempts++;
            if (triggerLanguageChange(langCode)) {
                setIsReady(true);
                pendingLanguageRef.current = null;
            } else if (attempts < maxAttempts) {
                setTimeout(checkAndApply, 100);
            } else {
                // Give up after timeout, but mark as ready anyway
                console.warn('Google Translate: .goog-te-combo not found after timeout');
                setIsReady(true);
            }
        };

        checkAndApply();
    }, [triggerLanguageChange]);

    // Initialize script and widget
    useEffect(() => {
        // Skip if already loaded or loading
        if (scriptLoaded || scriptLoading) {
            // If already loaded, set up polling for readiness
            if (scriptLoaded) {
                const savedLang = getPersistedLanguage();
                waitForComboAndApply(savedLang);
            }
            return;
        }

        scriptLoading = true;

        // Create container element (only once)
        let container = document.getElementById('google_translate_element');
        if (!container) {
            container = document.createElement('div');
            container.id = 'google_translate_element';
            container.style.display = 'none';
            container.style.position = 'absolute';
            container.style.top = '-9999px';
            document.body.appendChild(container);
        }

        // Set up initialization callback
        window.googleTranslateElementInit = () => {
            if (window.google?.translate) {
                new window.google.translate.TranslateElement(
                    {
                        pageLanguage: 'en',
                        includedLanguages: LANGUAGES.map(l => l.code).join(','),
                        autoDisplay: false,
                        layout: 0,
                    },
                    'google_translate_element'
                );

                scriptLoaded = true;
                scriptLoading = false;

                // Apply saved language preference after initialization
                const savedLang = getPersistedLanguage();
                setCurrentLanguage(savedLang);

                if (savedLang !== 'en') {
                    pendingLanguageRef.current = savedLang;
                    waitForComboAndApply(savedLang);
                } else {
                    // Just wait for combo to be ready
                    waitForComboAndApply('en');
                }
            }
        };

        // Load the script
        const script = document.createElement('script');
        script.src = '//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
        script.async = true;
        script.onerror = () => {
            console.error('Failed to load Google Translate script');
            scriptLoading = false;
            setIsReady(true); // Mark ready anyway to not block UI
        };
        document.body.appendChild(script);
    }, [waitForComboAndApply]);

    // Public changeLanguage function
    const changeLanguage = useCallback((langCode: string) => {
        setCurrentLanguage(langCode);
        localStorage.setItem('lifeline-language', langCode);

        // Try to trigger immediately - don't rely on isReady state due to closure issues
        // If triggerLanguageChange fails (returns false), queue the change for when ready
        if (!triggerLanguageChange(langCode)) {
            pendingLanguageRef.current = langCode;
        }
    }, [triggerLanguageChange]);

    return (
        <GoogleTranslateContext.Provider value={{ currentLanguage, isReady, changeLanguage }}>
            {children}
        </GoogleTranslateContext.Provider>
    );
}

export function useGoogleTranslate() {
    const context = useContext(GoogleTranslateContext);
    if (!context) {
        throw new Error('useGoogleTranslate must be used within a GoogleTranslateProvider');
    }
    return context;
}
