import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
    Leaf,
    Droplets,
    Battery,
    Moon,
    Salad,
    HeartPulse,
    CheckCircle,
    ArrowRight,
    Mail,
    Loader,
} from 'lucide-react';
import PageHero from '../components/PageHero';
import MotionInView from '../components/MotionInView';
import SEOHead from '../components/seo/SEOHead';
import { firestoreLeadsApi } from '../services/firestoreLeads';
import { DYH_PROGRAM_PATH } from '../constants/dyhPromo';
import { leadAttributionField } from '@/services/attributionSnapshot';

const premiumEase = [0.22, 1, 0.36, 1];

const DAYS = [
    { day: 'Days 1–2', title: 'Ease in', body: 'Cut the obvious irritants — refined sugar, alcohol, fried food. Hydrate, and let your gut settle.' },
    { day: 'Days 3–4', title: 'Lighten the load', body: 'Whole, plant-forward meals and gentle cleansing rituals support your liver and digestion.' },
    { day: 'Days 5–6', title: 'Feel the shift', body: 'Most people notice less bloating, steadier energy, and clearer focus around here.' },
    { day: 'Day 7', title: 'Integrate', body: 'Reintroduce foods mindfully and lock in the one or two habits worth keeping.' },
];

const BENEFITS = [
    { icon: Droplets, label: 'Less bloating' },
    { icon: Battery, label: 'Steadier energy' },
    { icon: Moon, label: 'Better sleep' },
    { icon: HeartPulse, label: 'Lighter digestion' },
    { icon: Salad, label: 'Reset cravings' },
    { icon: Leaf, label: 'Mental clarity' },
];

const FAQS = [
    { q: 'Is a detox safe?', a: 'A gentle, food-based reset like this is safe for most healthy adults. It is not a fast or a cleanse-by-starvation — you eat real meals. If you are pregnant, nursing, or managing a medical condition, check with your doctor first.' },
    { q: 'Will I be hungry?', a: 'No. The approach is about what you add (whole foods, water, rest) as much as what you remove. You eat throughout the day.' },
    { q: 'Do I need to buy anything?', a: 'Not for this guide — it is free to read and use. If you want it done-for-you with a kit, app, and a Care Partner checking in, that is what the Detox Your Health program adds.' },
];

