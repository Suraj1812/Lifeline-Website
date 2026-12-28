import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import MotionInView from '../../MotionInView';
import {
  Check,
  ChevronDown,
  ClipboardCheck,
  Utensils,
  BookOpen,
  UserCheck,
  Dumbbell,
  HeartPulse,
  Leaf,
  Users,
  Sparkles,
  Bed,
  ClipboardList,
  Apple,
  Droplets,
  Target,
  Timer,
  Activity,
  Moon,
  Wind,
  Sun,
  Heart,
  Brain,
  Shield,
  Award,
  Zap,
  Home,
  Calendar,
  Star,
  CheckCircle,
  Package,
  Smartphone,
} from "lucide-react";
import { FeaturesSection } from "../../../types/program";

interface FeaturesSectionRendererProps {
  section: FeaturesSection;
}

// Icon mapping
const iconMap: Record<string, React.ReactNode> = {
  "clipboard-check": <ClipboardCheck className="w-5 h-5" />,
  utensils: <Utensils className="w-5 h-5" />,
  "book-open": <BookOpen className="w-5 h-5" />,
  "user-check": <UserCheck className="w-5 h-5" />,
  dumbbell: <Dumbbell className="w-5 h-5" />,
  "heart-pulse": <HeartPulse className="w-5 h-5" />,
  leaf: <Leaf className="w-5 h-5" />,
  users: <Users className="w-5 h-5" />,
  sparkles: <Sparkles className="w-5 h-5" />,
  bed: <Bed className="w-5 h-5" />,
  "clipboard-list": <ClipboardList className="w-5 h-5" />,
  apple: <Apple className="w-5 h-5" />,
  droplets: <Droplets className="w-5 h-5" />,
  target: <Target className="w-5 h-5" />,
  timer: <Timer className="w-5 h-5" />,
  activity: <Activity className="w-5 h-5" />,
  moon: <Moon className="w-5 h-5" />,
  wind: <Wind className="w-5 h-5" />,
  sun: <Sun className="w-5 h-5" />,
  heart: <Heart className="w-5 h-5" />,
  brain: <Brain className="w-5 h-5" />,
  shield: <Shield className="w-5 h-5" />,
  award: <Award className="w-5 h-5" />,
  zap: <Zap className="w-5 h-5" />,
  home: <Home className="w-5 h-5" />,
  calendar: <Calendar className="w-5 h-5" />,
  star: <Star className="w-5 h-5" />,
  "check-circle": <CheckCircle className="w-5 h-5" />,
  package: <Package className="w-5 h-5" />,
  smartphone: <Smartphone className="w-5 h-5" />,
};

