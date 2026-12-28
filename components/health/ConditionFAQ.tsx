import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus, HelpCircle, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HealthCondition } from '../../types/healthCondition';
import { AnimatedSection, cardReveal, staggerContainer, premiumEase } from '../AnimatedText';
import MotionInView from '../MotionInView';

interface ConditionFAQProps {
  condition: HealthCondition;
}

const ConditionFAQ: React.FC<ConditionFAQProps> = ({ condition }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-5 gap-12">
        {/* Left Side: Header & CTA */}
        <div className="lg:col-span-2">
          <AnimatedSection>
            <MotionInView
              initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 0.6, ease: premiumEase }}
              className="inline-flex items-center gap-2 bg-white dark:bg-dark-bg px-4 py-2 rounded-full shadow-sm mb-6"
            >
              <HelpCircle className="w-4 h-4" style={{ color: condition.color }} />
              <span className="text-sm font-semibold" style={{ color: condition.color }}>
                Common Questions
              </span>
            </MotionInView>

            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
              Questions About {condition.shortTitle}
            </h2>

            <MotionInView
              as="p"
              initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
              whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ delay: 0.2, duration: 0.6, ease: premiumEase }}
              className="text-brand-textLight dark:text-dark-textLight mb-8"
            >
              Get answers to the most common questions about our approach to {condition.title.toLowerCase()}.
            </MotionInView>
          </AnimatedSection>

          {/* Decorative Card */}
          <MotionInView
            initial={{ opacity: 0, scale: 0.95, filter: "blur(15px)" }}
            whileInView={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ delay: 0.3, duration: 0.8, ease: premiumEase }}
            className="relative rounded-[2.5rem] overflow-hidden shadow-xl"
            style={{ backgroundColor: condition.color }}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
            <div className="relative p-8 text-white">
              <MessageCircle className="w-10 h-10 mb-4 opacity-80" />
              <h3 className="text-xl font-bold mb-2">Still Have Questions?</h3>
              <p className="text-white/80 mb-6">
                Our Care Partners are here to answer your questions and help you find the right path.
              </p>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 bg-white text-brand-text px-6 py-3 rounded-full font-semibold hover:bg-white/90 transition-all"
              >
                Talk to Us
              </Link>
            </div>
          </MotionInView>
        </div>

        {/* Right Side: Accordion */}
        <MotionInView
          className="lg:col-span-3 space-y-4"
          initial="hidden"
          whileInView="visible"
          viewport={{ margin: "-100px" }}
          variants={staggerContainer(0.05)}
        >
          {condition.faqs.map((faq, idx) => (
            <motion.div
              key={idx}
              variants={cardReveal}
              className={`border-2 rounded-2xl transition-all duration-300 overflow-hidden ${
                openIndex === idx
                  ? 'border-brand-primary bg-white dark:bg-dark-bg shadow-lg'
                  : 'border-transparent bg-brand-bg dark:bg-dark-bg hover:border-brand-primary/20'
              }`}
              style={openIndex === idx ? { borderColor: condition.color } : {}}
            >
              <motion.button
                onClick={() => setOpenIndex(openIndex === idx ? null : idx)}
                className="w-full flex items-center justify-between p-6 text-left"
                whileHover={{ x: openIndex === idx ? 0 : 3 }}
              >
                <span className={`font-semibold text-lg pr-4 transition-colors ${
                  openIndex === idx ? '' : 'text-brand-text dark:text-dark-text'
                }`}
                  style={openIndex === idx ? { color: condition.color } : {}}>
                  {faq.question}
                </span>
                <motion.span
                  animate={{ rotate: openIndex === idx ? 180 : 0, scale: openIndex === idx ? 1.1 : 1 }}
                  transition={{ duration: 0.3 }}
                  className={`p-2 rounded-full flex-shrink-0 ${
                    openIndex === idx
                      ? 'text-white'
                      : 'bg-brand-bg dark:bg-dark-bgSecondary text-brand-textLight dark:text-dark-textLight'
                  }`}
                  style={openIndex === idx ? { backgroundColor: condition.color } : {}}
                >
                  {openIndex === idx ? <Minus size={16} /> : <Plus size={16} />}
                </motion.span>
              </motion.button>

              <AnimatePresence>
                {openIndex === idx && (
                  <motion.div
                    initial={{ height: 0, opacity: 0, filter: "blur(5px)" }}
                    animate={{ height: "auto", opacity: 1, filter: "blur(0px)" }}
                    exit={{ height: 0, opacity: 0, filter: "blur(5px)" }}
                    transition={{ duration: 0.4, ease: premiumEase }}
                    className="overflow-hidden"
                  >
                    <div className="px-6 pb-6 text-brand-text/70 dark:text-dark-text/70 leading-relaxed border-t border-brand-bg dark:border-dark-border pt-4">
                      {faq.answer}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </MotionInView>
      </div>
    </section>
  );
};

export default ConditionFAQ;
