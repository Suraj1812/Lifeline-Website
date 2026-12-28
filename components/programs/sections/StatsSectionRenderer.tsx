import React from "react";
import { useInView } from "framer-motion";
import { useRef, useState, useEffect } from "react";
import { StatsSection } from "../../../types/program";
import MotionInView from '../../MotionInView';
import { usePageOpen } from '@/hooks/usePageLoading';

interface StatsSectionRendererProps {
  section: StatsSection;
}

// Animated counter component
function AnimatedNumber({
  value,
  prefix,
  suffix,
}: {
  value: string;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  // Top and bottom only: with a side margin, a number near the left edge never starts and stays at 0
  const isInView = useInView(ref, { once: true, margin: "-100px 0px" });
  const [displayValue, setDisplayValue] = useState("0");
  const isPageOpen = usePageOpen();

  useEffect(() => {
    if (!isInView || !isPageOpen) return;

    const numericValue = parseFloat(value.replace(/[^0-9.]/g, ""));
    if (isNaN(numericValue)) {
      setDisplayValue(value);
      return;
    }

    const duration = 2000;
    const steps = 60;
    const stepDuration = duration / steps;
    let currentStep = 0;

    const timer = setInterval(() => {
      currentStep++;
      const progress = currentStep / steps;
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const currentValue = Math.round(numericValue * easeOut);

      if (value.includes("%")) {
        setDisplayValue(`${currentValue}%`);
      } else if (value.includes("+")) {
        setDisplayValue(`${currentValue}+`);
      } else if (value.includes("K")) {
        setDisplayValue(`${(currentValue / 1000).toFixed(1)}K`);
      } else {
        setDisplayValue(currentValue.toString());
      }

      if (currentStep >= steps) {
        clearInterval(timer);
        setDisplayValue(value);
      }
    }, stepDuration);

    return () => clearInterval(timer);
  }, [isInView, value]);

  return (
    <span ref={ref}>
      {prefix}
      {displayValue}
      {suffix}
    </span>
  );
}

export default function StatsSectionRenderer({
  section,
}: StatsSectionRendererProps) {
  const themeStyles = {
    dark: {
      bg: "bg-brand-text dark:bg-dark-bgTertiary",
      text: "text-white",
      subtext: "text-white/60",
      accent: "text-brand-accent",
    },
    light: {
      bg: "bg-brand-bg dark:bg-dark-bg",
      text: "text-brand-text dark:text-dark-text",
      subtext: "text-brand-textLight dark:text-dark-textLight",
      accent: "text-brand-primary dark:text-brand-accent",
    },
    accent: {
      bg: "bg-brand-primary dark:bg-brand-primaryDark",
      text: "text-white",
      subtext: "text-white/70",
      accent: "text-brand-secondary",
    },
    warm: {
      bg: "bg-brand-secondary dark:bg-brand-secondary",
      text: "text-white",
      subtext: "text-white/70",
      accent: "text-white",
    },
    cream: {
      bg: "bg-brand-primaryLight dark:bg-dark-primaryLight",
      text: "text-brand-text dark:text-dark-text",
      subtext: "text-brand-textLight dark:text-dark-textLight",
      accent: "text-brand-primary dark:text-brand-accent",
    },
  };

  const theme = themeStyles[section.theme as keyof typeof themeStyles] || themeStyles.dark;

  return (
    <section className={`py-16 md:py-20 ${theme.bg} overflow-hidden relative`}>
      <div className="relative max-w-6xl mx-auto px-6 md:px-12">
        {/* Optional Heading */}
        {section.heading && (
          <MotionInView
            as="h2"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className={`text-center text-2xl md:text-3xl font-serif ${theme.text} mb-12`}
          >
            {section.heading}
          </MotionInView>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
          {section.stats.map((stat, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="text-center"
            >
              <div className={`text-4xl md:text-5xl font-serif ${theme.accent} mb-2`}>
                <AnimatedNumber
                  value={stat.value}
                  prefix={stat.prefix}
                  suffix={stat.suffix}
                />
              </div>
              <div className={`text-xs md:text-sm ${theme.subtext} uppercase tracking-wider font-medium`}>
                {stat.label}
              </div>
            </MotionInView>
          ))}
        </div>
      </div>
    </section>
  );
}