export default function FeaturesSectionRenderer({
  section,
}: FeaturesSectionRendererProps) {
  const [expandedFeature, setExpandedFeature] = useState<number | null>(null);

  if (section.layout === "list") {
    return <ListLayout section={section} />;
  }

  // Grid layout (default) - using brand colors
  return (
    <section className="py-16 md:py-20 bg-brand-bg dark:bg-dark-bg overflow-hidden">
      <div className="max-w-6xl mx-auto px-6 md:px-12">
        {/* Header */}
        <MotionInView
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-4xl font-serif text-brand-text dark:text-dark-text leading-tight mb-3">
            {section.heading}
          </h2>
          {section.subheading && (
            <p className="text-base md:text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
              {section.subheading}
            </p>
          )}
        </MotionInView>

        {/* Features Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {section.features.map((feature, idx) => {
            const hasItems = feature.items && feature.items.length > 0;
            const isExpanded = expandedFeature === idx;

            return (
              <MotionInView
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
                className="group"
              >
                <div
                  className={`relative h-full bg-white dark:bg-dark-bgSecondary rounded-xl p-5 border border-brand-primary/10 dark:border-dark-border hover:border-brand-primary/30 dark:hover:border-brand-accent/30 transition-all duration-300 ${
                    hasItems ? "cursor-pointer" : ""
                  } hover:shadow-lg`}
                  onClick={() => hasItems && setExpandedFeature(isExpanded ? null : idx)}
                >
                  {/* Icon */}
                  <div className="w-10 h-10 rounded-xl bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center text-brand-primary dark:text-brand-accent mb-4 transition-transform duration-300 group-hover:scale-110">
                    {iconMap[feature.icon] || <Check className="w-5 h-5" />}
                  </div>

                  {/* Content */}
                  <h3 className="text-base font-semibold text-brand-text dark:text-dark-text mb-1">
                    {feature.title}
                  </h3>

                  {feature.subtitle && (
                    <p className="text-sm text-brand-textLight dark:text-dark-textLight leading-relaxed">
                      {feature.subtitle}
                    </p>
                  )}

                  {/* Expand indicator */}
                  {hasItems && (
                    <div className="absolute top-4 right-4">
                      <motion.div
                        animate={{ rotate: isExpanded ? 180 : 0 }}
                        transition={{ duration: 0.3 }}
                        className="text-brand-textLight dark:text-dark-textLight"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </motion.div>
                    </div>
                  )}

                  {/* Expandable Items */}
                  <AnimatePresence>
                    {isExpanded && hasItems && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="overflow-hidden"
                      >
                        <ul className="mt-4 pt-4 border-t border-brand-primary/10 dark:border-dark-border space-y-2">
                          {feature.items?.map((item, itemIdx) => (
                            <motion.li
                              key={itemIdx}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: itemIdx * 0.05 }}
                              className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight"
                            >
                              <Check className="w-3.5 h-3.5 text-brand-primary dark:text-brand-accent flex-shrink-0" />
                              {item}
                            </motion.li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </MotionInView>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// List Layout Component
function ListLayout({ section }: { section: FeaturesSection }) {
  const [expandedFeature, setExpandedFeature] = useState<number | null>(null);

  return (
    <section className="py-16 md:py-20 bg-brand-bg dark:bg-dark-bg">
      <div className="max-w-4xl mx-auto px-6 md:px-12">
        {/* Header */}
        <MotionInView
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-4xl font-serif text-brand-text dark:text-dark-text mb-3">
            {section.heading}
          </h2>
          {section.subheading && (
            <p className="text-base text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
              {section.subheading}
            </p>
          )}
        </MotionInView>

        {/* Features List */}
        <div className="space-y-3">
          {section.features.map((feature, idx) => {
            const hasItems = feature.items && feature.items.length > 0;
            const isExpanded = expandedFeature === idx;

            return (
              <MotionInView
                key={idx}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: idx * 0.05 }}
              >
                <div
                  className={`bg-white dark:bg-dark-bgSecondary rounded-xl border ${
                    isExpanded
                      ? "border-brand-primary/30 dark:border-brand-accent/30"
                      : "border-brand-primary/10 dark:border-dark-border"
                  } transition-all duration-300 overflow-hidden hover:shadow-md ${
                    hasItems ? "cursor-pointer" : ""
                  }`}
                  onClick={() => hasItems && setExpandedFeature(isExpanded ? null : idx)}
                >
                  {/* Main row */}
                  <div className="flex items-center gap-4 p-4">
                    <div className="w-10 h-10 rounded-xl bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center text-brand-primary dark:text-brand-accent flex-shrink-0">
                      {iconMap[feature.icon] || <Check className="w-5 h-5" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-semibold text-brand-text dark:text-dark-text">
                        {feature.title}
                      </h3>
                      {feature.subtitle && (
                        <p className="text-sm text-brand-textLight dark:text-dark-textLight mt-0.5">
                          {feature.subtitle}
                        </p>
                      )}
                    </div>

                    {hasItems && (
                      <motion.div
                        animate={{ rotate: isExpanded ? 180 : 0 }}
                        transition={{ duration: 0.3 }}
                        className="text-brand-textLight dark:text-dark-textLight flex-shrink-0"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </motion.div>
                    )}
                  </div>

                  {/* Expanded content */}
                  <AnimatePresence>
                    {isExpanded && hasItems && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <div className="px-4 pb-4 pt-0 ml-14">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-lg bg-brand-primaryLight dark:bg-dark-primaryLight">
                            {feature.items?.map((item, itemIdx) => (
                              <motion.div
                                key={itemIdx}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: itemIdx * 0.05 }}
                                className="flex items-center gap-2 text-sm text-brand-text dark:text-dark-text"
                              >
                                <Check className="w-3.5 h-3.5 text-brand-primary dark:text-brand-accent flex-shrink-0" />
                                {item}
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </MotionInView>
            );
          })}
        </div>
      </div>
    </section>
  );
}
