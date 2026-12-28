import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, Phone } from 'lucide-react';
import { HealthCondition } from '../../types/healthCondition';
import { premiumEase } from '../AnimatedText';
import MotionInView from '../MotionInView';

interface ConditionCTAProps {
  condition: HealthCondition;
}

const ConditionCTA: React.FC<ConditionCTAProps> = ({ condition }) => {
  return (
    <section className="py-20 px-4 bg-brand-text dark:bg-dark-bgTertiary relative overflow-hidden">
      {/* Background Decoration */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-1/2 -right-1/4 w-[800px] h-[800px] rounded-full opacity-5"
          style={{ backgroundColor: condition.color }}
        />
        <div
          className="absolute -bottom-1/2 -left-1/4 w-[600px] h-[600px] rounded-full opacity-5"
          style={{ backgroundColor: condition.color }}
        />
      </div>

      <div className="max-w-4xl mx-auto text-center relative z-10">
        <MotionInView
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: premiumEase }}
        >
          {/* Icon Badge */}
          <MotionInView
            initial={{ scale: 0.8, opacity: 0 }}
            whileInView={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-6"
            style={{ backgroundColor: condition.color + '30' }}
          >
            <div
              className="w-10 h-10 rounded-full"
              style={{ backgroundColor: condition.color }}
            />
          </MotionInView>

          <h2 className="text-3xl md:text-4xl lg:text-5xl font-serif font-bold text-white mb-4">
            {condition.finalCTAHeadline}
          </h2>

          <p className="text-lg text-white/70 mb-10 max-w-2xl mx-auto">
            {condition.finalCTADescription}
          </p>

          <div className="flex flex-wrap justify-center gap-4">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                to={condition.primaryProgram.link}
                className="inline-flex items-center gap-2 px-8 py-4 rounded-full font-semibold text-white shadow-lg hover:shadow-xl transition-all"
                style={{ backgroundColor: condition.color }}
              >
                View {condition.primaryProgram.shortName} Program
                <ArrowRight className="w-5 h-5" />
              </Link>
            </motion.div>

            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 bg-white/10 text-white px-8 py-4 rounded-full font-semibold border border-white/20 hover:bg-white/20 transition-all"
              >
                <Phone className="w-5 h-5" />
                Talk to Care Partner
              </Link>
            </motion.div>
          </div>

          {/* Trust Indicators */}
          <MotionInView
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="mt-12 flex flex-wrap justify-center gap-8 text-white/50 text-sm"
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              Proven Results
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              Expert Support
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              Natural Methods
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400" />
              Lasting Change
            </div>
          </MotionInView>
        </MotionInView>
      </div>
    </section>
  );
};

export default ConditionCTA;
