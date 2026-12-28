import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Sun, Droplets, Apple, Wind, Trees, Activity, Moon, Heart, Target, Timer, Users, HeartHandshake, Brain, Scale, Loader2 } from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, premiumEase } from '../components/AnimatedText';
import { useLawsOfNature } from '../contexts/SiteContentContext';
import { Link } from 'react-router-dom';
import SEOHead from '@/components/seo/SEOHead';
import BreadcrumbSchema from '@/components/seo/BreadcrumbSchema';
import { lightPhoto } from '@/utils/lightPhoto';

const iconMap: { [key: string]: React.ReactNode } = {
    apple: <Apple className="w-8 h-8" />,
    droplets: <Droplets className="w-8 h-8" />,
    target: <Target className="w-8 h-8" />,
    timer: <Timer className="w-8 h-8" />,
    activity: <Activity className="w-8 h-8" />,
    moon: <Moon className="w-8 h-8" />,
    wind: <Wind className="w-8 h-8" />,
    sun: <Sun className="w-8 h-8" />,
    users: <Users className="w-8 h-8" />,
    'heart-handshake': <HeartHandshake className="w-8 h-8" />,
    'hand-heart': <Heart className="w-8 h-8" />,
    brain: <Brain className="w-8 h-8" />,
    trees: <Trees className="w-8 h-8" />,
    scale: <Scale className="w-8 h-8" />,
};

const LawsOfNaturePage: React.FC = () => {
    // Use dynamic laws of nature with fallback to constants
    const { laws, loading } = useLawsOfNature();

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-brand-bg dark:bg-dark-bg">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
                    <p className="text-brand-textLight dark:text-dark-textLight">Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="laws-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/laws-of-nature" />
            <BreadcrumbSchema items={[{ label: 'Laws of Nature' }]} />
            <PageHero
                title="The 12 Laws of Wellness"
                subtitle="Healing Through Nature"
                description="At Lifeline Wellness, we believe that true wellness is rooted in the natural laws of health. These principles act as healing tools, working with your body and mind rather than against them."
                backgroundImage="/photos/fresh-food.webp"
                breadcrumbs={[{ label: 'Laws of Nature', href: '/laws-of-nature' }]}
                height="medium"
            />

            {/* Introduction */}
            <section className="py-20 px-4">
                <div className="max-w-3xl mx-auto text-center">
                    <AnimatedSection>
                        <p className="text-lg text-brand-textLight dark:text-dark-textLight leading-relaxed mb-8">
                            All the programs offered by Lifeline Wellness Institute rely on these laws to enable your body's
                            natural systems to heal, rejuvenate, and maintain balance. These timeless principles have guided
                            healing for generations.
                        </p>
                        <p className="text-brand-text dark:text-dark-text font-medium">
                            "Nature never breaks her own laws." — Leonardo da Vinci
                        </p>
                    </AnimatedSection>
                </div>
            </section>

            {/* Laws Grid */}
            <section className="py-16 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-7xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {laws.map((law, idx) => (
                            <MotionInView
                                key={law.number}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05, duration: 0.6, ease: premiumEase }}
                                whileHover={{ y: -10 }}
                                className="group bg-brand-bg dark:bg-dark-bg rounded-3xl overflow-hidden border border-brand-text/5 dark:border-dark-border shadow-sm hover:shadow-xl transition-all"
                            >
                                {/* Image */}
                                <div className="relative h-48 overflow-hidden">
                                    <img
                                        src={lightPhoto((law as any).image)}
                                        alt={law.name}
                                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

                                    {/* Number Badge */}
                                    <div
                                        className="absolute top-4 left-4 w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg"
                                        style={{ backgroundColor: law.color }}
                                    >
                                        {law.number}
                                    </div>

                                    {/* Icon */}
                                    <motion.div
                                        whileHover={{ scale: 1.1 }}
                                        className="absolute bottom-4 right-4 w-12 h-12 bg-white/90 dark:bg-dark-bg/90 rounded-xl flex items-center justify-center shadow-lg"
                                        style={{ color: law.color }}
                                    >
                                        {iconMap[law.icon] || <Heart className="w-6 h-6" />}
                                    </motion.div>
                                </div>

                                {/* Content */}
                                <div className="p-6">
                                    <h3 className="text-xl font-bold text-brand-text dark:text-dark-text mb-3">
                                        {law.name}
                                    </h3>
                                    <p className="text-sm text-brand-textLight dark:text-dark-textLight leading-relaxed">
                                        {law.description}
                                    </p>
                                </div>
                            </MotionInView>
                        ))}
                    </div>
                </div>
            </section>

            {/* Philosophy */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                        <MotionInView
                            initial={{ opacity: 0, x: -50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            className="relative"
                        >
                            <img
                                src="/photos/morning-run.webp"
                                alt="Meditation in nature"
                                className="w-full rounded-3xl shadow-2xl"
                            />
                        </MotionInView>

                        <MotionInView
                            initial={{ opacity: 0, x: 50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                        >
                            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                                The Lifeline Philosophy
                            </h2>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6 leading-relaxed">
                                For over two decades, Lifeline Wellness Institute has been a sanctuary for transformation—helping
                                people overcome chronic fatigue, diabetes, obesity, and stress through nature's simple remedies.
                            </p>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-8 leading-relaxed">
                                We believe that the body has an innate capacity to heal when given the right conditions.
                                Our programs don't fight disease—they create an environment where health can flourish.
                            </p>
                            <div className="bg-brand-primaryLight dark:bg-dark-primaryLight p-6 rounded-2xl">
                                <p className="text-brand-primary font-medium italic">
                                    "Rooted in Nature, Guided by Science, Nurtured by Care"
                                </p>
                            </div>
                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="py-16 px-4 bg-brand-text dark:bg-dark-bgTertiary">
                <div className="max-w-4xl mx-auto text-center">
                    <h2 className="text-3xl font-serif font-bold text-white mb-4">
                        Experience the Laws in Action
                    </h2>
                    <p className="text-white/70 mb-8">
                        Every Lifeline program integrates these 12 laws into daily rituals and practices.
                    </p>
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                        <Link
                            to="/programs"
                            className="inline-flex items-center gap-2 bg-brand-accent text-brand-text px-8 py-4 rounded-full font-semibold shadow-lg hover:shadow-xl transition-all"
                        >
                            Explore Our Programs
                        </Link>
                    </motion.div>
                </div>
            </section>
        </div>
    );
};

export default LawsOfNaturePage;
