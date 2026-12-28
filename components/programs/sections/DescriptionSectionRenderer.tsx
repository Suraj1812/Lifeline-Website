import React from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { DescriptionSection } from "../../../types/program";
import { AnimatedSection } from "../../AnimatedText";
import { useSafeHtml } from "../../../utils/safeHtml";

interface DescriptionSectionRendererProps {
  section: DescriptionSection;
}

export default function DescriptionSectionRenderer({
  section,
}: DescriptionSectionRendererProps) {
  const safeHtml = useSafeHtml();

  return (
    <section className="py-16 md:py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <div
          className={`grid grid-cols-1 ${
            section.highlightedContent ? "lg:grid-cols-2 gap-12 lg:gap-16" : ""
          }`}
        >
          <AnimatedSection>
            <h2 className="text-2xl md:text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
              {section.heading}
            </h2>
            {/* Render content - supports HTML */}
            <div
              className="text-lg text-brand-textLight dark:text-dark-textLight leading-relaxed prose dark:prose-invert max-w-none"
              dangerouslySetInnerHTML={{ __html: safeHtml(section.content, "richText") }}
            />
          </AnimatedSection>

          {section.highlightedContent && (
            <AnimatedSection delay={0.2}>
              <div className="bg-brand-primaryLight/30 dark:bg-dark-primaryLight/20 rounded-3xl p-8 border border-brand-primary/10">
                <div
                  className="text-lg text-brand-text dark:text-dark-text leading-relaxed prose dark:prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: safeHtml(section.highlightedContent, "richText") }}
                />
                {section.highlightNote && (
                  <p className="mt-4 text-brand-primary font-medium flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    {section.highlightNote}
                  </p>
                )}
              </div>
            </AnimatedSection>
          )}
        </div>
      </div>
    </section>
  );
}
