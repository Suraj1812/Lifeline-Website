import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Star, Check, Sparkles } from 'lucide-react';
import { HealthCondition } from '../../types/healthCondition';
import { AnimatedSection, premiumEase } from '../AnimatedText';
import MotionInView from '../MotionInView';
import FacilityOnlyNotice from './FacilityOnlyNotice';

interface RecommendedProgramsProps {
  condition: HealthCondition;
}

const RecommendedPrograms: React.FC<RecommendedProgramsProps> = ({ condition }) => {
  const totalPrograms = 1 + condition.secondaryPrograms.length;

  return (
    <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <AnimatedSection className="text-center mb-12">
          <MotionInView
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: premiumEase }}
            className="inline-flex items-center gap-2 bg-brand-primaryLight dark:bg-dark-primaryLight px-4 py-2 rounded-full mb-4"
          >
            <Sparkles className="w-4 h-4 text-brand-primary" />
            <span className="text-sm font-semibold text-brand-primary">Recommended For You</span>
          </MotionInView>

          <MotionInView
            as="h2"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6, ease: premiumEase }}
            className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4"
          >
            We've Shortlisted {totalPrograms} Program{totalPrograms > 1 ? 's' : ''} for You
          </MotionInView>

          <MotionInView
            as="p"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6, ease: premiumEase }}
            className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto"
          >
            Based on your health focus, these programs are the best fit for addressing {condition.shortTitle}
          </MotionInView>
        </AnimatedSection>

        {/* Primary Program - Featured */}
        <AnimatedSection delay={0.1} className="mb-8">
          <motion.div
            whileHover={{ y: -4 }}
            className="bg-gradient-to-br from-brand-primary to-brand-primaryDark rounded-3xl p-6 md:p-8 text-white shadow-2xl relative overflow-hidden"
          >
            {/* Background Pattern */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

            <div className="relative z-10">
              {/* Top row: Badge */}
              <div className="flex items-center gap-3 mb-5">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center font-bold text-sm">
                  1
                </div>
                <div className="flex items-center gap-2 bg-white/20 px-3 py-1 rounded-full">
                  <Star size={14} fill="currentColor" />
                  <span className="text-sm font-medium">Most Popular</span>
                </div>
              </div>

              {/* Content: single column on mobile, two columns on desktop */}
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                {/* Left: Description + CTA (3/5 width) */}
                <div className="lg:col-span-3">
                  <h3 className="text-2xl md:text-3xl font-bold mb-2">
                    {condition.primaryProgram.name}
                  </h3>
                  <p className="text-white/80 text-lg mb-4">
                    {condition.primaryProgram.description}
                  </p>

                  <div className="bg-white/10 rounded-xl p-4 mb-5">
                    <h4 className="font-semibold mb-1.5 flex items-center gap-2 text-sm">
                      <Check size={16} />
                      Why This Works for {condition.shortTitle}
                    </h4>
                    <p className="text-white/80 text-sm leading-relaxed">
                      {condition.primaryProgram.whyItWorks}
                    </p>
                  </div>

                  <Link
                    to={condition.primaryProgram.link}
                    className="inline-flex items-center gap-2 bg-white text-brand-primary px-7 py-3.5 rounded-full font-semibold hover:bg-white/90 transition-all shadow-lg"
                  >
                    Learn About {condition.primaryProgram.shortName}
                    <ArrowRight size={18} />
                  </Link>
                </div>

                {/* Right: Highlights panel (2/5 width) */}
                <div className="lg:col-span-2">
                  <div className="bg-white/10 backdrop-blur-sm rounded-xl p-5">
                    <h4 className="font-semibold mb-3 text-sm">Program Highlights</h4>
                    <ul className="space-y-2.5">
                      {[
                        'Daily guided rituals',
                        'Care Partner support',
                        'Personalized wellness kit',
                        'Full app access',
                        'Post-program integration',
                      ].map((item, idx) => (
                        <li key={idx} className="flex items-center gap-2.5 text-sm text-white/90">
                          <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                            <Check size={12} />
                          </div>
                          {item}
                        </li>
                      ))}
                    </ul>
                    {condition.facilityOnly && (
                      <FacilityOnlyNotice variant="program-inline" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatedSection>

        {/* Secondary Programs */}
        {condition.secondaryPrograms.map((program, index) => (
          <AnimatedSection key={program.id} delay={0.2 + index * 0.1} className="mb-6">
            <motion.div
              whileHover={{ y: -4 }}
              className="rounded-2xl p-6 md:p-8 border-2 bg-brand-bg dark:bg-dark-bg hover:shadow-lg transition-all"
              style={{ borderColor: condition.color + '30' }}
            >
              {/* Accent stripe at top */}
              <div className="flex items-center gap-3 mb-5">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm text-white"
                  style={{ backgroundColor: condition.color }}
                >
                  {index + 2}
                </div>
                <span
                  className="text-sm font-medium px-3 py-1 rounded-full"
                  style={{ backgroundColor: condition.color + '15', color: condition.color }}
                >
                  You May Also Be Interested In
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                {/* Left: Description + CTA (3/5) */}
                <div className="lg:col-span-3">
                  <h4 className="font-bold text-xl md:text-2xl text-brand-text dark:text-dark-text mb-2">
                    {program.name}
                  </h4>
                  <p className="text-brand-textLight dark:text-dark-textLight mb-4">
                    {program.description}
                  </p>

                  <Link
                    to={program.link}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold text-white transition-all shadow-md hover:shadow-lg"
                    style={{ backgroundColor: condition.color }}
                  >
                    Learn About {program.shortName}
                    <ArrowRight size={16} />
                  </Link>
                </div>

                {/* Right: Why it helps (2/5) */}
                <div className="lg:col-span-2">
                  <div
                    className="rounded-xl p-4"
                    style={{ backgroundColor: condition.color + '10' }}
                  >
                    <h5 className="font-semibold text-sm mb-1.5 flex items-center gap-2" style={{ color: condition.color }}>
                      <Check size={16} />
                      Why This Helps with {condition.shortTitle}
                    </h5>
                    <p className="text-sm text-brand-textLight dark:text-dark-textLight leading-relaxed">
                      {program.whyItWorks}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatedSection>
        ))}
      </div>
    </section>
  );
};

export default RecommendedPrograms;
