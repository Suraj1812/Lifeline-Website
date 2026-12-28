import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Check, ArrowRight, ArrowLeft, Clipboard, Target, Users, BarChart3, Sparkles, Clock, Calendar, Gift, Heart, Home, Laptop, Loader2 } from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, premiumEase } from '../components/AnimatedText';
import { useProcessSteps } from '../contexts/SiteContentContext';
import { Link, useSearchParams } from 'react-router-dom';
import UpcomingEvents from '../components/UpcomingEvents';
import { usePrograms } from '../hooks/usePrograms';
import { Program, FeaturesSection, OutcomesSection } from '../types/program';
import SEOHead from '@/components/seo/SEOHead';
import HowToSchema from '@/components/seo/HowToSchema';
import { lightPhoto } from '@/utils/lightPhoto';

// Icon mapping for programs
const getIconForProgram = (shortName?: string, name?: string) => {
    const key = (shortName || name || '').toLowerCase();
    if (key.includes('kyh') || key.includes('know')) return <Clipboard className="w-5 h-5" />;
    if (key.includes('tyh') || key.includes('transform')) return <Target className="w-5 h-5" />;
    if (key.includes('syh') || key.includes('sustain')) return <Calendar className="w-5 h-5" />;
    if (key.includes('dyh') || key.includes('detox')) return <Heart className="w-5 h-5" />;
    if (key.includes('cancer') || key.includes('wellness')) return <Heart className="w-5 h-5" />;
    if (key.includes('refresh')) return <Gift className="w-5 h-5" />;
    if (key.includes('boost') || key.includes('4-day')) return <Sparkles className="w-5 h-5" />;
    return <Target className="w-5 h-5" />;
};

// Color mapping for programs
const getColorForProgram = (color?: string, shortName?: string): string => {
    if (color === 'primary') return 'bg-brand-primary';
    if (color === 'secondary') return 'bg-brand-secondary';
    if (color === 'accent') return 'bg-brand-accent';

    // Fallback based on shortName
    const key = (shortName || '').toLowerCase();
    if (key.includes('syh')) return 'bg-brand-secondary';
    if (key.includes('dyh') || key.includes('cancer') || key.includes('boost')) return 'bg-brand-accent';
    return 'bg-brand-primary';
};

// Convert Program sections to display format
interface DisplaySection {
    title: string;
    items: string[];
}

interface DisplayProgram {
    id: string;
    slug: string;
    name: string;
    shortName: string;
    icon: React.ReactNode;
    color: string;
    duration: string;
    type: 'digital' | 'residential';
    tagline: string;
    alumni?: boolean;
    sections?: DisplaySection[];
    steps?: { title: string; description: string }[];
}

const convertProgramToDisplay = (program: Program): DisplayProgram => {
    const sections: DisplaySection[] = [];

    // Build sections from program.sections
    const featuresSections = program.sections?.filter(s => s.type === 'features') || [];
    const outcomesSection = program.sections?.find(s => s.type === 'outcomes');

    // Add features sections
    featuresSections.forEach(fs => {
        if ('features' in fs) {
            const featuresSection = fs as FeaturesSection;
            sections.push({
                title: featuresSection.heading || "What's Included",
                items: featuresSection.features.map(f => f.title),
            });
        }
    });

    // Add outcomes section
    if (outcomesSection && 'outcomes' in outcomesSection) {
        const outcomes = outcomesSection as OutcomesSection;
        sections.push({
            title: outcomes.heading || 'Expected Outcomes',
            items: outcomes.outcomes,
        });
    }

    // If no sections were built, create default from description
    if (sections.length === 0 && program.description) {
        sections.push({
            title: 'About',
            items: [program.description.substring(0, 100) + '...'],
        });
    }

    return {
        id: program.id,
        slug: program.slug || program.id,
        name: program.name,
        shortName: program.shortName || program.name.split(' ').map(w => w[0]).join(''),
        icon: getIconForProgram(program.shortName, program.name),
        color: getColorForProgram(program.color, program.shortName),
        duration: program.duration,
        type: program.type,
        tagline: program.tagline,
        alumni: program.alumni,
        sections: sections.length > 0 ? sections : undefined,
    };
};

