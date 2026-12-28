import React, { useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from 'framer-motion';
import {
    ArrowRight, ArrowUpRight, Plus, Minus, Award,
    ClipboardCheck, Activity, LineChart,
    Microscope, Smartphone, LayoutDashboard, Megaphone, GraduationCap, Package, Bot, LifeBuoy,
    Stethoscope, HeartHandshake, Leaf, TrendingUp,
} from 'lucide-react';
import PageHero from '../components/PageHero';
import MotionInView from '../components/MotionInView';
import { AnimatedSection, AnimatedText, cardReveal, staggerContainer, premiumEase } from '../components/AnimatedText';
import SEOHead from '@/components/seo/SEOHead';
import BreadcrumbSchema from '@/components/seo/BreadcrumbSchema';
import FAQSchema from '@/components/seo/FAQSchema';
import CalendlyInline from '../components/carepartner/CalendlyInline';
import CarePartnerLeadForm from '../components/carepartner/CarePartnerLeadForm';

const CALENDLY_URL = 'https://calendly.com/ritika-atlifeline/30min';

const HERO_IMAGE = '/photos/community.webp';
const STORY_IMAGE = '/photos/hug.webp';

// Local counter (FeaturesGrid's is not exported). Supports a suffix only.
const Counter = ({ to, suffix = '', duration = 2 }: { to: number; suffix?: string; duration?: number }) => {
    const count = useMotionValue(0);
    const rounded = useTransform(count, (latest) => Math.round(latest) + suffix);
    React.useEffect(() => {
        const controls = animate(count, to, { duration, ease: 'easeOut' });
        return controls.stop;
    }, [to, duration]);
    return <motion.span>{rounded}</motion.span>;
};

interface Program {
    code: string;
    name: string;
    duration: string;
    description: string;
    href?: string;
}

const PROGRAMS: Program[] = [
    { code: 'KYH', name: 'Know Your Health', duration: 'Assessment', description: 'A full assessment that maps where your client truly stands.', href: '/programs/kyh' },
    { code: 'DYH', name: 'Detox Your Health', duration: '7 days', description: 'A focused reset that clears the way for deeper change.', href: '/programs/dyh' },
    { code: 'TYH', name: 'Transform Your Health', duration: '14 days', description: 'Guided change that targets the root, not the symptom.', href: '/programs/tyh' },
    { code: 'SYH', name: 'Sustain Your Health', duration: '3 months', description: 'Locking in results and building the daily rituals that make them last.', href: '/programs/syh' },
    { code: 'EYH', name: 'Explore Your Health', duration: 'Ongoing', description: 'Continued, deeper exploration for clients who want to keep going further.' },
];

const HOW_IT_WORKS = [
    { icon: <ClipboardCheck className="w-7 h-7" />, step: 'Assess', text: 'Your client begins with Know Your Health, an initial assessment that reveals what is happening beneath the surface — before symptoms tell the whole story.' },
    { icon: <Activity className="w-7 h-7" />, step: 'Transform', text: 'They move through their program from home — Detox, Transform, Sustain — guided the whole way by you, the same practitioner who ran their assessment.' },
    { icon: <LineChart className="w-7 h-7" />, step: 'Re-assess', text: 'At the end, they retake the assessment and see, in real terms, exactly how their health has shifted.' },
];

const INCLUDED = [
    { icon: <Microscope className="w-7 h-7" />, title: 'Assessment equipment', text: 'The full assessment kit, including the microscope for live blood analysis, so you can run the tests that anchor every program.' },
    { icon: <Smartphone className="w-7 h-7" />, title: 'The programs & client app', text: 'Our tested program library, delivered through a client app that carries program flows, daily rituals, and progress tracking.' },
    { icon: <LayoutDashboard className="w-7 h-7" />, title: 'Dashboard, CRM & admin panel', text: 'Everything to run the business side — clients, scheduling, leads, and program delivery in one place.' },
    { icon: <Megaphone className="w-7 h-7" />, title: 'Marketing support', text: 'Campaign assets and demand generation to help you reach the people you can serve in your region.' },
    { icon: <GraduationCap className="w-7 h-7" />, title: 'Training & certification', text: 'Structured training and certification in our approach and assessments, plus ongoing enablement and SOPs.' },
    { icon: <Package className="w-7 h-7" />, title: 'Products & supplements', text: 'The supplements and ingredients each client needs to complete their program from home, delivered through our supply chain.' },
    { icon: <Bot className="w-7 h-7" />, title: 'AI wellness assistant', text: 'An AI assistant that handles most routine client questions, freeing you to focus on assessments and real human care.' },
    { icon: <LifeBuoy className="w-7 h-7" />, title: 'Ongoing support', text: 'Continuous support from our team across delivery, assessments, and client questions — you are never on your own.' },
];

const AUDIENCE = [
    { icon: <Stethoscope className="w-7 h-7" />, title: 'Practitioners & clinicians', text: 'Looking to add structured, root-cause programs to their care.' },
    { icon: <HeartHandshake className="w-7 h-7" />, title: 'Health & wellness coaches', text: 'Who want proven programs and the tools to deliver them.' },
    { icon: <Leaf className="w-7 h-7" />, title: 'Functional & integrative providers', text: 'Ready to extend their reach beyond the clinic walls.' },
    { icon: <TrendingUp className="w-7 h-7" />, title: 'Practice builders', text: 'Anyone building a practice who wants a genuine new revenue stream without building it from scratch.' },
];

const STATS = [
    { value: 20, suffix: '+', prefix: '', label: 'years of refined programs' },
    { value: 100, suffix: '%', prefix: '~', label: 'client satisfaction' },
    { value: 5, suffix: '', prefix: '', label: 'programs, fully delivered for you' },
];

const FAQS = [
    { question: 'What exactly do I receive?', answer: 'The full practice: assessment equipment, the five programs and the client app, a dashboard with CRM and admin panel, marketing support, complete training and certification, the supplements your clients need, an AI assistant for routine questions, and ongoing support from our team.' },
    { question: 'Do I need my own clients to start?', answer: 'You bring your practice and your relationships, and we provide marketing support to help you reach more of the people you can serve. The programs are designed to slot into the work you already do.' },
    { question: 'Where can I deliver the programs?', answer: 'Because the programs are digital and hybrid, your clients can do them from home, anywhere. You run the in-person assessments locally and guide everything else remotely.' },
    { question: 'What training and support do I get?', answer: 'Structured training and certification in our approach and assessments, ongoing enablement and SOPs, an AI assistant that handles most routine client questions, and continuous support across delivery and assessments.' },
    { question: 'What does it cost to become a Care Partner?', answer: 'It is built as a low-investment, high-return model. We will walk you through the specifics on a short discovery call, once we understand your practice and where you want to take it.' },
];

const scrollToScheduling = () => {
    document.getElementById('lets-talk')?.scrollIntoView({ behavior: 'smooth' });
};

const ProgramCard: React.FC<{ program: Program }> = ({ program }) => {
    const inner = (
        <>
            <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold tracking-widest text-brand-primary">{program.code}</span>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-brand-secondaryLight dark:bg-dark-secondaryLight text-brand-secondary">
                    {program.duration}
                </span>
            </div>
            <h3 className="text-lg font-serif font-bold text-brand-text dark:text-dark-text mb-2">{program.name}</h3>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight leading-relaxed">{program.description}</p>
            {program.href && (
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-primary group-hover:gap-2 transition-all">
                    Learn more <ArrowUpRight size={15} />
                </span>
            )}
        </>
    );

    const base = 'group flex flex-col h-full p-6 rounded-2xl border border-brand-text/5 dark:border-dark-border bg-white dark:bg-dark-bgSecondary transition-all';

    if (program.href) {
        return (
            <motion.a
                href={program.href}
                target="_blank"
                rel="noopener noreferrer"
                variants={cardReveal}
                whileHover={{ y: -5 }}
                className={`${base} shadow-sm hover:shadow-lg cursor-pointer`}
            >
                {inner}
            </motion.a>
        );
    }
    return (
        <motion.div variants={cardReveal} className={`${base} shadow-sm`}>
            {inner}
        </motion.div>
    );
};

const IconCard: React.FC<{ icon: React.ReactNode; title: string; text: string }> = ({ icon, title, text }) => (
    <motion.div
        variants={cardReveal}
        className="flex flex-col h-full p-6 rounded-2xl bg-white dark:bg-dark-bgSecondary border border-brand-text/5 dark:border-dark-border shadow-sm"
    >
        <div className="w-14 h-14 flex-shrink-0 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-2xl flex items-center justify-center text-brand-primary mb-4">
            {icon}
        </div>
        <h3 className="text-base font-bold text-brand-text dark:text-dark-text mb-2">{title}</h3>
        <p className="text-sm text-brand-textLight dark:text-dark-textLight leading-relaxed">{text}</p>
    </motion.div>
);

const CarePartnersPage: React.FC = () => {
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    return (
        <div className="partner-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/care-partners" />
            <BreadcrumbSchema items={[{ label: 'Care Partners' }]} />
            <FAQSchema faqs={FAQS} />

            {/* 1. Hero */}
            <PageHero
                title="Become a Care Partner"
                subtitle="Care Partner Program"
                description="Join Lifeline Wellness Institute as a Care Partner. We hand you the programs, the technology, the training, and the products to run a complete root-cause wellness practice — you bring the care, and start changing lives from day one."
                backgroundImage={HERO_IMAGE}
                breadcrumbs={[{ label: 'Care Partners', href: '/care-partners' }]}
                height="medium"
            />

            {/* Hero CTA strip (scrolls to scheduling — bypasses PageHero's <Link> cta) */}
            <section className="bg-white dark:bg-dark-bgSecondary border-b border-brand-text/5 dark:border-dark-border">
                <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-brand-textLight dark:text-dark-textLight text-center sm:text-left">
                        A low-investment, high-return partnership, built on programs refined over two decades.
                    </p>
                    <motion.button
                        onClick={scrollToScheduling}
                        whileHover={{ scale: 1.04 }}
                        whileTap={{ scale: 0.97 }}
                        className="flex-shrink-0 inline-flex items-center gap-2 bg-brand-primary text-white px-7 py-3.5 rounded-full font-semibold shadow-lg hover:bg-brand-primaryDark transition-all"
                    >
                        Book a Demo
                        <ArrowRight size={18} />
                    </motion.button>
                </div>
            </section>

            {/* 2. Our Story */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                    <MotionInView
                        initial={{ opacity: 0, x: -50 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, ease: premiumEase }}
                    >
                        <p className="text-sm font-semibold tracking-[0.2em] text-brand-primary uppercase mb-3">Our Story</p>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                            <AnimatedText text="Two decades of getting to the root" highlightWords={['root']} />
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight mb-5 leading-relaxed">
                            For over twenty years, Lifeline Wellness Institute ran as a residential center — people came and stayed
                            with us to work through preventive and functional health programs built to get to the root of what was
                            actually going on with them. People arrived with chronic conditions and left genuinely better. Across those
                            twenty-plus years, client satisfaction has stayed close to 100%.
                        </p>
                        <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">
                            There was always one limit: you had to step away from your life and physically come to us. So we rebuilt our
                            residential programs as digital and hybrid programs — the same depth, now delivered from home, anywhere in
                            the world. To bring them to the people who can't travel to us, we need trained practitioners on the ground.
                            That is where Care Partners come in.
                        </p>
                    </MotionInView>

                    <MotionInView
                        initial={{ opacity: 0, x: 50 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, ease: premiumEase }}
                        className="relative"
                    >
                        <img src={STORY_IMAGE} alt="Lifeline Wellness Institute" className="w-full rounded-3xl shadow-2xl" />
                        <div className="absolute -bottom-6 -left-6 bg-white dark:bg-dark-bgSecondary p-4 rounded-2xl shadow-xl">
                            <div className="flex items-center gap-3">
                                <Award className="w-10 h-10 text-brand-secondary" />
                                <div>
                                    <p className="font-bold text-brand-text dark:text-dark-text">20+ Years</p>
                                    <p className="text-xs text-brand-textLight dark:text-dark-textLight">Refined Programs</p>
                                </div>
                            </div>
                        </div>
                    </MotionInView>
                </div>
            </section>

            {/* 3. What a Care Partner Does */}
            <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-4xl mx-auto text-center">
                    <AnimatedSection>
                        <p className="text-sm font-semibold tracking-[0.2em] text-brand-primary uppercase mb-3">What a Care Partner Does</p>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                            A trained practitioner, delivering proven programs
                        </h2>
                        <p className="text-lg text-brand-textLight dark:text-dark-textLight leading-relaxed mb-8">
                            A Care Partner is a trained practitioner who delivers Lifeline's programs within their own practice. You run
                            the assessments, guide your clients through their programs, and walk beside them as their health shifts.
                        </p>
                    </AnimatedSection>
                    <MotionInView
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, ease: premiumEase }}
                        className="inline-flex items-start gap-4 text-left p-6 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-2xl max-w-2xl"
                    >
                        <HeartHandshake className="w-8 h-8 text-brand-primary flex-shrink-0" />
                        <p className="text-brand-text dark:text-dark-text font-medium">
                            This isn't a license or a lead-referral arrangement — it is a partnership to co-deliver proven programs, with
                            the whole practice handed to you.
                        </p>
                    </MotionInView>
                </div>
            </section>

            {/* 4. How It Works */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <p className="text-sm font-semibold tracking-[0.2em] text-brand-primary uppercase mb-3">How It Works</p>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            The same simple loop with every client
                        </h2>
                        <p className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Test, do the program with real support, re-test — that loop is the heart of it.
                        </p>
                    </AnimatedSection>

                    <MotionInView
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, margin: '-80px' }}
                        variants={staggerContainer(0.15)}
                        className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-4 items-stretch"
                    >
                        {HOW_IT_WORKS.map((s, idx) => (
                            <React.Fragment key={s.step}>
                                <motion.div
                                    variants={cardReveal}
                                    className="flex flex-col p-8 rounded-3xl bg-white dark:bg-dark-bgSecondary border border-brand-text/5 dark:border-dark-border shadow-sm text-center md:text-left"
                                >
                                    <div className="w-16 h-16 mx-auto md:mx-0 bg-brand-primary rounded-2xl flex items-center justify-center text-white mb-5">
                                        {s.icon}
                                    </div>
                                    <div className="flex items-center gap-2 justify-center md:justify-start mb-3">
                                        <span className="text-xs font-bold text-brand-primary">STEP {idx + 1}</span>
                                        <h3 className="text-xl font-serif font-bold text-brand-text dark:text-dark-text">{s.step}</h3>
                                    </div>
                                    <p className="text-sm text-brand-textLight dark:text-dark-textLight leading-relaxed">{s.text}</p>
                                </motion.div>
                            </React.Fragment>
                        ))}
                    </MotionInView>
                </div>
            </section>

            {/* 5. The Five Programs */}
            <section className="py-24 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-7xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <p className="text-sm font-semibold tracking-[0.2em] text-brand-primary uppercase mb-3">The Five Programs</p>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            A guided journey, from first assessment to lasting change
                        </h2>
                    </AnimatedSection>

                    <MotionInView
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, margin: '-80px' }}
                        variants={staggerContainer(0.1)}
                        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6"
                    >
                        {PROGRAMS.map((p) => <ProgramCard key={p.code} program={p} />)}
                    </MotionInView>
                </div>
            </section>

            {/* 6. What's Included */}
            <section className="py-24 px-4">
                <div className="max-w-7xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <p className="text-sm font-semibold tracking-[0.2em] text-brand-primary uppercase mb-3">What's Included</p>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            We hand you everything — not a starter kit, all of it
                        </h2>
                        <p className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Nothing is left for you to piece together. You plug in and start helping people.
                        </p>
                    </AnimatedSection>

                    <MotionInView
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, margin: '-80px' }}
                        variants={staggerContainer(0.08)}
                        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
                    >
                        {INCLUDED.map((item) => <IconCard key={item.title} {...item} />)}
                    </MotionInView>
                </div>
            </section>

            {/* 7. Who Becomes a Care Partner */}
            <section className="py-24 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-7xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <p className="text-sm font-semibold tracking-[0.2em] text-brand-primary uppercase mb-3">Who Becomes a Care Partner</p>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            Many backgrounds, one shared desire
                        </h2>
                        <p className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            What they share is the desire to give people real, lasting change — and a practice that supports it.
                        </p>
                    </AnimatedSection>

                    <MotionInView
                        initial="hidden"
                        whileInView="visible"
                        viewport={{ once: true, margin: '-80px' }}
                        variants={staggerContainer(0.1)}
                        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
                    >
                        {AUDIENCE.map((item) => <IconCard key={item.title} {...item} />)}
                    </MotionInView>

                    <AnimatedSection className="text-center mt-10">
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            If you don't already have something like this, it slots straight into your practice — and becomes a
                            meaningful additional revenue stream.
                        </p>
                    </AnimatedSection>
                </div>
            </section>

            {/* 8. The Opportunity */}
            <section className="py-20 px-4 bg-gradient-to-r from-brand-primary to-brand-accent">
                <div className="max-w-5xl mx-auto text-center">
                    <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-3">The Opportunity</h2>
                    <p className="text-white/85 max-w-2xl mx-auto mb-12">
                        A low-investment, high-return way to grow — offering your clients programs backed by two decades of results,
                        with a full team behind you.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
                        {STATS.map((s) => (
                            <MotionInView
                                key={s.label}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, ease: premiumEase }}
                            >
                                <div className="text-5xl md:text-6xl font-serif font-bold text-white mb-2">
                                    {s.prefix}<Counter to={s.value} suffix={s.suffix} />
                                </div>
                                <p className="text-white/85">{s.label}</p>
                            </MotionInView>
                        ))}
                    </div>
                </div>
            </section>

            {/* 9. FAQ */}
            <section className="py-24 px-4">
                <div className="max-w-3xl mx-auto">
                    <AnimatedSection className="text-center mb-12">
                        <p className="text-sm font-semibold tracking-[0.2em] text-brand-primary uppercase mb-3">FAQ</p>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text">
                            Frequently Asked Questions
                        </h2>
                    </AnimatedSection>

                    <div className="space-y-4">
                        {FAQS.map((faq, idx) => {
                            const open = openFaq === idx;
                            return (
                                <div
                                    key={idx}
                                    className={`border-2 rounded-2xl overflow-hidden transition-all ${
                                        open
                                            ? 'border-brand-primary bg-white dark:bg-dark-bgSecondary shadow-lg'
                                            : 'border-transparent bg-white dark:bg-dark-bgSecondary hover:border-brand-primary/20'
                                    }`}
                                >
                                    <button
                                        onClick={() => setOpenFaq(open ? null : idx)}
                                        aria-expanded={open}
                                        className="w-full flex items-center justify-between gap-4 p-5 md:p-6 text-left"
                                    >
                                        <span className={`font-semibold text-base md:text-lg transition-colors ${
                                            open ? 'text-brand-primary' : 'text-brand-text dark:text-dark-text'
                                        }`}>
                                            {faq.question}
                                        </span>
                                        <span className={`p-2 rounded-full flex-shrink-0 transition-colors ${
                                            open ? 'bg-brand-primary text-white' : 'bg-brand-bg dark:bg-dark-bg text-brand-textLight'
                                        }`}>
                                            {open ? <Minus size={16} /> : <Plus size={16} />}
                                        </span>
                                    </button>
                                    <AnimatePresence initial={false}>
                                        {open && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                transition={{ duration: 0.35, ease: premiumEase }}
                                            >
                                                <div className="px-5 md:px-6 pb-6 text-brand-textLight dark:text-dark-textLight leading-relaxed border-t border-brand-bg dark:border-dark-border pt-4">
                                                    {faq.answer}
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* 10. Let's Talk */}
            <section id="lets-talk" className="py-24 px-4 bg-white dark:bg-dark-bgSecondary scroll-mt-20">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-12">
                        <p className="text-sm font-semibold tracking-[0.2em] text-brand-primary uppercase mb-3">Let's Talk</p>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            Bring root-cause wellness to the people you serve
                        </h2>
                        <p className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Book a no-pressure call and we'll walk you through exactly how it works — and where it could take you.
                        </p>
                    </AnimatedSection>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
                        <CalendlyInline url={CALENDLY_URL} />
                        <CarePartnerLeadForm />
                    </div>
                </div>
            </section>
        </div>
    );
};

export default CarePartnersPage;
