import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { FAQSection } from "../../../types/program";
import { AnimatedSection, premiumEase } from "../../AnimatedText";
import MotionInView from '../../MotionInView';
import { trackProgramFaqExpanded } from "@/services/analytics";

interface FAQSectionRendererProps {
  section: FAQSection;
  programSlug?: string;
}

export default function FAQSectionRenderer({
  section,
  programSlug,
}: FAQSectionRendererProps) {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const handleToggle = (idx: number, question: string) => {
    const isOpening = expandedFaq !== idx;
    setExpandedFaq(isOpening ? idx : null);
    // Only fire on expand, not collapse, to avoid noisy events.
    if (isOpening && programSlug) {
      trackProgramFaqExpanded(programSlug, idx, question);
    }
  };

  return (
    <section className="py-16 md:py-20 px-4 bg-brand-bg dark:bg-dark-bg">
      <div className="max-w-3xl mx-auto">
        <AnimatedSection className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
            {section.heading}
          </h2>
        </AnimatedSection>

        <div className="space-y-4">
          {section.faqs.map((faq, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-2xl overflow-hidden border border-brand-text/5 dark:border-dark-border"
            >
              <button
                onClick={() => handleToggle(idx, faq.question)}
                className="w-full p-6 text-left flex items-center justify-between gap-4"
              >
                <span className="font-semibold text-brand-text dark:text-dark-text">
                  {faq.question}
                </span>
                <motion.div
                  animate={{ rotate: expandedFaq === idx ? 180 : 0 }}
                  transition={{ duration: 0.3 }}
                  className="flex-shrink-0"
                >
                  <ChevronDown className="w-5 h-5 text-brand-textLight dark:text-dark-textLight" />
                </motion.div>
              </button>
              <AnimatePresence>
                {expandedFaq === idx && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: premiumEase }}
                  >
                    <div className="px-6 pb-6">
                      <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </MotionInView>
          ))}
        </div>
      </div>
    </section>
  );
}
