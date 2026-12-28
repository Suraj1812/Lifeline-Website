import React from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import MotionInView from '../../MotionInView';
import { CTASection, Program } from "../../../types/program";
import DynamicCTASection from "./DynamicCTASection";

interface CTASectionRendererProps {
  section: CTASection;
  program?: Program;
  useDynamicCTA?: boolean;
}

export default function CTASectionRenderer({
  section,
  program,
  useDynamicCTA = false,
}: CTASectionRendererProps) {
  // If dynamic CTA is enabled and program has enrollment config, use DynamicCTASection
  if (useDynamicCTA && program && program.enrollmentConfig) {
    return <DynamicCTASection program={program} sectionStyle={section.backgroundColor} />;
  }

  const themes: Record<string, { bg: string; text: string; subtext: string; primaryBtn: string; secondaryBtn: string }> = {
    dark: {
      bg: "bg-brand-text dark:bg-dark-bgTertiary",
      text: "text-white",
      subtext: "text-white/70",
      primaryBtn: "bg-brand-accent text-brand-text hover:bg-brand-accent/90",
      secondaryBtn: "bg-white/10 text-white border border-white/20 hover:bg-white/20",
    },
    primary: {
      bg: "bg-brand-primary dark:bg-brand-primaryDark",
      text: "text-white",
      subtext: "text-white/80",
      primaryBtn: "bg-white text-brand-primary hover:bg-brand-primaryLight",
      secondaryBtn: "bg-white/10 text-white border border-white/20 hover:bg-white/20",
    },
    accent: {
      bg: "bg-brand-accent dark:bg-brand-accent",
      text: "text-brand-text dark:text-brand-text",
      subtext: "text-brand-text/70",
      primaryBtn: "bg-brand-primary text-white hover:bg-brand-primaryDark",
      secondaryBtn: "bg-brand-text/10 text-brand-text border border-brand-text/20 hover:bg-brand-text/20",
    },
    warm: {
      bg: "bg-brand-secondary dark:bg-brand-secondary",
      text: "text-white",
      subtext: "text-white/80",
      primaryBtn: "bg-white text-brand-secondary hover:bg-brand-secondaryLight",
      secondaryBtn: "bg-white/10 text-white border border-white/20 hover:bg-white/20",
    },
    cream: {
      bg: "bg-brand-primaryLight dark:bg-dark-primaryLight",
      text: "text-brand-text dark:text-dark-text",
      subtext: "text-brand-textLight dark:text-dark-textLight",
      primaryBtn: "bg-brand-primary text-white hover:bg-brand-primaryDark",
      secondaryBtn: "bg-brand-text/10 text-brand-text dark:text-dark-text border border-brand-text/20 dark:border-dark-border hover:bg-brand-text/20",
    },
  };

  const theme = themes[section.backgroundColor] || themes.primary;

  return (
    <section className={`py-14 md:py-16 px-4 ${theme.bg}`}>
      <div className="max-w-4xl mx-auto text-center">
        <MotionInView
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
        >
          <h2 className={`text-2xl md:text-3xl font-serif font-bold mb-3 ${theme.text}`}>
            {section.heading}
          </h2>
          {section.subheading && (
            <p className={`mb-6 max-w-2xl mx-auto ${theme.subtext}`}>
              {section.subheading}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            <motion.a
              href={section.primaryButton.link}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold shadow-lg transition-all ${theme.primaryBtn}`}
            >
              {section.primaryButton.text}
              <ArrowRight className="w-4 h-4" />
            </motion.a>
            {section.secondaryButton && (
              <motion.a
                href={section.secondaryButton.link}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
                className={`inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold transition-all ${theme.secondaryBtn}`}
              >
                {section.secondaryButton.text}
              </motion.a>
            )}
          </div>
        </MotionInView>
      </div>
    </section>
  );
}
