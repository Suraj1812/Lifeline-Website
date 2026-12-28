import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import {
    Heart,
    Leaf,
    Sun,
    Droplets,
    Wind,
    Moon,
    Activity,
    Scale,
    Users,
    Smartphone,
    ArrowRight,
    Quote,
    Sparkles,
    Loader2,
    Apple,
    Target,
    Timer,
    HeartHandshake,
    Brain,
    Trees
} from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, premiumEase } from '../components/AnimatedText';
import { Link } from 'react-router-dom';
import SEOHead from '@/components/seo/SEOHead';
import BreadcrumbSchema from '@/components/seo/BreadcrumbSchema';
import { useLawsOfNature, useImpactStats } from '../contexts/SiteContentContext';

const IMPACT_STATS_FALLBACK = [
    { value: '20+', label: 'Years of Impact' },
    { value: '1000s', label: 'Lives Transformed' },
    { value: '4', label: 'Continents Reached' },
    { value: '14', label: 'Laws of Wellness' },
];

// Icon mapping for laws of wellness
const lawIconMap: Record<string, React.ReactNode> = {
    sun: <Sun className="w-6 h-6" />,
    wind: <Wind className="w-6 h-6" />,
    leaf: <Leaf className="w-6 h-6" />,
    moon: <Moon className="w-6 h-6" />,
    droplets: <Droplets className="w-6 h-6" />,
    activity: <Activity className="w-6 h-6" />,
    scale: <Scale className="w-6 h-6" />,
    heart: <Heart className="w-6 h-6" />,
    apple: <Apple className="w-6 h-6" />,
    target: <Target className="w-6 h-6" />,
    timer: <Timer className="w-6 h-6" />,
    'heart-handshake': <HeartHandshake className="w-6 h-6" />,
    'hand-heart': <Heart className="w-6 h-6" />,
    brain: <Brain className="w-6 h-6" />,
    trees: <Trees className="w-6 h-6" />,
    users: <Users className="w-6 h-6" />,
};

