import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Check, ArrowRight, Heart, Brain, Activity, Smile, Dumbbell, Clock, DollarSign, Shield } from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, premiumEase } from '../components/AnimatedText';
import { Link } from 'react-router-dom';
import SEOHead from '@/components/seo/SEOHead';
import BreadcrumbSchema from '@/components/seo/BreadcrumbSchema';

const AssessmentsPage: React.FC = () => {
    const assessments = [
        {
            name: 'Self Care',
            icon: <Heart className="w-8 h-8" />,
            color: '#E8B44D',
            description: 'Lifestyle habits, daily routines, nutrition, sleep patterns, and self-care practices.',
        },
        {
            name: 'Joy Care',
            icon: <Smile className="w-8 h-8" />,
            color: '#9B8FD9',
            description: 'Emotional health, stress levels, relationships, and overall mental well-being.',
        },
        {
            name: 'Haemo Care',
            icon: <Activity className="w-8 h-8" />,
            color: '#D27B9E',
            description: 'Blood vitality insights, circulation health, and metabolic indicators.',
        },
        {
            name: 'Fit Care',
            icon: <Dumbbell className="w-8 h-8" />,
            color: '#5DADE2',
            description: 'Fitness levels, movement patterns, flexibility, and physical capability.',
        },
    ];

    const benefits = [
        { icon: <Clock className="w-6 h-6" />, title: 'Guided Session', description: 'Complete assessment' },
        { icon: <DollarSign className="w-6 h-6" />, title: '$250', description: 'One-time fee' },
        { icon: <Shield className="w-6 h-6" />, title: 'Private & Secure', description: 'Your data protected' },
    ];

    return (
        <div className="assess-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/assessments" />
            <BreadcrumbSchema items={[{ label: 'Assessments' }]} />
            <PageHero
                title="Full-Circle Care Assessments"
                subtitle="Know Your Health"
                description="AI-enabled assessments that give you a clear snapshot of your physical, emotional, and lifestyle health—in a single guided session."
                backgroundImage="/photos/body-scan.webp"
                breadcrumbs={[{ label: 'Assessments', href: '/assessments' }]}
                cta={{ text: 'Book Your Assessment', href: '/contact' }}
                height="medium"
            />

            {/* Assessment Types */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="The 4 Pillars of Full-Circle Care" highlightWords={['4', 'Pillars']} />
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Each assessment covers a critical dimension of your health, giving you complete clarity.
                        </p>
                    </AnimatedSection>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {assessments.map((assessment, idx) => (
                            <MotionInView
                                key={assessment.name}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.1, duration: 0.6, ease: premiumEase }}
                                whileHover={{ y: -8, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}
                                className="bg-white dark:bg-dark-bgSecondary p-8 rounded-3xl border border-brand-text/5 dark:border-dark-border"
                            >
                                <motion.div
                                    whileHover={{ scale: 1.1, rotate: 5 }}
                                    className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6"
                                    style={{ backgroundColor: `${assessment.color}20`, color: assessment.color }}
                                >
                                    {assessment.icon}
                                </motion.div>
                                <h3 className="text-xl font-bold text-brand-text dark:text-dark-text mb-3">
                                    {assessment.name}
                                </h3>
                                <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">
                                    {assessment.description}
                                </p>
                            </MotionInView>
                        ))}

                        {/* Results Card */}
                        <MotionInView
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.5, duration: 0.6, ease: premiumEase }}
                            className="bg-gradient-to-br from-brand-primary to-brand-accent p-8 rounded-3xl text-white"
                        >
                            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mb-6">
                                <Brain className="w-8 h-8" />
                            </div>
                            <h3 className="text-xl font-bold mb-3">Your Wellness Score</h3>
                            <p className="text-white/80 leading-relaxed mb-6">
                                All assessments combine to generate your personalized Wellness Balance Score—the foundation of your journey.
                            </p>
                            <Link
                                to="/contact"
                                className="inline-flex items-center gap-2 bg-white text-brand-primary px-5 py-2 rounded-full font-semibold text-sm hover:bg-brand-bg transition-all"
                            >
                                Book Now <ArrowRight size={16} />
                            </Link>
                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* Benefits Strip */}
            <section className="py-12 px-4 bg-brand-text dark:bg-dark-bgTertiary">
                <div className="max-w-4xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {benefits.map((benefit, idx) => (
                            <MotionInView
                                key={idx}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.1 }}
                                className="text-center text-white"
                            >
                                <div className="w-12 h-12 mx-auto mb-4 bg-white/10 rounded-xl flex items-center justify-center">
                                    {benefit.icon}
                                </div>
                                <h3 className="text-xl font-bold mb-1">{benefit.title}</h3>
                                <p className="text-white/60 text-sm">{benefit.description}</p>
                            </MotionInView>
                        ))}
                    </div>
                </div>
            </section>

            {/* How KYH Works */}
            <section className="py-24 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            How Know Your Health Works
                        </h2>
                    </AnimatedSection>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                        {[
                            { step: 1, title: 'Register & Get Matched', description: "You're paired with a Care Partner to guide you." },
                            { step: 2, title: 'Complete Assessments', description: 'At a Lifeline Wellness Camp, complete all 4 care assessments.' },
                            { step: 3, title: 'Get Your Report', description: 'Receive your Wellness Balance Score and personalized insights.' },
                            { step: 4, title: 'Choose Your Path', description: 'Your Care Partner recommends TYH at home, SYH, or DYH based on results.' },
                        ].map((item, idx) => (
                            <MotionInView
                                key={idx}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.1 }}
                                className="text-center"
                            >
                                <motion.div
                                    whileHover={{ scale: 1.1 }}
                                    className="w-16 h-16 mx-auto mb-4 bg-brand-primary text-white rounded-2xl flex items-center justify-center text-2xl font-bold shadow-lg"
                                >
                                    {item.step}
                                </motion.div>
                                <h3 className="font-bold text-brand-text dark:text-dark-text mb-2">{item.title}</h3>
                                <p className="text-sm text-brand-textLight dark:text-dark-textLight">{item.description}</p>
                            </MotionInView>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="py-16 px-4 bg-brand-primary">
                <div className="max-w-4xl mx-auto text-center">
                    <h2 className="text-3xl font-serif font-bold text-white mb-4">
                        See Your First Results in Your First Session
                    </h2>
                    <p className="text-white/80 mb-8">
                        Begin with Know Your Health—your baseline assessment that gives you your first personalized health report.
                    </p>
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                        <Link
                            to="/contact"
                            className="inline-flex items-center gap-2 bg-white text-brand-primary px-8 py-4 rounded-full font-semibold shadow-lg hover:shadow-xl transition-all"
                        >
                            Talk to Us
                            <ArrowRight size={20} />
                        </Link>
                    </motion.div>
                </div>
            </section>
        </div>
    );
};

export default AssessmentsPage;
