import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, Check, Sparkles } from "lucide-react";
import { JourneySection } from "../../../types/program";
import MotionInView from '../../MotionInView';

interface JourneySectionRendererProps {
  section: JourneySection;
}

export default function JourneySectionRenderer({
  section,
}: JourneySectionRendererProps) {
  const [activeDay, setActiveDay] = useState(0);

  if (section.layout === "immersive") {
    return <ImmersiveJourney section={section} />;
  }

  if (section.layout === "cards") {
    return <CardsJourney section={section} />;
  }

  // Default: Timeline layout
  return (
    <section className="py-24 md:py-32 bg-gradient-to-b from-slate-50 to-white overflow-hidden">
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

        {/* Timeline Navigation */}
        <div className="flex justify-center mb-12">
          <div className="inline-flex items-center bg-gray-100 rounded-full p-1.5 overflow-x-auto max-w-full">
            {section.days.map((day, idx) => (
              <button
                key={idx}
                onClick={() => setActiveDay(idx)}
                className={`relative px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 whitespace-nowrap ${
                  activeDay === idx
                    ? "bg-white text-gray-900 shadow-md"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {day.day}
                {day.highlight && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-amber-400 rounded-full" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Active Day Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeDay}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5 }}
            className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center"
          >
            {/* Image */}
            <div className="relative">
              {section.days[activeDay].image ? (
                <div className="relative aspect-[4/3] rounded-3xl overflow-hidden shadow-2xl">
                  <img
                    src={section.days[activeDay].image}
                    alt={section.days[activeDay].title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />

                  {/* Day Badge */}
                  <div className="absolute top-6 left-6 bg-white/90 backdrop-blur-sm rounded-xl px-4 py-2">
                    <span className="text-sm font-semibold text-gray-900">
                      {section.days[activeDay].day}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="aspect-[4/3] rounded-3xl bg-gradient-to-br from-emerald-100 to-teal-100 flex items-center justify-center">
                  <span
                    className="text-8xl font-serif text-emerald-300"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {section.days[activeDay].day}
                  </span>
                </div>
              )}

              {/* Progress indicator */}
              <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2">
                {section.days.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveDay(idx)}
                    className={`w-2 h-2 rounded-full transition-all duration-300 ${
                      idx === activeDay
                        ? "w-8 bg-emerald-500"
                        : idx < activeDay
                        ? "bg-emerald-300"
                        : "bg-gray-300"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Content */}
            <div className="lg:pl-8">
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
              >
                {section.days[activeDay].highlight && (
                  <span className="inline-flex items-center gap-2 bg-amber-100 text-amber-800 px-3 py-1 rounded-full text-xs font-medium mb-4">
                    <Sparkles className="w-3 h-3" />
                    Highlight Day
                  </span>
                )}

                <h3
                  className="text-3xl md:text-4xl font-serif text-gray-900 mb-4"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  {section.days[activeDay].title}
                </h3>

                <p className="text-lg text-gray-600 mb-8 leading-relaxed">
                  {section.days[activeDay].description}
                </p>

                {/* Activities */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-4">
                    Today's Activities
                  </h4>
                  {section.days[activeDay].activities.map((activity, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.3 + idx * 0.1 }}
                      className="flex items-center gap-3 group"
                    >
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-colors duration-300">
                        <Check className="w-4 h-4 text-emerald-600 group-hover:text-white" />
                      </div>
                      <span className="text-gray-700">{activity}</span>
                    </motion.div>
                  ))}
                </div>

                {/* Navigation */}
                <div className="flex items-center gap-4 mt-10">
                  <button
                    onClick={() => setActiveDay(Math.max(0, activeDay - 1))}
                    disabled={activeDay === 0}
                    className="px-5 py-2.5 border border-gray-300 rounded-full text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setActiveDay(Math.min(section.days.length - 1, activeDay + 1))}
                    disabled={activeDay === section.days.length - 1}
                    className="px-5 py-2.5 bg-gray-900 rounded-full text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-2"
                  >
                    Next Day
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

// Cards Layout Component
function CardsJourney({ section }: { section: JourneySection }) {
  return (
    <section className="py-24 md:py-32 bg-white">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        {/* Header */}
        <MotionInView
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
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

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {section.days.map((day, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className={`group relative rounded-2xl overflow-hidden ${
                day.highlight ? "ring-2 ring-amber-400" : ""
              }`}
            >
              {/* Background Image or Gradient */}
              {day.image ? (
                <div className="absolute inset-0">
                  <img
                    src={day.image}
                    alt={day.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/20" />
                </div>
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-900" />
              )}

              {/* Content */}
              <div className="relative p-8 min-h-[320px] flex flex-col justify-end">
                <span className="text-xs font-medium uppercase tracking-widest text-white/60 mb-2">
                  {day.day}
                </span>
                <h3 className="text-2xl font-serif text-white mb-3" style={{ fontFamily: "'Playfair Display', serif" }}>
                  {day.title}
                </h3>
                <p className="text-white/70 text-sm mb-4 line-clamp-2">
                  {day.description}
                </p>
                <div className="flex flex-wrap gap-2">
                  {day.activities.slice(0, 3).map((activity, actIdx) => (
                    <span
                      key={actIdx}
                      className="text-xs bg-white/10 backdrop-blur-sm px-3 py-1 rounded-full text-white/80"
                    >
                      {activity}
                    </span>
                  ))}
                </div>

                {day.highlight && (
                  <div className="absolute top-4 right-4">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                  </div>
                )}
              </div>
            </MotionInView>
          ))}
        </div>
      </div>
    </section>
  );
}

// Immersive Layout Component
function ImmersiveJourney({ section }: { section: JourneySection }) {
  return (
    <section className="bg-slate-950">
      {/* Header */}
      <div className="py-24 px-6 md:px-12">
        <MotionInView
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="max-w-4xl mx-auto text-center"
        >
          {section.eyebrow && (
            <span className="text-xs font-medium uppercase tracking-[0.3em] text-emerald-400 mb-4 block">
              {section.eyebrow}
            </span>
          )}
          <h2
            className="text-5xl md:text-6xl lg:text-7xl font-serif text-white"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            {section.heading}
          </h2>
          {section.subheading && (
            <p className="mt-6 text-xl text-white/60 max-w-2xl mx-auto">
              {section.subheading}
            </p>
          )}
        </MotionInView>
      </div>

      {/* Full-width Day Sections */}
      {section.days.map((day, idx) => (
        <MotionInView
          key={idx}
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ margin: "-100px" }}
          transition={{ duration: 0.8 }}
          className="relative min-h-screen flex items-center"
        >
          {/* Background */}
          {day.image && (
            <div className="absolute inset-0">
              <img
                src={day.image}
                alt={day.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/60" />
            </div>
          )}

          {/* Content */}
          <div className="relative max-w-7xl mx-auto px-6 md:px-12 py-24 w-full">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div>
                <MotionInView
                  initial={{ opacity: 0, x: -30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.6 }}
                >
                  <div className="flex items-center gap-4 mb-6">
                    <span className="text-6xl font-serif text-white/20" style={{ fontFamily: "'Playfair Display', serif" }}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="h-px flex-1 bg-white/20" />
                  </div>

                  <span className="text-sm font-medium uppercase tracking-widest text-emerald-400 mb-4 block">
                    {day.day}
                  </span>

                  <h3
                    className="text-4xl md:text-5xl font-serif text-white mb-6"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {day.title}
                  </h3>

                  <p className="text-xl text-white/70 leading-relaxed mb-8">
                    {day.description}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {day.activities.map((activity, actIdx) => (
                      <div
                        key={actIdx}
                        className="flex items-center gap-3 bg-white/5 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10"
                      >
                        <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                        <span className="text-white/80 text-sm">{activity}</span>
                      </div>
                    ))}
                  </div>
                </MotionInView>
              </div>
            </div>
          </div>
        </MotionInView>
      ))}
    </section>
  );
}
