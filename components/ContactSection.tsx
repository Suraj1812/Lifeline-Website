import React, { useState } from 'react';
import { motion } from 'framer-motion';
import MotionInView from './MotionInView';
import { Mail, Phone, MapPin, Clock, User, Briefcase, Building, Newspaper, Send, ArrowRight } from 'lucide-react';
import { CONTACT_INFO } from '../constants';
import { AnimatedText, AnimatedSection, cardReveal, staggerContainer, premiumEase } from './AnimatedText';
import {
    trackContactTabClick,
    trackContactInfoClick,
    trackContactInfoClicked,
    trackContactFormTypeSelected,
    trackContactFormSubmitted,
    trackFormStarted,
    trackFormFieldFocused,
} from '@/services/analytics';
import type { ContactFormType } from '@/types/analytics';

const CONTACT_FORM_ID = 'contact-form';
const CONTACT_FORM_NAME = 'Contact';
const TAB_TO_FORM_TYPE: Record<string, ContactFormType> = {
    individual: 'individual',
    carepartner: 'care_partner',
    partnership: 'partnership',
    media: 'media',
    volunteer: 'volunteer',
};

const ContactSection: React.FC = () => {
    const [activeTab, setActiveTab] = useState('individual');

    const tabs = [
        { id: 'individual', label: 'Individuals', icon: <User size={16} />, desc: 'Questions about wellness programs' },
        { id: 'carepartner', label: 'Care Partners', icon: <Briefcase size={16} />, desc: 'Certification & opportunities' },
        { id: 'partnership', label: 'Partnerships', icon: <Building size={16} />, desc: 'Corporate & clinic collaborations' },
        { id: 'media', label: 'Media', icon: <Newspaper size={16} />, desc: 'Press & speaking inquiries' },
    ];

    return (
        <section id="contact" className="py-24 px-4 bg-white dark:bg-dark-bgSecondary">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <AnimatedSection className="text-center mb-16">
                    <h2 className="text-4xl md:text-5xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                        <AnimatedText text="We're Here to Help" highlightWords={["Help"]} delay={0.1} />
                    </h2>
                    <MotionInView
                        as="p"
                        initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                        whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        transition={{ delay: 0.4, duration: 0.6, ease: premiumEase }}
                        className="text-lg text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto"
                    >
                        Whether you're exploring a program, interested in becoming a Care Partner, or seeking collaboration, we're here to connect with you.
                    </MotionInView>
                </AnimatedSection>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                    {/* Left: Contact Info */}
                    <MotionInView
                        initial={{ opacity: 0, x: -40, filter: "blur(15px)" }}
                        whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                        transition={{ duration: 0.8, ease: premiumEase }}
                        className="lg:col-span-2 space-y-6"
                    >
                        {/* Contact Card */}
                        <motion.div
                            className="bg-gradient-to-br from-brand-text to-brand-text/95 rounded-3xl p-8 text-white"
                            whileHover={{ y: -5 }}
                        >
                            <MotionInView
                                as="h3"
                                className="text-2xl font-bold mb-6"
                                initial={{ opacity: 0, y: 10 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                            >
                                Get in Touch
                            </MotionInView>

                            <MotionInView
                                className="space-y-4"
                                initial="hidden"
                                whileInView="visible"
                                variants={staggerContainer(0.3)}
                            >
                                <motion.a
                                    href={`mailto:${CONTACT_INFO.email}`}
                                    onClick={() => trackContactInfoClick('email')}
                                    className="flex items-start gap-4 group"
                                    variants={cardReveal}
                                    whileHover={{ x: 5 }}
                                >
                                    <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-brand-accent transition-colors">
                                        <Mail size={18} />
                                    </div>
                                    <div>
                                        <p className="text-sm text-white/60">Email</p>
                                        <p className="font-medium break-all">{CONTACT_INFO.email}</p>
                                    </div>
                                </motion.a>

                                <motion.a
                                    href={`tel:${CONTACT_INFO.phone}`}
                                    onClick={() => trackContactInfoClick('phone')}
                                    className="flex items-start gap-4 group"
                                    variants={cardReveal}
                                    whileHover={{ x: 5 }}
                                >
                                    <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-brand-accent transition-colors">
                                        <Phone size={18} />
                                    </div>
                                    <div>
                                        <p className="text-sm text-white/60">Phone</p>
                                        <p className="font-medium">{CONTACT_INFO.phone}</p>
                                    </div>
                                </motion.a>

                                <motion.div
                                    className="flex items-start gap-4"
                                    variants={cardReveal}
                                >
                                    <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center flex-shrink-0">
                                        <MapPin size={18} />
                                    </div>
                                    <div>
                                        <p className="text-sm text-white/60">Address</p>
                                        <p className="font-medium">
                                            {CONTACT_INFO.address.line1}<br />
                                            {CONTACT_INFO.address.line2}<br />
                                            {CONTACT_INFO.address.city}, {CONTACT_INFO.address.state} {CONTACT_INFO.address.zip}
                                        </p>
                                    </div>
                                </motion.div>

                                <motion.div
                                    className="flex items-start gap-4"
                                    variants={cardReveal}
                                >
                                    <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center flex-shrink-0">
                                        <Clock size={18} />
                                    </div>
                                    <div>
                                        <p className="text-sm text-white/60">Support Hours</p>
                                        <p className="font-medium text-sm">{CONTACT_INFO.hours}</p>
                                    </div>
                                </motion.div>
                            </MotionInView>
                        </motion.div>

                        {/* Location Info */}
                        <MotionInView
                            initial={{ opacity: 0, y: 30, filter: "blur(10px)" }}
                            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                            transition={{ delay: 0.4, duration: 0.6, ease: premiumEase }}
                            className="bg-brand-bg dark:bg-dark-bgTertiary rounded-3xl p-6"
                        >
                            <motion.div
                                className="flex items-center gap-3 mb-4"
                                whileHover={{ x: 3 }}
                            >
                                <div className="w-10 h-10 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-xl flex items-center justify-center">
                                    <span className="text-lg">🌍</span>
                                </div>
                                <div>
                                    <h4 className="font-bold text-brand-text dark:text-dark-text">Global Reach, Local Presence</h4>
                                </div>
                            </motion.div>
                            <ul className="space-y-2 text-sm text-brand-textLight dark:text-dark-textLight">
                                <li className="flex items-start gap-2">
                                    <span className="text-brand-primary">•</span>
                                    Programs available digitally worldwide through the Lifeline App
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-brand-primary">•</span>
                                    Residential programs offered seasonally at our flagship location (Knoxville, Illinois)
                                </li>
                            </ul>
                        </MotionInView>
                    </MotionInView>

                    {/* Right: Form */}
                    <MotionInView
                        initial={{ opacity: 0, x: 40, filter: "blur(15px)" }}
                        whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                        transition={{ duration: 0.8, ease: premiumEase }}
                        className="lg:col-span-3"
                    >
                        {/* Tabs */}
                        <MotionInView
                            className="flex flex-wrap gap-2 mb-6"
                            initial="hidden"
                            whileInView="visible"
                            variants={staggerContainer(0.05)}
                        >
                            {tabs.map((tab) => (
                                <motion.button
                                    key={tab.id}
                                    onClick={() => {
                                        trackContactTabClick(tab.id, tab.label);
                                        setActiveTab(tab.id);
                                    }}
                                    variants={cardReveal}
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm transition-all ${activeTab === tab.id
                                        ? 'bg-brand-primary text-white shadow-lg'
                                        : 'bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text hover:bg-brand-primaryLight dark:hover:bg-dark-primaryLight'
                                        }`}
                                >
                                    {tab.icon}
                                    {tab.label}
                                </motion.button>
                            ))}
                        </MotionInView>

                        {/* Form */}
                        <MotionInView
                            className="bg-brand-bg dark:bg-dark-bgTertiary rounded-3xl p-6 md:p-8"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                        >
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6">
                                {tabs.find(t => t.id === activeTab)?.desc}
                            </p>

                            <form className="space-y-4">
                                <MotionInView
                                    className="grid grid-cols-1 md:grid-cols-2 gap-4"
                                    initial="hidden"
                                    whileInView="visible"
                                    variants={staggerContainer(0.05)}
                                >
                                    <motion.div variants={cardReveal}>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">Full Name *</label>
                                        <input
                                            type="text"
                                            className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-white dark:bg-dark-bgSecondary dark:text-dark-text focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all"
                                            placeholder="Your name"
                                        />
                                    </motion.div>
                                    <motion.div variants={cardReveal}>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">Email *</label>
                                        <input
                                            type="email"
                                            className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-white dark:bg-dark-bgSecondary dark:text-dark-text focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all"
                                            placeholder="your@email.com"
                                        />
                                    </motion.div>
                                </MotionInView>

                                <MotionInView
                                    className="grid grid-cols-1 md:grid-cols-2 gap-4"
                                    initial="hidden"
                                    whileInView="visible"
                                    variants={staggerContainer(0.1)}
                                >
                                    <motion.div variants={cardReveal}>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">Phone</label>
                                        <input
                                            type="tel"
                                            className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-white dark:bg-dark-bgSecondary dark:text-dark-text focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all"
                                            placeholder="Your phone number"
                                        />
                                    </motion.div>
                                    <motion.div variants={cardReveal}>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                            {activeTab === 'individual' ? 'Program Interest' : 'Subject'}
                                        </label>
                                        <select
                                            className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-white dark:bg-dark-bgSecondary dark:text-dark-text focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all"
                                        >
                                            {activeTab === 'individual' ? (
                                                <>
                                                    <option>Know Your Health (KYH)</option>
                                                    <option>Transform Your Health (TYH)</option>
                                                    <option>Sustain Your Health (SYH)</option>
                                                    <option>Detox Your Health (DYH)</option>
                                                    <option>App Support</option>
                                                    <option>Other</option>
                                                </>
                                            ) : (
                                                <>
                                                    <option>General Inquiry</option>
                                                    <option>Partnership Opportunity</option>
                                                    <option>Other</option>
                                                </>
                                            )}
                                        </select>
                                    </motion.div>
                                </MotionInView>

                                <MotionInView
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.3 }}
                                >
                                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">Message *</label>
                                    <textarea
                                        rows={4}
                                        className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-white dark:bg-dark-bgSecondary dark:text-dark-text focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all resize-none"
                                        placeholder="How can we help you?"
                                    />
                                </MotionInView>

                                <MotionInView
                                    as="button"
                                    type="submit"
                                    whileHover={{ scale: 1.02, boxShadow: "0 15px 30px -10px rgba(45, 139, 111, 0.4)" }}
                                    whileTap={{ scale: 0.98 }}
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.4 }}
                                    className="w-full bg-brand-primary text-white py-4 rounded-xl font-semibold flex items-center justify-center gap-2 shadow-lg"
                                >
                                    Send Message
                                    <Send size={18} />
                                </MotionInView>
                            </form>
                        </MotionInView>
                    </MotionInView>
                </div>

                {/* CTA Strip */}
                <AnimatedSection className="mt-16" delay={0.2}>
                    <div className="bg-gradient-to-r from-brand-primary to-brand-primaryDark rounded-3xl p-8 md:p-10 text-white text-center">
                        <MotionInView
                            as="h3"
                            className="text-2xl md:text-3xl font-serif font-bold mb-4"
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                        >
                            Not sure where to begin?
                        </MotionInView>
                        <MotionInView
                            as="p"
                            className="text-white/80 mb-6 max-w-lg mx-auto"
                            initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                            transition={{ delay: 0.2, duration: 0.6, ease: premiumEase }}
                        >
                            Fill out the form above and a Care Partner will help guide your first step toward measurable transformation.
                        </MotionInView>
                        <MotionInView
                            as="button"
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                            onClick={() => document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                            className="bg-white text-brand-primary px-8 py-4 rounded-full font-semibold inline-flex items-center gap-2 shadow-xl"
                        >
                            Talk to Us <ArrowRight size={18} />
                        </MotionInView>
                    </div>
                </AnimatedSection>
            </div>
        </section>
    );
};

export default ContactSection;
