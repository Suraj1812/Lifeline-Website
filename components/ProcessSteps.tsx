import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from './MotionInView';
import { ClipboardCheck, Map, Users, TrendingUp, ArrowRight, CheckCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PROCESS_STEPS } from '../constants';
import { AnimatedText, AnimatedSection, cardReveal, staggerContainer, premiumEase } from './AnimatedText';

const iconMap: { [key: number]: React.ReactNode } = {
  1: <ClipboardCheck className="w-8 h-8" />,
  2: <Map className="w-8 h-8" />,
  3: <Users className="w-8 h-8" />,
  4: <TrendingUp className="w-8 h-8" />,
};

const ProcessSteps: React.FC = () => {
  return (
    <section id="how-it-works" className="py-24 px-4 bg-brand-bg dark:bg-dark-bg">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <AnimatedSection className="text-center mb-16">
          <MotionInView
            className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6"
            initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.6, ease: premiumEase }}
          >
            <span className="text-sm font-semibold text-brand-primary">Simple. Structured. Measurable.</span>
          </MotionInView>
          <h2 className="text-4xl md:text-5xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
            <AnimatedText text="How It Works" highlightWords={["Works"]} delay={0.1} />
          </h2>
          <MotionInView
            as="p"
            initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: 0.4, duration: 0.6, ease: premiumEase }}
            className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto"
          >
            Every Lifeline program follows our Full-Circle Care framework—so it's easy to start, stay engaged, and see results.
          </MotionInView>
        </AnimatedSection>

        {/* Steps */}
        <div className="relative">
          {/* Connection Line */}
          <MotionInView
            className="hidden lg:block absolute top-1/2 left-0 right-0 h-1 bg-gradient-to-r from-brand-primary via-brand-accent to-brand-secondary transform -translate-y-1/2 z-0"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            transition={{ duration: 1.5, ease: premiumEase }}
            style={{ transformOrigin: "left" }}
          />

          <MotionInView
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 relative z-10"
            initial="hidden"
            whileInView="visible"
            variants={staggerContainer(0.15)}
          >
            {PROCESS_STEPS.map((step, idx) => (
              <motion.div
                key={step.step}
                variants={cardReveal}
                whileHover={{ y: -10 }}
                className="relative"
              >
                <div className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-6 shadow-lg border border-brand-text/5 dark:border-dark-border h-full">
                  {/* Step Number */}
                  <div className="flex items-center justify-between mb-4">
                    <motion.div
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      className="w-16 h-16 bg-gradient-to-br from-brand-primary to-brand-accent rounded-2xl flex items-center justify-center text-white shadow-lg"
                    >
                      {iconMap[step.step]}
                    </motion.div>
                    <MotionInView
                      as="span"
                      className="text-5xl font-serif font-bold text-brand-primary/20"
                      initial={{ opacity: 0, scale: 0.5 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      transition={{ delay: idx * 0.15 + 0.3, type: "spring" }}
                    >
                      {String(step.step).padStart(2, '0')}
                    </MotionInView>
                  </div>

                  <MotionInView
                    as="h3"
                    className="text-2xl font-bold text-brand-text dark:text-dark-text mb-1"
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 + 0.2 }}
                  >
                    {step.title}
                  </MotionInView>
                  <p className="text-brand-primary font-medium text-sm mb-3">{step.subtitle}</p>
                  <MotionInView
                    as="p"
                    className="text-brand-textLight dark:text-dark-textLight text-sm mb-4 leading-relaxed"
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    transition={{ delay: idx * 0.1 + 0.3 }}
                  >
                    {step.description}
                  </MotionInView>

                  <ul className="space-y-2">
                    {step.features.map((feature, i) => (
                      <MotionInView
                        as="li"
                        key={i}
                        className="flex items-start gap-2 text-xs text-brand-text/80 dark:text-dark-text/80"
                        initial={{ opacity: 0, x: -10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.1 + 0.4 + i * 0.05 }}
                      >
                        <CheckCircle size={14} className="text-brand-primary flex-shrink-0 mt-0.5" />
                        {feature}
                      </MotionInView>
                    ))}
                  </ul>
                </div>

                {/* Arrow for desktop */}
                {idx < PROCESS_STEPS.length - 1 && (
                  <div className="hidden lg:flex absolute top-1/2 -right-4 transform -translate-y-1/2 z-20">
                    <motion.div
                      animate={{ x: [0, 5, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      <ArrowRight className="w-8 h-8 text-brand-primary" />
                    </motion.div>
                  </div>
                )}
              </motion.div>
            ))}
          </MotionInView>
        </div>

        {/* KYH Specific Flow */}
        <AnimatedSection className="mt-20" delay={0.2}>
          <div className="bg-gradient-to-br from-brand-text to-brand-text/95 rounded-[3rem] p-8 md:p-12 text-white">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div>
                <MotionInView
                  as="span"
                  className="inline-block bg-brand-accent/20 text-brand-accent px-4 py-1 rounded-full text-sm font-semibold mb-4"
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                >
                  Know Your Health (KYH)
                </MotionInView>
                <h3 className="text-3xl md:text-4xl font-serif font-bold mb-4">
                  <AnimatedText text="A clear snapshot of your health" delay={0.1} />
                </h3>
                <MotionInView
                  as="p"
                  className="text-white/70 mb-6"
                  initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                  whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ delay: 0.3, duration: 0.6, ease: premiumEase }}
                >
                  At a Lifeline Wellness Camp, you complete Full-Circle Care assessments and receive your personalized wellness report instantly.
                </MotionInView>
                <Link to="/contact">
                  <MotionInView
                    as="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="bg-brand-accent text-brand-text px-8 py-4 rounded-full font-semibold flex items-center gap-2"
                  >
                    Talk to Us <ArrowRight size={18} />
                  </MotionInView>
                </Link>
              </div>

              <MotionInView
                className="space-y-4"
                initial="hidden"
                whileInView="visible"
                variants={staggerContainer(0.1)}
              >
                {[
                  { step: 1, title: "Register & Get Matched", desc: "Paired with a Care Partner" },
                  { step: 2, title: "Complete Camp Assessments", desc: "Self, Joy, Haemo, Fit Care" },
                  { step: 3, title: "Get Your Health Report", desc: "Wellness Balance Score + insights" },
                  { step: 4, title: "Choose Your Next Step", desc: "TYH at home, SYH, or DYH recommendation" },
                ].map((item, idx) => (
                  <motion.div
                    key={item.step}
                    variants={cardReveal}
                    className="flex items-center gap-4 bg-white/10 rounded-2xl p-4"
                  >
                    <motion.div
                      className="w-12 h-12 bg-brand-accent rounded-xl flex items-center justify-center text-brand-text font-bold text-lg flex-shrink-0"
                      whileHover={{ scale: 1.1, rotate: 5 }}
                    >
                      {item.step}
                    </motion.div>
                    <div>
                      <h4 className="font-semibold">{item.title}</h4>
                      <p className="text-sm text-white/60">{item.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </MotionInView>
            </div>
          </div>
        </AnimatedSection>
      </div>
    </section>
  );
};

export default ProcessSteps;