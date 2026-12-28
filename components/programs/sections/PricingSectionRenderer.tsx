import React from "react";
import { Check, Star } from "lucide-react";
import { PricingSection, Program } from "../../../types/program";
import { AnimatedSection } from "../../AnimatedText";
import MotionInView from '../../MotionInView';
import { ProgramOffersDisplay } from "../offers";

interface PricingSectionRendererProps {
  section: PricingSection;
  program?: Program;
}

export default function PricingSectionRenderer({
  section,
  program,
}: PricingSectionRendererProps) {
  return (
    <section id="pricing" className="py-16 md:py-20 px-4 bg-white dark:bg-dark-bgSecondary">
      <div className="max-w-6xl mx-auto">
        <AnimatedSection className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
            {section.heading}
          </h2>
        </AnimatedSection>

        {/* Offer Badges */}
        {program && (
          <div className="max-w-2xl mx-auto">
            <ProgramOffersDisplay program={program} location="pricing" />
          </div>
        )}

        <div
          className={`grid grid-cols-1 ${
            section.plans.length === 1
              ? "max-w-md mx-auto"
              : section.plans.length === 2
              ? "md:grid-cols-2 max-w-3xl mx-auto"
              : "md:grid-cols-3"
          } gap-6`}
        >
          {section.plans.map((plan, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1, duration: 0.5 }}
              className={`relative rounded-3xl p-8 ${
                plan.highlighted
                  ? "bg-gradient-to-br from-brand-primary to-brand-primaryDark text-white ring-4 ring-brand-accent"
                  : "bg-brand-bg dark:bg-dark-bg border border-brand-text/10 dark:border-dark-border"
              }`}
            >
              {plan.highlighted && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1 bg-brand-accent text-brand-text px-4 py-1 rounded-full text-sm font-semibold">
                    <Star className="w-4 h-4" />
                    Recommended
                  </span>
                </div>
              )}

              <div className="text-center mb-6">
                <h3
                  className={`text-xl font-bold mb-2 ${
                    plan.highlighted
                      ? "text-white"
                      : "text-brand-text dark:text-dark-text"
                  }`}
                >
                  {plan.name}
                </h3>
                <div className="flex items-center justify-center gap-2">
                  <span
                    className={`text-4xl font-bold ${
                      plan.highlighted
                        ? "text-white"
                        : "text-brand-primary"
                    }`}
                  >
                    {plan.price}
                  </span>
                  {plan.originalPrice && (
                    <span
                      className={`text-lg line-through ${
                        plan.highlighted
                          ? "text-white/60"
                          : "text-brand-textLight dark:text-dark-textLight"
                      }`}
                    >
                      {plan.originalPrice}
                    </span>
                  )}
                </div>
              </div>

              <ul className="space-y-3 mb-8">
                {plan.features.map((feature, featureIdx) => (
                  <li
                    key={featureIdx}
                    className={`flex items-start gap-3 ${
                      plan.highlighted
                        ? "text-white/90"
                        : "text-brand-textLight dark:text-dark-textLight"
                    }`}
                  >
                    <Check
                      className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                        plan.highlighted
                          ? "text-brand-accent"
                          : "text-brand-primary"
                      }`}
                    />
                    {feature}
                  </li>
                ))}
              </ul>

              <a
                href="/contact"
                className={`block w-full text-center py-4 rounded-xl font-semibold transition-all ${
                  plan.highlighted
                    ? "bg-brand-accent text-brand-text hover:bg-brand-accent/90"
                    : "bg-brand-primary text-white hover:bg-brand-primaryDark"
                }`}
              >
                {plan.ctaText}
              </a>
            </MotionInView>
          ))}
        </div>
      </div>
    </section>
  );
}
