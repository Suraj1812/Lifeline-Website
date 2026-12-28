import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from './MotionInView';
import { Smartphone, Globe, Clock, Sparkles, ArrowRight, Check, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AnimatedSection, AnimatedText, cardReveal, staggerContainer, premiumEase } from './AnimatedText';
import { PROGRAMS } from '../constants';

const DigitalHero: React.FC = () => {
    const benefits = [
        { icon: <Globe className="w-5 h-5" />, text: 'Available Worldwide' },
        { icon: <Clock className="w-5 h-5" />, text: 'Start Anytime, 24/7' },
        { icon: <Sparkles className="w-5 h-5" />, text: 'AI-Powered Coaching' },
    ];

    return (
        <section className="py-24 px-4 bg-gradient-to-b from-brand-bg to-white dark:from-dark-bg dark:to-dark-bgSecondary overflow-hidden">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <AnimatedSection className="text-center mb-16">
                    <MotionInView
                        as="span"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        className="inline-block bg-brand-accent/20 text-brand-accent px-4 py-2 rounded-full text-sm font-bold mb-4"
                    >
                        🌍 Start From Anywhere
                    </MotionInView>
                    <h2 className="text-3xl md:text-4xl lg:text-5xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                        <AnimatedText
                            text="Can't Visit Us? Begin Your Journey From Home"
                            highlightWords={['Home']}
                        />
                    </h2>
                    <MotionInView
                        as="p"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto"
                    >
                        Our at home programs bring expert wellness guidance, AI coaching, and community support
                        directly to your pocket—wherever you are in the world.
                    </MotionInView>

                    {/* Benefits Pills */}
                    <MotionInView
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="flex flex-wrap justify-center gap-3 mt-8"
                    >
                        {benefits.map((benefit, idx) => (
                            <motion.div
                                key={idx}
                                whileHover={{ scale: 1.05, y: -2 }}
                                className="flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm border border-brand-text/5 dark:border-dark-border"
                            >
                                <span className="text-brand-primary">{benefit.icon}</span>
                                <span className="text-sm font-medium text-brand-text dark:text-dark-text">{benefit.text}</span>
                            </motion.div>
                        ))}
                    </MotionInView>
                </AnimatedSection>

                {/* At Home Programs Grid */}
                <MotionInView
                    variants={staggerContainer}
                    initial="hidden"
                    whileInView="visible"
                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
                >
                    {PROGRAMS.digital.slice(0, 4).map((program, idx) => (
                        <motion.div
                            key={program.id}
                            variants={cardReveal}
                            whileHover={{ y: -10, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}
                            className={`relative bg-white dark:bg-dark-bgTertiary rounded-3xl p-6 border transition-all duration-500 ${program.featured
                                ? 'border-brand-primary ring-2 ring-brand-primary/20 shadow-xl'
                                : 'border-brand-text/10 dark:border-dark-border shadow-sm'
                                }`}
                        >
                            {/* Featured Badge */}
                            {program.featured && (
                                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-primary text-white px-4 py-1 rounded-full text-xs font-bold flex items-center gap-1 shadow-lg">
                                    <Sparkles size={12} />
                                    Best Value
                                </div>
                            )}

                            {/* Badge */}
                            <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-3 ${program.color === 'primary' ? 'bg-brand-primaryLight text-brand-primary' :
                                program.color === 'secondary' ? 'bg-brand-secondaryLight text-brand-secondary' :
                                    'bg-brand-accent/20 text-brand-accent'
                                }`}>
                                {program.shortName}
                            </span>

                            {/* Content */}
                            <h3 className="text-lg font-bold text-brand-text dark:text-dark-text mb-1">
                                {program.name}
                            </h3>
                            <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4 italic">
                                "{program.tagline}"
                            </p>

                            {/* Price & Duration */}
                            <div className="flex items-center justify-between pb-4 mb-4 border-b border-brand-text/10 dark:border-dark-border">
                                <span className="text-2xl font-bold text-brand-primary">{program.price}</span>
                                <span className="text-xs text-brand-textLight dark:text-dark-textLight bg-brand-bg dark:bg-dark-bg px-2 py-1 rounded-full">
                                    {program.duration}
                                </span>
                            </div>

                            {/* Features */}
                            <ul className="space-y-2 mb-6">
                                {program.features.slice(0, 3).map((feature, i) => (
                                    <li key={i} className="flex items-start gap-2 text-xs text-brand-text/80 dark:text-dark-text/80">
                                        <Check size={14} className="text-brand-primary flex-shrink-0 mt-0.5" />
                                        <span className="line-clamp-1">{feature}</span>
                                    </li>
                                ))}
                            </ul>

                            {/* CTA */}
                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className={`w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all ${program.featured
                                    ? 'bg-brand-primary text-white hover:bg-brand-primaryDark shadow-lg'
                                    : 'bg-brand-primaryLight text-brand-primary hover:bg-brand-primary hover:text-white'
                                    }`}
                            >
                                {program.cta}
                                <ArrowRight size={14} />
                            </motion.button>
                        </motion.div>
                    ))}
                </MotionInView>

                {/* Bottom CTA */}
                <MotionInView
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="mt-12 text-center"
                >
                    <Link
                        to="/programs"
                        className="inline-flex items-center gap-2 text-brand-primary font-semibold hover:gap-4 transition-all"
                    >
                        View All Programs
                        <ArrowRight size={18} />
                    </Link>
                </MotionInView>
            </div>
        </section>
    );
};

export default DigitalHero;
