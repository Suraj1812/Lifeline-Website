import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { useGoogleTranslate, LANGUAGES } from '../contexts/GoogleTranslateContext';
import LanguageFlag from './common/LanguageFlag';

interface GoogleTranslateProps {
    variant?: 'navbar' | 'footer' | 'mobile';
    /** A small flag beside each language (the public website; the blog's stay as they were). */
    hasFlags?: boolean;
}

const GoogleTranslate: React.FC<GoogleTranslateProps> = ({ variant = 'navbar', hasFlags = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const { currentLanguage, changeLanguage } = useGoogleTranslate();

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleLanguageChange = (code: string) => {
        changeLanguage(code);
        setIsOpen(false);
    };

    const getCurrentLangInfo = () => {
        return LANGUAGES.find(l => l.code === currentLanguage) || LANGUAGES[0];
    };

    // Navbar variant - Globe icon with dropdown
    if (variant === 'navbar') {
        return (
            <div className="relative" ref={dropdownRef}>
                <motion.button
                    onClick={() => setIsOpen(!isOpen)}
                    className="w-10 h-10 flex items-center justify-center rounded-full
                       bg-white/80 dark:bg-dark-bgSecondary
                       border border-brand-primary/10 dark:border-dark-border
                       text-brand-text dark:text-dark-text
                       shadow-sm hover:shadow-md transition-all"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    aria-label="Select language"
                >
                    <Globe size={18} />
                </motion.button>

                <AnimatePresence>
                    {isOpen && (
                        <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            transition={{ duration: 0.2 }}
                            className={`absolute top-full right-0 mt-2 ${hasFlags ? 'w-72' : 'w-52'}
                               bg-white dark:bg-dark-bgSecondary
                               rounded-2xl shadow-xl
                               border border-brand-text/10 dark:border-dark-border
                               overflow-hidden py-2 z-50`}
                        >
                            <div className="px-4 py-2 border-b border-brand-text/10 dark:border-dark-border">
                                <p className="text-xs font-semibold uppercase tracking-wider text-brand-textLight dark:text-dark-textLight">
                                    Select Language
                                </p>
                            </div>
                            <div className={`${hasFlags ? 'max-h-[70vh]' : 'max-h-80'} overflow-y-auto`}>
                                {LANGUAGES.map((lang) => (
                                    <button
                                        key={lang.code}
                                        onClick={() => handleLanguageChange(lang.code)}
                                        className={`w-full flex items-center justify-between px-4 py-2.5
                                 text-sm font-medium transition-all notranslate
                                 ${currentLanguage === lang.code
                                                ? 'bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary'
                                                : 'text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg'
                                            }`}
                                    >
                                        <span className="flex items-center gap-3">
                                            {hasFlags && <LanguageFlag code={lang.code} />}
                                            <span className="text-base">{lang.nativeName}</span>
                                            <span className="text-xs text-brand-textLight dark:text-dark-textLight">
                                                ({lang.name})
                                            </span>
                                        </span>
                                        {currentLanguage === lang.code && (
                                            <Check size={16} className="text-brand-primary" />
                                        )}
                                    </button>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        );
    }

    // Mobile variant - Full width button with dropdown
    if (variant === 'mobile') {
        return (
            <div className="w-full" ref={dropdownRef}>
                <motion.button
                    onClick={() => setIsOpen(!isOpen)}
                    className="flex items-center justify-between w-full bg-brand-bg dark:bg-dark-bg
                       text-brand-text dark:text-dark-text px-4 py-3 rounded-xl
                       font-medium border border-brand-primary/10 dark:border-dark-border"
                >
                    <div className="flex items-center gap-3">
                        <Globe size={18} className="text-brand-primary" />
                        <span className="notranslate">{getCurrentLangInfo().nativeName}</span>
                    </div>
                    <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                        <ChevronDown size={18} />
                    </motion.div>
                </motion.button>

                <AnimatePresence>
                    {isOpen && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="mt-2 bg-white dark:bg-dark-bgSecondary rounded-xl
                               border border-brand-text/10 dark:border-dark-border
                               overflow-hidden"
                        >
                            {LANGUAGES.map((lang) => (
                                <button
                                    key={lang.code}
                                    onClick={() => handleLanguageChange(lang.code)}
                                    className={`w-full flex items-center justify-between px-4 py-3
                               text-sm font-medium transition-all notranslate
                               ${currentLanguage === lang.code
                                            ? 'bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary'
                                            : 'text-brand-text dark:text-dark-text hover:bg-brand-bg dark:hover:bg-dark-bg'
                                        }`}
                                >
                                    <span className={hasFlags ? 'flex items-center gap-3' : undefined}>
                                        {hasFlags && <LanguageFlag code={lang.code} />}
                                        {lang.nativeName}
                                    </span>
                                    {currentLanguage === lang.code && (
                                        <Check size={16} className="text-brand-primary" />
                                    )}
                                </button>
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        );
    }

    // Footer variant - Horizontal pills
    return (
        <div className="flex flex-wrap items-center gap-2">
            <span className="text-white/40 text-sm mr-2">
                Select Language:
            </span>
            {LANGUAGES.map((lang) => (
                <motion.button
                    key={lang.code}
                    onClick={() => handleLanguageChange(lang.code)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all notranslate
                       ${currentLanguage === lang.code
                            ? 'bg-brand-primary text-white'
                            : 'text-white/60 hover:text-white hover:bg-white/10 border border-white/10'
                        }`}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    title={hasFlags ? lang.nativeName : undefined}
                >
                    {hasFlags && <LanguageFlag code={lang.code} />}
                    {lang.code.toUpperCase()}
                </motion.button>
            ))}
        </div>
    );
};

export default GoogleTranslate;
