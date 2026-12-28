import React from "react";
import { StorySection } from "../../../types/program";
import MotionInView from '../../MotionInView';
import { useSafeHtml } from '../../../utils/safeHtml';
import { lightPhoto } from '@/utils/lightPhoto';

interface StorySectionRendererProps {
  section: StorySection;
}

const themeStyles = {
  light: {
    bg: "bg-brand-bg dark:bg-dark-bg",
    text: "text-brand-text dark:text-dark-text",
    subtext: "text-brand-textLight dark:text-dark-textLight",
    accent: "text-brand-primary dark:text-brand-accent",
    highlight: "bg-brand-primaryLight dark:bg-dark-primaryLight border-brand-primary/20 dark:border-brand-primary/30",
    divider: "bg-brand-textLight/30 dark:bg-dark-textLight/30",
    numberBg: "bg-white dark:bg-dark-bgSecondary",
    numberText: "text-brand-primary dark:text-brand-accent",
  },
  brand: {
    bg: "bg-brand-primaryLight dark:bg-dark-primaryLight",
    text: "text-brand-text dark:text-dark-text",
    subtext: "text-brand-textLight dark:text-dark-textLight",
    accent: "text-brand-primary dark:text-brand-accent",
    highlight: "bg-white/80 dark:bg-dark-bgSecondary/80 border-brand-primary/20 dark:border-brand-primary/30",
    divider: "bg-brand-primary/30 dark:bg-brand-accent/30",
    numberBg: "bg-white dark:bg-dark-bgSecondary",
    numberText: "text-brand-primary dark:text-brand-accent",
  },
  warm: {
    bg: "bg-brand-secondaryLight dark:bg-dark-secondaryLight",
    text: "text-brand-text dark:text-dark-text",
    subtext: "text-brand-textLight dark:text-dark-textLight",
    accent: "text-brand-secondary dark:text-brand-secondary",
    highlight: "bg-white/80 dark:bg-dark-bgSecondary/80 border-brand-secondary/30",
    divider: "bg-brand-secondary/30",
    numberBg: "bg-white dark:bg-dark-bgSecondary",
    numberText: "text-brand-secondary",
  },
  sage: {
    bg: "bg-brand-primaryLight dark:bg-dark-primaryLight",
    text: "text-brand-text dark:text-dark-text",
    subtext: "text-brand-textLight dark:text-dark-textLight",
    accent: "text-brand-primary dark:text-brand-accent",
    highlight: "bg-white/80 dark:bg-dark-bgSecondary/80 border-brand-primary/20",
    divider: "bg-brand-primary/30",
    numberBg: "bg-white dark:bg-dark-bgSecondary",
    numberText: "text-brand-primary dark:text-brand-accent",
  },
  cream: {
    bg: "bg-brand-bg dark:bg-dark-bg",
    text: "text-brand-text dark:text-dark-text",
    subtext: "text-brand-textLight dark:text-dark-textLight",
    accent: "text-brand-primary dark:text-brand-accent",
    highlight: "bg-brand-primaryLight dark:bg-dark-primaryLight border-brand-primary/20",
    divider: "bg-brand-textLight/30 dark:bg-dark-textLight/30",
    numberBg: "bg-white dark:bg-dark-bgSecondary",
    numberText: "text-brand-primary dark:text-brand-accent",
  },
};

export default function StorySectionRenderer({
  section,
}: StorySectionRendererProps) {
  const theme = themeStyles[section.theme as keyof typeof themeStyles] || themeStyles.light;
  const safeHtml = useSafeHtml();

  return (
    <section className={`py-16 md:py-24 ${theme.bg} overflow-hidden`}>
      <div className="max-w-6xl mx-auto px-6 md:px-12">
        {/* Section Header */}
        {(section.eyebrow || section.heading) && (
          <MotionInView
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            {section.eyebrow && (
              <span className={`text-xs font-medium uppercase tracking-[0.2em] ${theme.accent} mb-3 block`}>
                {section.eyebrow}
              </span>
            )}
            <h2 className={`text-3xl md:text-4xl font-serif ${theme.text} leading-tight`}>
              {section.heading}
            </h2>
            {section.subheading && (
              <p className={`mt-4 text-base md:text-lg ${theme.subtext} max-w-2xl mx-auto leading-relaxed`}>
                {section.subheading}
              </p>
            )}
          </MotionInView>
        )}

        {/* Story Blocks */}
        <div className="space-y-16 md:space-y-20">
          {section.blocks.map((block, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ margin: "-50px" }}
              transition={{ duration: 0.6, delay: idx * 0.1 }}
              className={`grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center`}
            >
              {/* Image Side */}
              <div className={`relative ${block.imagePosition === "right" ? "lg:order-2" : "lg:order-1"}`}>
                {block.image ? (
                  <div className="relative">
                    <MotionInView
                      initial={{ opacity: 0, scale: 0.95 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.6, delay: 0.2 }}
                      className="relative aspect-[4/3] rounded-2xl overflow-hidden shadow-lg"
                    >
                      <img
                        src={lightPhoto(block.image)}
                        alt={block.heading}
                        className="w-full h-full object-cover"
                      />
                    </MotionInView>

                    {/* Floating number */}
                    <MotionInView
                      initial={{ opacity: 0, x: 20 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.5, delay: 0.4 }}
                      className={`absolute -bottom-4 -right-4 ${theme.numberBg} shadow-lg rounded-xl p-4`}
                    >
                      <div className={`text-2xl md:text-3xl font-serif ${theme.numberText}`}>
                        {String(idx + 1).padStart(2, '0')}
                      </div>
                    </MotionInView>
                  </div>
                ) : (
                  <div className="aspect-[4/3] rounded-2xl bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center">
                    <span className="text-brand-primary/30 dark:text-brand-accent/30 text-5xl font-serif">{idx + 1}</span>
                  </div>
                )}
              </div>

              {/* Content Side */}
              <div className={`${block.imagePosition === "right" ? "lg:order-1" : "lg:order-2"}`}>
                <div className="max-w-lg">
                  {/* Block Number */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`w-8 h-px ${theme.divider}`} />
                    <span className={`text-xs font-medium uppercase tracking-widest ${theme.accent}`}>
                      Step {idx + 1}
                    </span>
                  </div>

                  {/* Block Heading */}
                  <h3 className={`text-2xl md:text-3xl font-serif ${theme.text} mb-4 leading-tight`}>
                    {block.heading}
                  </h3>

                  {/* Block Content */}
                  <div
                    className={`text-base ${theme.subtext} leading-relaxed space-y-3`}
                    dangerouslySetInnerHTML={{ __html: safeHtml(block.content, "richText") }}
                  />

                  {/* Highlight Box */}
                  {block.highlight && (
                    <MotionInView
                      initial={{ opacity: 0, y: 15 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.3 }}
                      className={`mt-6 p-4 rounded-xl border ${theme.highlight}`}
                    >
                      <p className={`text-sm ${theme.text} italic leading-relaxed`}>
                        "{block.highlight}"
                      </p>
                    </MotionInView>
                  )}
                </div>
              </div>
            </MotionInView>
          ))}
        </div>
      </div>
    </section>
  );
}