const AboutPage: React.FC = () => {
    const { laws, loading: lawsLoading } = useLawsOfNature();
    const { stats: dynamicStats, loading: statsLoading } = useImpactStats();
    const [selectedLawIdx, setSelectedLawIdx] = useState<number | null>(null);

    const impactStats = dynamicStats.length > 0 ? dynamicStats : IMPACT_STATS_FALLBACK;

    return (
        <div className="about-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/about" />
            <BreadcrumbSchema items={[{ label: 'About Us' }]} />
            <PageHero
                title="Our Story"
                subtitle="About Lifeline"
                description="For over two decades, we've been guiding thousands toward whole-health recovery through timeless natural principles."
                backgroundImage="/photos/community.webp"
                breadcrumbs={[{ label: 'About', href: '/about' }]}
                height="medium"
            />

            {/* Origins Section */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                        <MotionInView
                            initial={{ opacity: 0, x: -50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.8, ease: premiumEase }}
                        >
                            <span className="inline-block bg-brand-primary/10 text-brand-primary px-4 py-2 rounded-full text-sm font-bold mb-4">
                                Origins
                            </span>
                            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                                A Vision Born from <span className="text-brand-primary">Personal Transformation</span>
                            </h2>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6 leading-relaxed">
                                Lifeline was born in 2002 with a bold vision: to make whole-health recovery accessible and affordable.
                                Inspired by Lifeline to Africa, a nonprofit that shared timeless healing principles—sunlight, fresh air,
                                nutrition, rest, water, exercise, balance, and trust in God—our founder, Peter Carstens, brought these
                                truths into everyday life.
                            </p>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6 leading-relaxed">
                                An agricultural engineer from Germany, Peter had faced his own serious health challenges: obesity,
                                hypertension, liver problems, chronic fatigue, and suspected colon cancer. Instead of resigning to decline,
                                he embraced the natural laws of wellness—and reversed his conditions.
                            </p>
                            <div className="bg-brand-primaryLight dark:bg-dark-primaryLight p-6 rounded-2xl border-l-4 border-brand-primary">
                                <p className="text-brand-primary font-medium italic">
                                    "That transformation became the seed for Lifeline."
                                </p>
                            </div>
                        </MotionInView>

                        <MotionInView
                            initial={{ opacity: 0, x: 50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.8, ease: premiumEase }}
                            className="relative"
                        >
                            <div className="relative">
                                <img
                                    src="/photos/lecture.webp"
                                    alt="Nature and wellness"
                                    className="w-full rounded-3xl shadow-2xl"
                                />
                                <MotionInView
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    whileInView={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.3 }}
                                    className="absolute -bottom-8 -left-8 bg-white dark:bg-dark-bgSecondary p-6 rounded-2xl shadow-xl"
                                >
                                    <p className="text-4xl font-bold text-brand-primary">2002</p>
                                    <p className="text-sm text-brand-textLight dark:text-dark-textLight">Founded</p>
                                </MotionInView>
                            </div>
                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* Philosophy Section */}
            <section className="py-24 px-4 bg-gradient-to-br from-brand-text to-brand-text/90 dark:from-dark-bgTertiary dark:to-dark-bg">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <span className="inline-block bg-white/10 text-white px-4 py-1 rounded-full text-sm font-semibold mb-4">
                            Philosophy
                        </span>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-6">
                            <AnimatedText text="An Educational Sanctuary" />
                        </h2>
                        <p className="text-white/70 max-w-3xl mx-auto text-lg leading-relaxed">
                            Lifeline has never been a treatment center. It is an educational sanctuary, guiding individuals
                            to recover, sustain, and thrive by aligning with the body's natural rhythms. We don't manage
                            symptoms—we address the root causes.
                        </p>
                    </AnimatedSection>

                    {/* 12 Laws of Wellness */}
                    <div className="mb-16">
                        <h3 className="text-center text-white/90 text-sm font-semibold uppercase tracking-wider mb-8">
                            Our Foundation: The 12 Laws of Wellness
                        </h3>
                        {lawsLoading ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="w-8 h-8 animate-spin text-white/50" />
                            </div>
                        ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
                            {laws.map((law, idx) => (
                                <MotionInView
                                    key={law.name}
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ delay: idx * 0.03 }}
                                    whileHover={{ y: -5 }}
                                    onClick={() => setSelectedLawIdx(selectedLawIdx === idx ? null : idx)}
                                    className={`bg-white/10 backdrop-blur-sm rounded-2xl p-4 text-center border cursor-pointer transition-all ${
                                        selectedLawIdx === idx
                                            ? 'border-brand-accent ring-2 ring-brand-accent/50 bg-white/20'
                                            : 'border-white/10 hover:border-white/30'
                                    }`}
                                >
                                    <div
                                        className="w-12 h-12 mx-auto mb-3 rounded-xl flex items-center justify-center"
                                        style={{ backgroundColor: `${law.color}30`, color: law.color }}
                                    >
                                        {lawIconMap[law.icon] || <Heart className="w-6 h-6" />}
                                    </div>
                                    <p className="text-white text-sm font-medium">{law.name}</p>
                                </MotionInView>
                            ))}
                        </div>
                        )}
                    </div>

                    {/* Quote / Selected Law Description */}
                    <div className="bg-white/5 backdrop-blur-sm rounded-3xl p-8 md:p-12 text-center border border-white/10 min-h-[200px] flex flex-col items-center justify-center">
                        <AnimatePresence mode="wait">
                            {selectedLawIdx !== null && laws[selectedLawIdx] ? (
                                <motion.div
                                    key={`law-${selectedLawIdx}`}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.25 }}
                                    className="flex flex-col items-center"
                                >
                                    <div
                                        className="w-16 h-16 rounded-2xl flex items-center justify-center mb-6"
                                        style={{ backgroundColor: `${laws[selectedLawIdx].color}30`, color: laws[selectedLawIdx].color }}
                                    >
                                        {lawIconMap[laws[selectedLawIdx].icon] || <Heart className="w-8 h-8" />}
                                    </div>
                                    <h4 className="text-2xl font-bold text-white mb-4">{laws[selectedLawIdx].name}</h4>
                                    <p className="text-lg text-white/80 leading-relaxed max-w-3xl">
                                        {laws[selectedLawIdx].description}
                                    </p>
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="philosophy-quote"
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.25 }}
                                    className="flex flex-col items-center"
                                >
                                    <Quote className="w-12 h-12 text-brand-accent/50 mb-6" />
                                    <p className="text-xl md:text-2xl text-white font-medium mb-6 leading-relaxed">
                                        "Our approach is always positive, practical, and sustainable—helping people rediscover
                                        the innate intelligence of their body and mind."
                                    </p>
                                    <p className="text-white/90">— Lifeline Philosophy</p>
                                </motion.div>
                            )}
                        </AnimatePresence>
                        <Link
                            to="/laws-of-nature"
                            className="inline-flex items-center gap-2 text-brand-accent hover:text-white text-sm mt-6 transition-colors"
                        >
                            View all 12 Laws <ArrowRight size={14} />
                        </Link>
                    </div>
                </div>
            </section>

            {/* Impact Section */}
            <section className="py-24 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                        <MotionInView
                            initial={{ opacity: 0, x: -50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                        >
                            <span className="inline-block bg-brand-secondary/20 text-brand-secondary px-4 py-2 rounded-full text-sm font-bold mb-4">
                                Impact
                            </span>
                            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                                Two Decades of <span className="text-brand-primary">Transformation</span>
                            </h2>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6 leading-relaxed">
                                Over two decades, Lifeline has helped thousands across America, Africa, Europe, and Asia
                                heal from chronic lifestyle disorders, regain vitality, and become aware of the deeper
                                connection between their mind, body, and choices.
                            </p>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-8 leading-relaxed">
                                We've been known for our plant-based nutrition, lifestyle counseling, detox rituals,
                                and health-enhancing therapies. Many who began as participants have since become leaders
                                and change agents, carrying this message to their families, communities, and beyond.
                            </p>

                            {/* Stats Grid */}
                            <div className="grid grid-cols-2 gap-4">
                                {statsLoading ? (
                                    <div className="col-span-2 flex justify-center py-8">
                                        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
                                    </div>
                                ) : (
                                    impactStats.map((stat, idx) => (
                                    <MotionInView
                                        key={idx}
                                        initial={{ opacity: 0, y: 20 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.1 }}
                                        className="bg-brand-bg dark:bg-dark-bg p-4 rounded-2xl text-center"
                                    >
                                        <p className="text-3xl font-bold text-brand-primary">{stat.value}</p>
                                        <p className="text-sm text-brand-textLight dark:text-dark-textLight">{stat.label}</p>
                                    </MotionInView>
                                )))}
                            </div>
                        </MotionInView>

                        <MotionInView
                            initial={{ opacity: 0, x: 50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            className="relative"
                        >
                            <div className="grid grid-cols-2 gap-4">
                                <motion.div
                                    whileHover={{ scale: 1.02 }}
                                    className="rounded-2xl overflow-hidden shadow-xl aspect-[4/3] sm:aspect-[3/2]"
                                >
                                    <img
                                        src="/photos/hug.webp"
                                        alt="Wellness activity"
                                        className="w-full h-full object-cover"
                                    />
                                </motion.div>
                                <motion.div
                                    whileHover={{ scale: 1.02 }}
                                    className="rounded-2xl overflow-hidden shadow-xl mt-8 aspect-[4/3] sm:aspect-[3/2]"
                                >
                                    <img
                                        src="/photos/walk.webp"
                                        alt="Healthy nutrition"
                                        className="w-full h-full object-cover"
                                    />
                                </motion.div>
                                <motion.div
                                    whileHover={{ scale: 1.02 }}
                                    className="rounded-2xl overflow-hidden shadow-xl aspect-[4/3] sm:aspect-[3/2]"
                                >
                                    <img
                                        src="/photos/morning-run.webp"
                                        alt="Meditation"
                                        className="w-full h-full object-cover"
                                    />
                                </motion.div>
                                <motion.div
                                    whileHover={{ scale: 1.02 }}
                                    className="rounded-2xl overflow-hidden shadow-xl mt-8 aspect-[4/3] sm:aspect-[3/2]"
                                >
                                    <img
                                        src="/photos/cooking.webp"
                                        alt="Community"
                                        className="w-full h-full object-cover"
                                    />
                                </motion.div>
                            </div>

                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* Digitisation Section */}
            <section className="py-24 px-4 bg-brand-bg dark:bg-dark-bg">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                        <MotionInView
                            initial={{ opacity: 0, y: 50 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            className="relative order-2 lg:order-1"
                        >
                            {/* Phone Mockup */}
                            <div className="flex justify-center">
                                <motion.div
                                    animate={{ y: [0, -10, 0] }}
                                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                                    className="relative"
                                >
                                    <div className="app-mock w-[260px] md:w-[280px] bg-gray-900 rounded-[2.5rem] p-2.5 shadow-2xl">
                                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-5 bg-gray-900 rounded-b-xl z-10" />
                                        <div className="w-full bg-gray-50 rounded-[2rem] overflow-hidden aspect-[9/19.5]">
                                            {/* Animated App Screen */}
                                            <div className="h-full flex flex-col">
                                                {/* Status Bar */}
                                                <div className="flex justify-between items-center px-4 pt-2 text-[10px] text-gray-500">
                                                    <span>9:41</span>
                                                    <div className="flex gap-1">
                                                        <div className="w-1 h-2 bg-gray-500 rounded-sm" />
                                                        <div className="w-1 h-2.5 bg-gray-500 rounded-sm" />
                                                        <div className="w-1 h-3 bg-gray-400 rounded-sm" />
                                                    </div>
                                                </div>

                                                {/* App Header */}
                                                <div className="flex items-center justify-between px-4 py-2">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-8 h-8 bg-brand-primary rounded-xl flex items-center justify-center">
                                                            <Sparkles className="w-4 h-4 text-white" />
                                                        </div>
                                                        <span className="text-sm font-bold text-gray-800">Lifeline</span>
                                                    </div>
                                                    <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-sm">
                                                        👤
                                                    </div>
                                                </div>

                                                {/* Content */}
                                                <div className="flex-1 px-4 pb-3 flex flex-col gap-3">
                                                    {/* Welcome Card */}
                                                    <MotionInView
                                                        initial={{ opacity: 0, y: 10 }}
                                                        whileInView={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: 0.2 }}
                                                        className="bg-gradient-to-r from-brand-primary to-teal-500 rounded-2xl p-4"
                                                    >
                                                        <p className="text-white text-[11px] font-medium mb-1">Good Morning!</p>
                                                        <p className="text-white/80 text-[9px]">Your wellness journey continues</p>
                                                        <div className="flex items-center gap-2 mt-2">
                                                            <div className="bg-white/20 rounded-full px-2 py-1">
                                                                <span className="text-white text-[8px]">🔥 7 Day Streak</span>
                                                            </div>
                                                        </div>
                                                    </MotionInView>

                                                    {/* Quick Stats */}
                                                    <MotionInView
                                                        initial={{ opacity: 0, y: 10 }}
                                                        whileInView={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: 0.3 }}
                                                        className="grid grid-cols-2 gap-2"
                                                    >
                                                        <div className="bg-white rounded-xl p-3 shadow-sm">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <div className="w-6 h-6 bg-cyan-100 rounded-full flex items-center justify-center">
                                                                    <span className="text-xs">💧</span>
                                                                </div>
                                                                <span className="text-[9px] text-gray-500">Hydration</span>
                                                            </div>
                                                            <p className="text-base font-bold text-gray-800">1.5L</p>
                                                            <p className="text-[8px] text-teal-500">75% of goal</p>
                                                        </div>
                                                        <div className="bg-white rounded-xl p-3 shadow-sm">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <div className="w-6 h-6 bg-amber-100 rounded-full flex items-center justify-center">
                                                                    <span className="text-xs">🧘</span>
                                                                </div>
                                                                <span className="text-[9px] text-gray-500">Rituals</span>
                                                            </div>
                                                            <p className="text-base font-bold text-gray-800">3/4</p>
                                                            <p className="text-[8px] text-amber-500">Keep going!</p>
                                                        </div>
                                                    </MotionInView>

                                                    {/* Welly AI Card */}
                                                    <MotionInView
                                                        initial={{ opacity: 0, y: 10 }}
                                                        whileInView={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: 0.4 }}
                                                        className="bg-white rounded-2xl p-3 shadow-sm"
                                                    >
                                                        <div className="flex items-start gap-3">
                                                            <div className="w-10 h-10 bg-gradient-to-br from-rose-400 to-orange-400 rounded-full flex items-center justify-center flex-shrink-0">
                                                                <span className="text-white text-sm">🤖</span>
                                                            </div>
                                                            <div className="flex-1">
                                                                <p className="text-[10px] font-bold text-gray-800 mb-1">Welly - AI Coach</p>
                                                                <p className="text-[9px] text-gray-500 leading-relaxed">
                                                                    "Great progress today! Remember to take a short walk after lunch."
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </MotionInView>

                                                    {/* Today's Focus */}
                                                    <MotionInView
                                                        initial={{ opacity: 0, y: 10 }}
                                                        whileInView={{ opacity: 1, y: 0 }}
                                                        transition={{ delay: 0.5 }}
                                                        className="bg-white rounded-2xl p-3 shadow-sm"
                                                    >
                                                        <p className="text-[10px] font-bold text-gray-800 mb-2">Today's Focus</p>
                                                        <div className="space-y-2">
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-5 h-5 bg-green-100 rounded-full flex items-center justify-center">
                                                                    <span className="text-[10px]">✓</span>
                                                                </div>
                                                                <span className="text-[9px] text-gray-600 line-through">Morning meditation</span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-5 h-5 bg-green-100 rounded-full flex items-center justify-center">
                                                                    <span className="text-[10px]">✓</span>
                                                                </div>
                                                                <span className="text-[9px] text-gray-600 line-through">Log breakfast</span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-5 h-5 bg-gray-100 rounded-full flex items-center justify-center">
                                                                    <span className="text-[10px] text-gray-400">○</span>
                                                                </div>
                                                                <span className="text-[9px] text-gray-600">Evening walk</span>
                                                            </div>
                                                        </div>
                                                    </MotionInView>
                                                </div>

                                                {/* Bottom Navigation */}
                                                <div className="flex items-center justify-around py-2 px-3 bg-white border-t border-gray-100">
                                                    <div className="flex flex-col items-center">
                                                        <div className="w-5 h-5 text-teal-500">🏠</div>
                                                        <span className="text-[7px] text-teal-500">Home</span>
                                                    </div>
                                                    <div className="flex flex-col items-center">
                                                        <div className="w-5 h-5 text-gray-400">📊</div>
                                                        <span className="text-[7px] text-gray-400">Progress</span>
                                                    </div>
                                                    <div className="flex flex-col items-center">
                                                        <div className="w-6 h-6 bg-gradient-to-br from-rose-400 to-orange-400 rounded-full" />
                                                        <span className="text-[7px] text-gray-400">Welly</span>
                                                    </div>
                                                    <div className="flex flex-col items-center">
                                                        <div className="w-5 h-5 text-gray-400">👥</div>
                                                        <span className="text-[7px] text-gray-400">Community</span>
                                                    </div>
                                                    <div className="flex flex-col items-center">
                                                        <div className="w-5 h-5 text-gray-400">⚙️</div>
                                                        <span className="text-[7px] text-gray-400">Settings</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Floating Elements */}
                                    <motion.div
                                        animate={{ y: [0, -5, 0], x: [0, 5, 0] }}
                                        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                                        className="absolute -top-4 -right-4 bg-brand-accent text-brand-text px-4 py-2 rounded-xl shadow-lg text-sm font-bold"
                                    >
                                        Welly AI
                                    </motion.div>
                                    <motion.div
                                        animate={{ y: [0, 5, 0], x: [0, -5, 0] }}
                                        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 1 }}
                                        className="absolute -bottom-4 -left-4 bg-brand-secondary text-brand-text px-4 py-2 rounded-xl shadow-lg text-sm font-bold"
                                    >
                                        Care Partners
                                    </motion.div>
                                </motion.div>
                            </div>
                        </MotionInView>

                        <MotionInView
                            initial={{ opacity: 0, x: 50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            className="order-1 lg:order-2"
                        >
                            <span className="inline-block bg-brand-accent/20 text-brand-accent px-4 py-2 rounded-full text-sm font-bold mb-4">
                                Digitisation
                            </span>
                            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                                Lifeline is <span className="text-brand-primary">Everywhere You Are</span>
                            </h2>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6 leading-relaxed">
                                What began as a two-week in-person program has evolved with time. Today, Lifeline is
                                not confined to one location—it is everywhere you are.
                            </p>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-8 leading-relaxed">
                                Through the Lifeline Wellness App, guided programs, real Care Partners, and Welly—our
                                AI wellness coach—we deliver daily nudges, assessments, and support that make prevention
                                and recovery part of life.
                            </p>

                            <div className="space-y-4 mb-8">
                                {[
                                    'Lifeline Wellness App',
                                    'Guided At Home Programs',
                                    'Real Care Partners',
                                    'Welly - AI Wellness Coach',
                                    'Daily Nudges & Assessments',
                                ].map((item, idx) => (
                                    <MotionInView
                                        key={idx}
                                        initial={{ opacity: 0, x: 20 }}
                                        whileInView={{ opacity: 1, x: 0 }}
                                        transition={{ delay: idx * 0.1 }}
                                        className="flex items-center gap-3"
                                    >
                                        <div className="w-6 h-6 bg-brand-primary rounded-full flex items-center justify-center">
                                            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                        <span className="text-brand-text dark:text-dark-text font-medium">{item}</span>
                                    </MotionInView>
                                ))}
                            </div>

                            <Link
                                to="/app"
                                className="inline-flex items-center gap-2 bg-brand-primary text-white px-6 py-3 rounded-full font-semibold hover:bg-brand-primaryDark transition-all shadow-lg"
                            >
                                Explore the App
                                <ArrowRight size={18} />
                            </Link>
                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* CTA Section */}
            <section className="py-20 px-4 bg-gradient-to-r from-brand-primary to-brand-accent">
                <div className="max-w-4xl mx-auto text-center">
                    <MotionInView
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                    >
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-4">
                            Begin Your Transformation Today
                        </h2>
                        <p className="text-white/80 mb-8 max-w-2xl mx-auto">
                            Join thousands who have rediscovered the joy of living well. Your journey to whole-health
                            recovery starts with a single step.
                        </p>
                        <div className="flex flex-wrap justify-center gap-4">
                            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                                <Link
                                    to="/programs"
                                    className="inline-flex items-center gap-2 bg-white text-brand-primary px-8 py-4 rounded-full font-semibold shadow-lg"
                                >
                                    Explore Programs
                                    <ArrowRight size={18} />
                                </Link>
                            </motion.div>
                            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                                <Link
                                    to="/contact"
                                    className="inline-flex items-center gap-2 bg-white/20 text-white px-8 py-4 rounded-full font-semibold border border-white/30"
                                >
                                    Get in Touch
                                </Link>
                            </motion.div>
                        </div>
                    </MotionInView>
                </div>
            </section>
        </div>
    );
};

export default AboutPage;
