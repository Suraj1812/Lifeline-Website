import React from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { QuoteSection } from "../../../types/program";
import MotionInView from '../../MotionInView';

interface QuoteSectionRendererProps {
  section: QuoteSection;
}

export default function QuoteSectionRenderer({
  section,
}: QuoteSectionRendererProps) {
  const { scrollYProgress } = useScroll();
  const y = useTransform(scrollYProgress, [0, 1], [0, -50]);

  if (section.theme === "image" && section.backgroundImage) {
    return (
      <section className="relative py-20 md:py-28 overflow-hidden">
        {/* Background Image with Parallax */}
        <motion.div className="absolute inset-0" style={{ y }}>
          <img
            src={section.backgroundImage}
            alt=""
            className="w-full h-full object-cover scale-110"
          />
          <div className="absolute inset-0 bg-black/60" />
        </motion.div>

        {/* Content */}
        <div className="relative max-w-4xl mx-auto px-6 md:px-12 text-center">
          <MotionInView
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            {/* Quote Mark */}
            <div className="mb-6">
              <svg className="w-12 h-12 mx-auto text-white/20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z" />
              </svg>
            </div>

            <blockquote className="text-2xl md:text-3xl font-serif text-white leading-relaxed mb-8">
              {section.quote}
            </blockquote>

            {section.author && (
              <footer className="flex flex-col items-center">
                <div className="w-10 h-px bg-white/30 mb-4" />
                <cite className="not-italic">
                  <span className="text-white font-medium">{section.author}</span>
                  {section.authorTitle && (
                    <span className="block text-white/60 text-sm mt-1">{section.authorTitle}</span>
                  )}
                </cite>
              </footer>
            )}
          </MotionInView>
        </div>
      </section>
    );
  }

  const themeStyles = {
    dark: {
      bg: "bg-brand-text dark:bg-dark-bgTertiary",
      text: "text-white",
      subtext: "text-white/60",
      accent: "text-brand-accent",
      divider: "bg-white/20",
    },
    light: {
      bg: "bg-brand-bg dark:bg-dark-bg",
      text: "text-brand-text dark:text-dark-text",
      subtext: "text-brand-textLight dark:text-dark-textLight",
      accent: "text-brand-primary dark:text-brand-accent",
      divider: "bg-brand-textLight/30 dark:bg-dark-textLight/30",
    },
    minimal: {
      bg: "bg-brand-primaryLight dark:bg-dark-primaryLight",
      text: "text-brand-text dark:text-dark-text",
      subtext: "text-brand-textLight dark:text-dark-textLight",
      accent: "text-brand-primary dark:text-brand-accent",
      divider: "bg-brand-primary/30 dark:bg-brand-accent/30",
    },
  };

  const theme = themeStyles[section.theme as keyof typeof themeStyles] || themeStyles.dark;

  return (
    <section className={`py-16 md:py-24 ${theme.bg} overflow-hidden`}>
      <div className="max-w-4xl mx-auto px-6 md:px-12">
        <MotionInView
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center"
        >
          {/* Decorative Elements */}
          <div className="flex items-center justify-center gap-4 mb-8">
            <div className={`w-12 h-px ${theme.divider}`} />
            <svg className={`w-8 h-8 ${theme.accent}`} viewBox="0 0 24 24" fill="currentColor">
              <path d="M4.583 17.321C3.553 16.227 3 15 3 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179zm10 0C13.553 16.227 13 15 13 13.011c0-3.5 2.457-6.637 6.03-8.188l.893 1.378c-3.335 1.804-3.987 4.145-4.247 5.621.537-.278 1.24-.375 1.929-.311 1.804.167 3.226 1.648 3.226 3.489a3.5 3.5 0 01-3.5 3.5c-1.073 0-2.099-.49-2.748-1.179z" />
            </svg>
            <div className={`w-12 h-px ${theme.divider}`} />
          </div>

          {/* Quote */}
          <blockquote className={`text-xl sm:text-2xl md:text-3xl font-serif ${theme.text} leading-relaxed mb-8`}>
            {section.quote}
          </blockquote>

          {/* Author */}
          {section.author && (
            <MotionInView
              as="footer"
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="flex flex-col items-center"
            >
              <div className={`w-10 h-px ${theme.divider} mb-4`} />
              <cite className="not-italic">
                <span className={`${theme.text} font-medium`}>{section.author}</span>
                {section.authorTitle && (
                  <span className={`block ${theme.subtext} text-sm mt-1`}>{section.authorTitle}</span>
                )}
              </cite>
            </MotionInView>
          )}
        </MotionInView>
      </div>
    </section>
  );
}
