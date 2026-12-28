import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type Theme = 'light' | 'dark';

interface ThemeContextType {
    theme: Theme;
    resolvedTheme: Theme;
    setTheme: (theme: Theme) => void;
    toggleTheme: () => void;
    isDark: boolean;
}

/**
 * localStorage "theme". It holds what the visitor chose with the light/dark button, and is read again on the next visit.
 * Earlier versions also wrote "system" there for visitors who had chosen nothing: that counts as no choice.
 * The same key is read before the first paint by blog/server/siteChrome.ts and functions/src/shared/workshopFirstScreen.ts.
 */
const STORAGE_KEY = 'theme';

/** Everyone starts in light, whatever their phone or computer is set to. */
const savedTheme = (): Theme => {
    if (typeof window === 'undefined') return 'light'; // the blog's server draws the menu bar too
    try {
        return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light'; // storage is blocked
    }
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [theme, setThemeState] = useState<Theme>(savedTheme);

    useEffect(() => {
        document.documentElement.classList.toggle('dark', theme === 'dark');
    }, [theme]);

    const setTheme = (newTheme: Theme) => {
        setThemeState(newTheme);
        try {
            localStorage.setItem(STORAGE_KEY, newTheme);
        } catch {
            // Storage is blocked: the choice holds until the page is closed.
        }
    };

    const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');

    return (
        <ThemeContext.Provider value={{ theme, resolvedTheme: theme, setTheme, toggleTheme, isDark: theme === 'dark' }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = (): ThemeContextType => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};

export default ThemeContext;
