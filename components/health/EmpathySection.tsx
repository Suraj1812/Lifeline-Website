import React from 'react';
import { motion } from 'framer-motion';
import { Heart, Check } from 'lucide-react';
import { HealthCondition } from '../../types/healthCondition';
import { AnimatedSection, premiumEase, staggerContainer, cardReveal } from '../AnimatedText';
import MotionInView from '../MotionInView';

interface EmpathySectionProps {
  condition: HealthCondition;
}

const EmpathySection: React.FC<EmpathySectionProps> = ({ condition }) => {
  return (
    <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Text Content */}
          <AnimatedSection>
            <MotionInView
              initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.6, ease: premiumEase }}
              className="inline-flex items-center gap-2 bg-brand-primaryLight dark:bg-dark-primaryLight px-4 py-2 rounded-full mb-6"
            >
              <Heart className="w-4 h-4 text-brand-primary" />
              <span className="text-sm font-semibold text-brand-primary">We're Here For You</span>
            </MotionInView>

            <MotionInView
              as="h2"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.6, ease: premiumEase }}
              className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4"
            >
              {condition.empathyHeadline}
            </MotionInView>

            <MotionInView
              as="p"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.6, ease: premiumEase }}
              className="text-lg text-brand-textLight dark:text-dark-textLight mb-8"
            >
              {condition.empathyDescription}
            </MotionInView>

            {/* Pain Points List */}
            <MotionInView
              className="space-y-4"
              initial="hidden"
              whileInView="visible"
              variants={staggerContainer(0.08)}
            >
              {condition.painPoints.map((point, idx) => (
                <motion.div
                  key={idx}
                  variants={cardReveal}
                  className="flex items-start gap-3"
                >
                  <div
                    className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ backgroundColor: condition.color + '20' }}
                  >
                    <Check size={14} style={{ color: condition.color }} />
                  </div>
                  <p className="text-brand-text dark:text-dark-text">{point.text}</p>
                </motion.div>
              ))}
            </MotionInView>
          </AnimatedSection>

          {/* Image */}
          <MotionInView
            initial={{ opacity: 0, scale: 0.95, filter: "blur(15px)" }}
            whileInView={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ delay: 0.3, duration: 0.8, ease: premiumEase }}
            className="relative"
          >
            <div className="relative rounded-3xl overflow-hidden shadow-2xl">
              <img
                src={condition.empathyImage}
                alt="We understand your journey"
                className="w-full aspect-[4/3] object-cover"
              />
              <div className="photo-shade absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />

              {/* Overlay Quote */}
              <MotionInView
                className="absolute bottom-6 left-6 right-6"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6, duration: 0.6, ease: premiumEase }}
              >
                <p className="text-white text-lg font-medium italic">
                  "You're not alone in this journey."
                </p>
                <p className="text-white/90 text-sm mt-1">— The Lifeline Team</p>
              </MotionInView>
            </div>

            {/* Decorative Element */}
            <div
              className="absolute -bottom-6 -right-6 w-32 h-32 rounded-full opacity-20 blur-xl"
              style={{ backgroundColor: condition.color }}
            />
          </MotionInView>
        </div>
      </div>
    </section>
  );
};

export default EmpathySection;
