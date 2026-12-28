import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Check } from "lucide-react";
import MotionInView from '../../MotionInView';
import {
  Apple,
  Droplets,
  Target,
  Timer,
  Activity,
  Moon,
  Wind,
  Sun,
  Users,
  Heart,
  Leaf,
  Brain,
  Shield,
  Award,
  Home,
} from "lucide-react";
import { PhilosophySection } from "../../../types/program";

interface PhilosophySectionRendererProps {
  section: PhilosophySection;
}

const iconMap: Record<string, React.ReactNode> = {
  apple: <Apple className="w-6 h-6" />,
  droplets: <Droplets className="w-6 h-6" />,
  target: <Target className="w-6 h-6" />,
  timer: <Timer className="w-6 h-6" />,
  activity: <Activity className="w-6 h-6" />,
  moon: <Moon className="w-6 h-6" />,
  wind: <Wind className="w-6 h-6" />,
  sun: <Sun className="w-6 h-6" />,
  users: <Users className="w-6 h-6" />,
  heart: <Heart className="w-6 h-6" />,
  leaf: <Leaf className="w-6 h-6" />,
  brain: <Brain className="w-6 h-6" />,
  shield: <Shield className="w-6 h-6" />,
  award: <Award className="w-6 h-6" />,
  home: <Home className="w-6 h-6" />,
};

export default function PhilosophySectionRenderer({
  section,
}: PhilosophySectionRendererProps) {
  if (section.layout === "accordion") {
    return <AccordionLayout section={section} />;
  }

  if (section.layout === "scroll") {
    return <ScrollLayout section={section} />;
  }

  // Default: Cards layout
  return (
    <section className="py-24 md:py-32 bg-gradient-to-b from-white to-emerald-50/50 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        {/* Header */}
        <MotionInView
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          {section.eyebrow && (
            <span className="text-xs font-medium uppercase tracking-[0.3em] text-emerald-600 mb-4 block">
              {section.eyebrow}
            </span>
          )}
          <h2
            className="text-4xl md:text-5xl lg:text-6xl font-serif text-gray-900 leading-tight"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {section.heading}
          </h2>
          {section.subheading && (
            <p className="mt-6 text-lg md:text-xl text-gray-600 max-w-2xl mx-auto">
              {section.subheading}
            </p>
          )}
        </MotionInView>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
          {section.principles.map((principle, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="group"
            >
              <div className="relative h-full bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-500 border border-gray-100">
                {/* Image Header */}
                {principle.image && (
                  <div className="relative h-48 overflow-hidden">
                    <img
                      src={principle.image}
                      alt={principle.title}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />

                    {/* Number Badge */}
                    <div className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center">
                      <span className="text-sm font-semibold text-gray-900">
                        {String(principle.number).padStart(2, "0")}
                      </span>
                    </div>
                  </div>
                )}

                {/* Content */}
                <div className="p-6 md:p-8">
                  {!principle.image && (
                    <div className="flex items-center gap-4 mb-4">
                      <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
                        {iconMap[principle.icon] || (
                          <Check className="w-6 h-6" />
                        )}
                      </div>
                      <span className="text-sm font-medium text-emerald-600">
                        {String(principle.number).padStart(2, "0")}
                      </span>
                    </div>
                  )}

                  <h3
                    className="text-xl md:text-2xl font-serif text-gray-900 mb-3"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {principle.title}
                  </h3>

                  <p className="text-gray-600 leading-relaxed">
                    {principle.description}
                  </p>
                </div>
              </div>
            </MotionInView>
          ))}
        </div>
      </div>
    </section>
  );
}

// Accordion Layout
function AccordionLayout({ section }: { section: PhilosophySection }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="py-24 md:py-32 bg-slate-950">
      <div className="max-w-4xl mx-auto px-6 md:px-12">
        {/* Header */}
        <MotionInView
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          {section.eyebrow && (
            <span className="text-xs font-medium uppercase tracking-[0.3em] text-emerald-400 mb-4 block">
              {section.eyebrow}
            </span>
          )}
          <h2
            className="text-4xl md:text-5xl font-serif text-white"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            {section.heading}
          </h2>
        </MotionInView>

        {/* Accordion */}
        <div className="space-y-4">
          {section.principles.map((principle, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: idx * 0.05 }}
            >
              <button
                onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
                className={`w-full flex items-center justify-between p-6 rounded-2xl transition-all duration-300 ${
                  openIndex === idx
                    ? "bg-emerald-900/50 border border-emerald-500/30"
                    : "bg-white/5 border border-white/10 hover:bg-white/10"
                }`}
              >
                <div className="flex items-center gap-4">
                  <span className="text-2xl font-serif text-emerald-400" style={{ fontFamily: "'Playfair Display', serif" }}>
                    {String(principle.number).padStart(2, "0")}
                  </span>
                  <span className="text-lg text-white font-medium">
                    {principle.title}
                  </span>
                </div>
                <motion.div
                  animate={{ rotate: openIndex === idx ? 180 : 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <ChevronDown className="w-5 h-5 text-white/60" />
                </motion.div>
              </button>

              <AnimatePresence>
                {openIndex === idx && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="p-6 pt-2">
                      <p className="text-white/70 leading-relaxed pl-14">
                        {principle.description}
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

// Scroll Layout - Horizontal scrolling cards
function ScrollLayout({ section }: { section: PhilosophySection }) {
  return (
    <section className="py-24 md:py-32 bg-gradient-to-br from-amber-50 via-white to-emerald-50 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        {/* Header */}
        <MotionInView
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="mb-12"
        >
          {section.eyebrow && (
            <span className="text-xs font-medium uppercase tracking-[0.3em] text-emerald-600 mb-4 block">
              {section.eyebrow}
            </span>
          )}
          <h2
            className="text-4xl md:text-5xl font-serif text-gray-900"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            {section.heading}
          </h2>
        </MotionInView>
      </div>

      {/* Horizontal Scroll */}
      <div className="overflow-x-auto pb-8 scrollbar-hide">
        <div className="flex gap-6 px-6 md:px-12" style={{ width: "max-content" }}>
          {section.principles.map((principle, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="flex-shrink-0 w-80"
            >
              <div className="relative h-full bg-white rounded-3xl overflow-hidden shadow-lg">
                {principle.image && (
                  <div className="h-56">
                    <img
                      src={principle.image}
                      alt={principle.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-6">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600">
                      {iconMap[principle.icon] || <span className="text-xs font-bold">{principle.number}</span>}
                    </div>
                    <span className="text-sm font-medium text-emerald-600 uppercase tracking-wider">
                      Principle {principle.number}
                    </span>
                  </div>
                  <h3
                    className="text-xl font-serif text-gray-900 mb-2"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {principle.title}
                  </h3>
                  <p className="text-gray-600 text-sm leading-relaxed line-clamp-3">
                    {principle.description}
                  </p>
                </div>
              </div>
            </MotionInView>
          ))}
        </div>
      </div>
    </section>
  );
}
