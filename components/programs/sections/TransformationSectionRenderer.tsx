import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Quote, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { TransformationSection } from "../../../types/program";
import MotionInView from '../../MotionInView';

interface TransformationSectionRendererProps {
  section: TransformationSection;
}

export default function TransformationSectionRenderer({
  section,
}: TransformationSectionRendererProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const story = section.stories[activeIndex];

  if (!story) return null;

  const goNext = () => setActiveIndex((prev) => (prev + 1) % section.stories.length);
  const goPrev = () => setActiveIndex((prev) => (prev - 1 + section.stories.length) % section.stories.length);

  return (
    <section className="py-24 md:py-32 bg-gradient-to-b from-slate-900 via-slate-900 to-emerald-950 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        {/* Header */}
        <MotionInView
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center mb-16"
        >
          {section.eyebrow && (
            <span className="text-xs font-medium uppercase tracking-[0.3em] text-emerald-400 mb-4 block">
              {section.eyebrow}
            </span>
          )}
          <h2
            className="text-4xl md:text-5xl lg:text-6xl font-serif text-white leading-tight"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {section.heading}
          </h2>
          {section.subheading && (
            <p className="mt-6 text-lg md:text-xl text-white/60 max-w-2xl mx-auto">
              {section.subheading}
            </p>
          )}
        </MotionInView>

        {/* Main Content */}
        <div className="relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeIndex}
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              transition={{ duration: 0.5 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12"
            >
              {/* Left: Image and Quote */}
              <div className="lg:col-span-5">
                <div className="relative">
                  {/* Main Image */}
                  {story.image ? (
                    <div className="relative aspect-[3/4] rounded-3xl overflow-hidden">
                      <img
                        src={story.image}
                        alt={story.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    </div>
                  ) : (
                    <div className="aspect-[3/4] rounded-3xl bg-gradient-to-br from-emerald-800 to-teal-900 flex items-center justify-center">
                      <span className="text-8xl font-serif text-white/20" style={{ fontFamily: "'Playfair Display', serif" }}>
                        {story.name.charAt(0)}
                      </span>
                    </div>
                  )}

                  {/* Quote Card */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                    className="absolute -bottom-6 -right-6 md:bottom-8 md:-right-8 bg-white rounded-2xl p-6 shadow-2xl max-w-xs"
                  >
                    <Quote className="w-8 h-8 text-emerald-600 mb-3" />
                    <p className="text-gray-700 text-sm leading-relaxed italic mb-4">
                      "{story.quote}"
                    </p>
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                        <span className="text-emerald-700 font-semibold text-sm">
                          {story.name.charAt(0)}
                        </span>
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 text-sm">{story.name}</p>
                        <p className="text-gray-500 text-xs">{story.program}</p>
                      </div>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Right: Stats Comparison */}
              <div className="lg:col-span-7 flex flex-col justify-center">
                {/* Person Info */}
                <div className="mb-8">
                  <div className="flex items-center gap-4 mb-2">
                    <span className="text-xs font-medium uppercase tracking-widest text-emerald-400">
                      Success Story
                    </span>
                    <span className="h-px flex-1 bg-white/10" />
                  </div>
                  <h3
                    className="text-3xl md:text-4xl font-serif text-white mb-2"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {story.name}
                  </h3>
                  <p className="text-white/60">
                    <span className="text-amber-400">{story.condition}</span> · {story.duration}
                  </p>
                </div>

                {/* Before/After Stats */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Before */}
                  <div className="bg-white/5 backdrop-blur-sm rounded-2xl p-6 border border-white/10">
                    <h4 className="text-xs font-semibold uppercase tracking-widest text-rose-400 mb-6">
                      Before Program
                    </h4>
                    <div className="space-y-4">
                      {story.beforeStats.map((stat, idx) => (
                        <div key={idx} className="flex items-center justify-between">
                          <span className="text-white/70 text-sm">{stat.label}</span>
                          <span className="text-white font-semibold">{stat.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* After */}
                  <div className="bg-gradient-to-br from-emerald-900/50 to-teal-900/50 backdrop-blur-sm rounded-2xl p-6 border border-emerald-500/30">
                    <h4 className="text-xs font-semibold uppercase tracking-widest text-emerald-400 mb-6">
                      After Program
                    </h4>
                    <div className="space-y-4">
                      {story.afterStats.map((stat, idx) => {
                        const beforeStat = story.beforeStats[idx];
                        const improved = beforeStat && parseFloat(stat.value) < parseFloat(beforeStat.value);
                        const worsened = beforeStat && parseFloat(stat.value) > parseFloat(beforeStat.value);

                        return (
                          <div key={idx} className="flex items-center justify-between">
                            <span className="text-white/70 text-sm">{stat.label}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-white font-semibold">{stat.value}</span>
                              {improved && <TrendingDown className="w-4 h-4 text-emerald-400" />}
                              {worsened && <TrendingUp className="w-4 h-4 text-rose-400" />}
                              {!improved && !worsened && <Minus className="w-4 h-4 text-white/40" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Program Badge */}
                <div className="mt-8 flex items-center gap-4">
                  <span className="bg-emerald-500/20 text-emerald-400 px-4 py-2 rounded-full text-sm font-medium">
                    {story.program}
                  </span>
                  <span className="text-white/40 text-sm">
                    Completed in {story.duration}
                  </span>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Navigation */}
          {section.stories.length > 1 && (
            <div className="flex items-center justify-center gap-4 mt-12">
              <button
                onClick={goPrev}
                className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2">
                {section.stories.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveIndex(idx)}
                    className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                      idx === activeIndex
                        ? "bg-emerald-400 w-8"
                        : "bg-white/30 hover:bg-white/50"
                    }`}
                  />
                ))}
              </div>

              <button
                onClick={goNext}
                className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