const HowItWorksPage: React.FC = () => {
    const [searchParams] = useSearchParams();
    const programFromUrl = searchParams.get('program');
    const typeFromUrl = searchParams.get('type');

    const [programType, setProgramType] = useState<'residential' | 'digital'>(
        typeFromUrl === 'residential' || typeFromUrl === 'digital' ? typeFromUrl : 'residential'
    );

    // Fetch process steps from Firestore
    const { steps: processSteps, loading: stepsLoading } = useProcessSteps();

    // Fetch programs from Firestore
    const { programs: digitalProgramsRaw, loading: digitalLoading } = usePrograms({ type: 'digital', published: true });
    const { programs: residentialProgramsRaw, loading: residentialLoading } = usePrograms({ type: 'residential', published: true });

    // Convert to display format
    const digitalPrograms = useMemo(() => digitalProgramsRaw.map(convertProgramToDisplay), [digitalProgramsRaw]);
    const residentialPrograms = useMemo(() => residentialProgramsRaw.map(convertProgramToDisplay), [residentialProgramsRaw]);

    const loading = programType === 'digital' ? digitalLoading : residentialLoading;
    const currentPrograms = programType === 'residential' ? residentialPrograms : digitalPrograms;

    const [activeProgram, setActiveProgram] = useState<string>('');

    // Update active program when URL param or program type changes
    useEffect(() => {
        if (currentPrograms.length === 0) return;

        if (programFromUrl && currentPrograms.some(p => p.id === programFromUrl)) {
            setActiveProgram(programFromUrl);
            // Scroll to program section after a brief delay
            setTimeout(() => {
                const programSection = document.getElementById('program-how-it-works');
                if (programSection) {
                    programSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }, 100);
        } else if (!activeProgram || !currentPrograms.some(p => p.id === activeProgram)) {
            // Reset to first program when type changes or no valid selection
            setActiveProgram(currentPrograms[0]?.id || '');
        }
    }, [programFromUrl, programType, currentPrograms, activeProgram]);

    const stepIcons = [
        <Clipboard className="w-8 h-8" />,
        <Target className="w-8 h-8" />,
        <Users className="w-8 h-8" />,
        <BarChart3 className="w-8 h-8" />,
    ];

    return (
        <div className="how-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/how-it-works" />
            <HowToSchema
                name="How to Start Your Wellness Transformation"
                description="A proven 4-step framework from health assessment to sustained wellness transformation with Lifeline Wellness Institute."
                steps={[
                    { name: 'Take a Health Assessment', text: 'Begin with Know Your Health (KYH) — a comprehensive assessment measuring your wellness through Self Care, Joy Care, Haemo Care, and Fit Care evaluations.', url: '/assessments' },
                    { name: 'Choose Your Program', text: 'Based on your results, select the best program: TYH Residential for immersive transformation, TYH at Home for digital coaching, or DYH for intensive detox.', url: '/programs' },
                    { name: 'Transform with Expert Guidance', text: 'Follow your personalized plan with expert-guided nutrition, yoga, meditation, and lifestyle changes. Track progress through the WellM app with your dedicated care partner.' },
                    { name: 'Sustain Your Results', text: 'Continue with Sustain Your Health (SYH) for ongoing support, regular reassessments, and community engagement to maintain your transformation.' },
                ]}
            />
            <PageHero
                title="Simple. Structured. Measurable."
                subtitle="Transform Your Health"
                description="Every Lifeline program follows our Full-Circle Care framework—so it's easy to start, stay engaged, and see results."
                backgroundImage="/photos/health-test.webp"
                breadcrumbs={[{ label: 'How It Works', href: '/how-it-works' }]}
                cta={{ text: 'Begin Your Transformation', href: '/contact' }}
                height="medium"
            />

            {/* Process Steps */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Your 4-Step Journey" highlightWords={['4-Step']} />
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            A simple, proven framework that guides you from clarity to lasting transformation.
                        </p>
                    </AnimatedSection>

                    {stepsLoading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-12 h-12 animate-spin text-brand-primary" />
                        </div>
                    ) : (
                    <div className="space-y-16">
                        {processSteps.map((step, idx) => (
                            <MotionInView
                                key={step.step}
                                initial={{ opacity: 0, y: 50 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ margin: "-100px" }}
                                transition={{ duration: 0.8, delay: idx * 0.1, ease: premiumEase }}
                                className={`grid grid-cols-1 lg:grid-cols-2 gap-12 items-center ${idx % 2 === 1 ? 'lg:flex-row-reverse' : ''
                                    }`}
                            >
                                {/* Content */}
                                <div className={`space-y-6 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                                    <div className="flex items-center gap-4">
                                        <motion.div
                                            whileHover={{ scale: 1.1, rotate: 5 }}
                                            className="w-16 h-16 bg-brand-primary rounded-2xl flex items-center justify-center text-white shadow-lg"
                                        >
                                            {stepIcons[idx]}
                                        </motion.div>
                                        <div>
                                            <span className="text-sm font-bold text-brand-primary uppercase tracking-wide">
                                                Step {step.step}
                                            </span>
                                            <h3 className="text-2xl md:text-3xl font-serif font-bold text-brand-text dark:text-dark-text">
                                                {step.title}
                                            </h3>
                                        </div>
                                    </div>

                                    <p className="text-lg text-brand-primary font-medium">{step.subtitle}</p>
                                    <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">
                                        {step.description}
                                    </p>

                                    <ul className="space-y-3">
                                        {step.features.map((feature, i) => (
                                            <MotionInView
                                                as="li"
                                                key={i}
                                                initial={{ opacity: 0, x: -20 }}
                                                whileInView={{ opacity: 1, x: 0 }}
                                                transition={{ delay: 0.3 + i * 0.1 }}
                                                className="flex items-start gap-3"
                                            >
                                                <Check className="w-5 h-5 text-brand-primary flex-shrink-0 mt-0.5" />
                                                <span className="text-brand-text dark:text-dark-text">{feature}</span>
                                            </MotionInView>
                                        ))}
                                    </ul>
                                </div>

                                {/* Visual */}
                                <motion.div
                                    className={`${idx % 2 === 1 ? 'lg:order-1' : ''}`}
                                    whileHover={{ scale: 1.02 }}
                                >
                                    <div className="relative">
                                        <div className="aspect-[4/3] rounded-3xl overflow-hidden shadow-2xl">
                                            <img
                                                src={lightPhoto(step.image) || [
                                                    '/photos/microscope.webp',
                                                    '/photos/dining-hall.webp',
                                                    '/photos/stretching.webp',
                                                    '/photos/friends.webp'
                                                ][idx]}
                                                alt={step.title}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                        <MotionInView
                                            initial={{ opacity: 0, scale: 0.8 }}
                                            whileInView={{ opacity: 1, scale: 1 }}
                                            transition={{ delay: 0.5 }}
                                            className="absolute -bottom-4 -right-4 bg-brand-primary text-white w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold shadow-lg"
                                        >
                                            {step.step}
                                        </MotionInView>
                                    </div>
                                </motion.div>
                            </MotionInView>
                        ))}
                    </div>
                    )}
                </div>
            </section>

            {/* Program-Specific How It Works */}
            <section id="program-how-it-works" className="py-20 px-4 bg-gradient-to-br from-brand-text to-brand-text/90 dark:from-dark-bgTertiary dark:to-dark-bg">
                <div className="max-w-6xl mx-auto">
                    {/* Back button when accessing specific program */}
                    {programFromUrl && (
                        <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="mb-6"
                        >
                            <Link
                                to="/programs"
                                className="inline-flex items-center gap-2 text-white/70 hover:text-white transition-colors text-sm font-medium"
                            >
                                <ArrowLeft size={16} />
                                Back to Programs
                            </Link>
                        </motion.div>
                    )}

                    <AnimatedSection className="text-center mb-12">
                        <span className="inline-block bg-white/10 text-white px-4 py-1 rounded-full text-sm font-semibold mb-4">
                            Program Details
                        </span>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-4">
                            <AnimatedText text="How Each Program Works" />
                        </h2>
                        <p className="text-white/70 max-w-2xl mx-auto">
                            Select a program to see the step-by-step journey.
                        </p>
                    </AnimatedSection>

                    {/* Program Type Toggle */}
                    <div className="flex justify-center mb-8">
                        <div className="inline-flex bg-white/10 rounded-full p-1">
                            <motion.button
                                onClick={() => setProgramType('residential')}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className={`px-6 py-3 rounded-full font-semibold text-sm transition-all flex items-center gap-2 ${programType === 'residential'
                                    ? 'bg-brand-accent text-brand-text shadow-lg'
                                    : 'text-white/80 hover:text-white'
                                    }`}
                            >
                                <Home size={18} />
                                Residential
                            </motion.button>
                            <motion.button
                                onClick={() => setProgramType('digital')}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className={`px-6 py-3 rounded-full font-semibold text-sm transition-all flex items-center gap-2 ${programType === 'digital'
                                    ? 'bg-brand-accent text-brand-text shadow-lg'
                                    : 'text-white/80 hover:text-white'
                                    }`}
                            >
                                <Laptop size={18} />
                                At Home
                            </motion.button>
                        </div>
                    </div>

                    {/* Program Tabs */}
                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-white/70" />
                        </div>
                    ) : currentPrograms.length === 0 ? (
                        <div className="text-center py-12">
                            <p className="text-white/70">No programs available at this time.</p>
                        </div>
                    ) : (
                        <>
                            <div className="flex flex-wrap justify-center gap-2 mb-12">
                                {currentPrograms.map((program) => (
                                    <motion.button
                                        key={program.id}
                                        onClick={() => setActiveProgram(program.id)}
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                        className={`px-5 py-2.5 rounded-full font-semibold text-sm transition-all flex items-center gap-2 ${activeProgram === program.id
                                            ? 'bg-white text-brand-text shadow-lg'
                                            : 'bg-white/10 text-white/80 hover:bg-white/20'
                                            }`}
                                    >
                                        {program.icon}
                                        <span className="hidden sm:inline">{program.name}</span>
                                        <span className="sm:hidden">{program.shortName}</span>
                                    </motion.button>
                                ))}
                            </div>

                            {/* Active Program Content */}
                            <AnimatePresence mode="wait">
                                {currentPrograms.map((program) => (
                                    activeProgram === program.id && (
                                <motion.div
                                    key={program.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -20 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    {/* Program Header */}
                                    <div className="text-center mb-10">
                                        <div className={`inline-flex items-center gap-2 ${program.color} text-white px-4 py-2 rounded-full text-sm font-bold mb-2`}>
                                            <Clock size={14} />
                                            {program.duration}
                                        </div>
                                        <h3 className="text-2xl font-bold text-white">{program.name}</h3>
                                        <p className="text-white/60 text-sm mt-1 capitalize">{programType} Program</p>
                                    </div>

                                    {/* Steps Grid or Sections */}
                                    {'steps' in program && program.steps ? (
                                        <div className={`grid grid-cols-1 md:grid-cols-2 ${program.steps.length > 4 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-6`}>
                                            {program.steps.map((step, idx) => (
                                                <motion.div
                                                    key={idx}
                                                    initial={{ opacity: 0, y: 20 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: idx * 0.1 }}
                                                    className="relative bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/10"
                                                >
                                                    <div className="w-10 h-10 bg-brand-accent text-brand-text rounded-xl flex items-center justify-center font-bold text-lg mb-4">
                                                        {idx + 1}
                                                    </div>
                                                    <h4 className="font-semibold text-white mb-2">{step.title}</h4>
                                                    <p className="text-white/70 text-sm">{step.description}</p>

                                                    {/* Connection Line */}
                                                    {idx < program.steps.length - 1 && (
                                                        <div className="hidden lg:block absolute top-1/2 -right-3 w-6 h-0.5 bg-white/20" />
                                                    )}
                                                </motion.div>
                                            ))}
                                        </div>
                                    ) : 'sections' in program && program.sections ? (
                                        <div className={`grid grid-cols-1 md:grid-cols-2 ${
                                            program.sections.length <= 2 ? 'lg:grid-cols-2 max-w-3xl mx-auto' :
                                            program.sections.length === 3 ? 'lg:grid-cols-3 max-w-5xl mx-auto' :
                                            'lg:grid-cols-4'
                                        } gap-6`}>
                                            {program.sections.map((section, idx) => (
                                                <motion.div
                                                    key={idx}
                                                    initial={{ opacity: 0, y: 20 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: idx * 0.1 }}
                                                    className="relative bg-white/10 backdrop-blur-sm rounded-2xl p-6 border border-white/10"
                                                >
                                                    <h4 className="font-semibold text-white mb-4 flex items-center gap-2">
                                                        <div className="w-8 h-8 bg-brand-accent text-brand-text rounded-lg flex items-center justify-center font-bold text-sm">
                                                            {idx + 1}
                                                        </div>
                                                        {section.title}
                                                    </h4>
                                                    <ul className="space-y-2">
                                                        {section.items.map((item, i) => (
                                                            <li key={i} className="text-white/70 text-sm flex items-start gap-2">
                                                                <Check size={14} className="text-brand-accent flex-shrink-0 mt-0.5" />
                                                                {item}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </motion.div>
                                            ))}
                                        </div>
                                    ) : null}

                                    {/* CTA */}
                                    <div className="text-center mt-10">
                                        <Link
                                            to={`/programs/${program.slug}`}
                                            className="inline-flex items-center gap-2 bg-brand-accent text-brand-text px-6 py-3 rounded-full font-semibold hover:bg-brand-secondary transition-all shadow-lg"
                                        >
                                            Learn More About {program.shortName}
                                            <ArrowRight size={18} />
                                        </Link>
                                    </div>
                                </motion.div>
                            )
                        ))}
                            </AnimatePresence>
                        </>
                    )}
                </div>
            </section>

            {/* Upcoming Events */}
            <UpcomingEvents />

            {/* Not Sure Which Program CTA */}
            <section className="py-16 px-4 bg-gradient-to-r from-brand-primary to-brand-accent">
                <div className="max-w-4xl mx-auto text-center">
                    <h2 className="text-3xl font-serif font-bold text-white mb-4">
                        Not Sure Which Program Is Right For You?
                    </h2>
                    <p className="text-white/80 mb-8">
                        Our wellness experts can help you find the perfect program for your health journey.
                    </p>
                    <motion.div
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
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

export default HowItWorksPage;