const DetoxGuidePage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [firstName, setFirstName] = useState('');
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = email.trim().toLowerCase();
        if (!trimmed || !trimmed.includes('@')) {
            setStatus('error');
            return;
        }
        setStatus('loading');
        try {
            await firestoreLeadsApi.createOrUpdate({
                ...leadAttributionField(), // G1b-1: where this person first came from (set once)
                firstName: firstName.trim(),
                lastName: '',
                email: trimmed,
                phone: '',
                source: 'program-interest',
                sourceDetail: 'Detox Your Health guide page',
                stage: 'new',
                tags: ['source:detox-guide', 'interested:dyh_from_store', 'program:dyh'],
            }, { markInquiry: true, inquiryProgram: 'dyh' });
            setStatus('success');
        } catch (err) {
            console.error('Detox guide capture failed:', err);
            setStatus('error');
        }
    };

    return (
        <div className="bg-brand-bg dark:bg-dark-bg min-h-screen">
            <SEOHead
                title="The Free 7-Day Detox Guide | Lifeline Wellness Institute"
                description="A simple, no-pressure guide to resetting your gut, liver, and energy in 7 days — what changes, what to eat, and how to make it last."
                type="article"
                pathname="/detox-guide"
            />

            <PageHero
                title="The 7-Day Reset, Explained"
                subtitle="Free Guide"
                description="A simple, science-friendly look at what a gentle 7-day detox actually does for your gut, liver, and energy — no fads, no starvation, no pressure."
            />

            <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
                {/* What changes */}
                <MotionInView
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ margin: '-50px' }}
                    transition={{ duration: 0.6, ease: premiumEase }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 shadow-sm border border-brand-primary/5 dark:border-dark-border"
                >
                    <h2 className="text-xl md:text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                        What actually changes in 7 days
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                        {BENEFITS.map((b) => (
                            <div key={b.label} className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center flex-shrink-0">
                                    <b.icon className="w-5 h-5 text-brand-primary" />
                                </div>
                                <span className="text-sm text-brand-text dark:text-dark-text">{b.label}</span>
                            </div>
                        ))}
                    </div>
                </MotionInView>

                {/* Day by day */}
                <MotionInView
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ margin: '-50px' }}
                    transition={{ duration: 0.6, ease: premiumEase }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 shadow-sm border border-brand-primary/5 dark:border-dark-border"
                >
                    <h2 className="text-xl md:text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                        How the week flows
                    </h2>
                    <div className="space-y-5">
                        {DAYS.map((d) => (
                            <div key={d.day} className="flex gap-4">
                                <div className="flex-shrink-0 w-20 pt-0.5">
                                    <span className="text-sm font-semibold text-brand-primary">{d.day}</span>
                                </div>
                                <div className="flex-1 border-l border-brand-primary/10 dark:border-dark-border pl-4">
                                    <h3 className="font-semibold text-brand-text dark:text-dark-text">{d.title}</h3>
                                    <p className="text-sm text-brand-textLight dark:text-dark-textLight mt-1">{d.body}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </MotionInView>

                {/* Email capture (soft, ungated value above) */}
                <MotionInView
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ margin: '-50px' }}
                    transition={{ duration: 0.6, ease: premiumEase }}
                    className="bg-brand-primaryLight dark:bg-dark-primaryLight rounded-2xl p-8 border border-brand-primary/15"
                >
                    {status === 'success' ? (
                        <div className="text-center py-2">
                            <CheckCircle className="w-10 h-10 text-brand-primary mx-auto mb-3" />
                            <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text">You're in!</h3>
                            <p className="text-sm text-brand-textLight dark:text-dark-textLight mt-1">
                                We'll send the full day-by-day plan and a few simple tips. No spam — unsubscribe anytime.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center gap-3 mb-2">
                                <Mail className="w-5 h-5 text-brand-primary" />
                                <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text">
                                    Want the full day-by-day plan?
                                </h3>
                            </div>
                            <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4">
                                We'll email you the complete 7-day plan plus a few simple tips to make it stick. Free, no pressure.
                            </p>
                            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
                                <input
                                    type="text"
                                    value={firstName}
                                    onChange={(e) => setFirstName(e.target.value)}
                                    placeholder="First name"
                                    className="flex-1 px-4 py-2.5 rounded-lg border border-brand-primary/20 bg-white dark:bg-dark-bgTertiary text-brand-text dark:text-dark-text focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                                />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => { setEmail(e.target.value); if (status === 'error') setStatus('idle'); }}
                                    placeholder="you@email.com"
                                    required
                                    className="flex-[2] px-4 py-2.5 rounded-lg border border-brand-primary/20 bg-white dark:bg-dark-bgTertiary text-brand-text dark:text-dark-text focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                                />
                                <button
                                    type="submit"
                                    disabled={status === 'loading'}
                                    className="inline-flex items-center justify-center gap-2 bg-brand-primary text-white px-6 py-2.5 rounded-lg font-semibold hover:bg-brand-primaryDark transition-colors disabled:opacity-60 whitespace-nowrap"
                                >
                                    {status === 'loading' ? <Loader className="w-4 h-4 animate-spin" /> : 'Email me the plan'}
                                </button>
                            </form>
                            {status === 'error' && (
                                <p className="text-sm text-red-600 dark:text-red-400 mt-2">
                                    Please enter a valid email and try again.
                                </p>
                            )}
                        </>
                    )}
                </MotionInView>

                {/* FAQ */}
                <MotionInView
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ margin: '-50px' }}
                    transition={{ duration: 0.6, ease: premiumEase }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 shadow-sm border border-brand-primary/5 dark:border-dark-border"
                >
                    <h2 className="text-xl md:text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                        Common questions
                    </h2>
                    <div className="space-y-5">
                        {FAQS.map((f) => (
                            <div key={f.q}>
                                <h3 className="font-semibold text-brand-text dark:text-dark-text">{f.q}</h3>
                                <p className="text-sm text-brand-textLight dark:text-dark-textLight mt-1">{f.a}</p>
                            </div>
                        ))}
                    </div>
                </MotionInView>

                {/* Soft program CTA */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    className="bg-gradient-to-r from-brand-primary to-brand-primaryDark rounded-2xl p-8 text-center text-white"
                >
                    <h2 className="text-2xl font-serif font-bold mb-2">Want it done with you, not by yourself?</h2>
                    <p className="text-white/85 mb-6 max-w-xl mx-auto">
                        Detox Your Health is the guided version of this reset — a wellness kit shipped to your door,
                        a step-by-step app, and a real Care Partner checking in across the 7 days.
                    </p>
                    <Link
                        to={`${DYH_PROGRAM_PATH}?utm_source=detox_guide&utm_campaign=dyh_crosssell&utm_content=guide_cta`}
                        className="inline-flex items-center gap-2 bg-white text-brand-primary px-7 py-3 rounded-full font-semibold shadow-lg hover:scale-105 transition-transform"
                    >
                        Explore the program
                        <ArrowRight className="w-5 h-5" />
                    </Link>
                </motion.div>
            </div>
        </div>
    );
};

export default DetoxGuidePage;
