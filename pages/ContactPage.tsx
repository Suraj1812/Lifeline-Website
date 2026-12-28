import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Mail, Phone, MapPin, Clock, Send, User, Building, Newspaper, ArrowRight, Globe, Home, Check, Loader2, HeartHandshake } from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, premiumEase } from '../components/AnimatedText';
import { CONTACT_INFO } from '../constants';
import { useSiteSettings } from '../contexts/SiteContentContext';
import { firestoreLeadsApi } from '../services/firestoreLeads';
import PhoneInput from '../components/ui/PhoneInput';
import { captureUTMParams } from '@/services/journeySession';
import { useFormTracking } from '@/hooks/useFormTracking';
import SEOHead from '@/components/seo/SEOHead';
import BreadcrumbSchema from '@/components/seo/BreadcrumbSchema';
import OrganizationSchema from '@/components/seo/OrganizationSchema';
import { useSearchParams } from 'react-router-dom';
import VolunteerApplicationForm from '../components/VolunteerApplicationForm';
import { leadAttributionField } from '@/services/attributionSnapshot';
import { useHumanCheck } from '@/hooks/useHumanCheck';
import HumanCheckField from '@/components/ui/HumanCheckField';

const ContactPage: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const inquiryType = searchParams.get('type');
    const formType = ['individual', 'partner', 'partnership', 'media', 'volunteer'].includes(inquiryType || '') ? inquiryType! : 'individual';
    const setFormType = (type: string) => {
        setSearchParams(previous => { const next = new URLSearchParams(previous); next.set('type', type); return next; }, { replace: true });
    };
    const [formData, setFormData] = useState({ name: '', email: '', phone: '', message: '', whatsappOptIn: false });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const humanCheck = useHumanCheck();
    const formRef = useRef<HTMLFormElement>(null);

    // Use dynamic site settings with fallback to constants
    const { settings } = useSiteSettings();
    const contactInfo = {
        email: formType === 'volunteer' ? 'HR@atlifeline.org' : settings?.contact?.email || CONTACT_INFO.email,
        phone: settings?.contact?.phone || CONTACT_INFO.phone,
        address: {
            line1: settings?.contact?.address?.line1 || CONTACT_INFO.address.line1,
            line2: settings?.contact?.address?.line2 || CONTACT_INFO.address.line2,
            city: settings?.contact?.address?.city || CONTACT_INFO.address.city,
            state: settings?.contact?.address?.state || CONTACT_INFO.address.state,
            zip: settings?.contact?.address?.zip || CONTACT_INFO.address.zip,
        },
        hours: settings?.contact?.hours || CONTACT_INFO.hours,
    };

    // Form tracking
    const {
        trackFormSubmitSuccess,
        trackFormSubmitError,
        trackLeadGenerated,
        getFieldFocusHandler,
    } = useFormTracking({
        formName: 'Contact Form',
        formId: 'contact-form',
    });

    const formTypes = [
        { id: 'individual', label: 'For Individuals', icon: <User className="w-5 h-5" />, description: 'Program questions' },
        { id: 'partner', label: 'For Care Partners', icon: <User className="w-5 h-5" />, description: 'CP certification' },
        { id: 'partnership', label: 'For Partnerships', icon: <Building className="w-5 h-5" />, description: 'B2B collaboration' },
        { id: 'media', label: 'For Media', icon: <Newspaper className="w-5 h-5" />, description: 'Press inquiries' },
        { id: 'volunteer', label: 'Volunteer', icon: <HeartHandshake className="w-5 h-5" />, description: 'Residential program' },
    ];

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        // Cloudflare Turnstile: the server decides. A block keeps the typed text and shows ways to reach us.
        const check = await humanCheck.verify();
        if (!check.ok) {
            setIsSubmitting(false);
            return;
        }

        try {
            // Parse name into first/last
            const nameParts = formData.name.trim().split(' ');
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || '';

            // Map form types to contact types
            const contactTypeMap: Record<string, 'individual' | 'care-partner' | 'partnership' | 'media' | 'volunteer'> = {
                'individual': 'individual',
                'partner': 'care-partner',
                'partnership': 'partnership',
                'media': 'media',
                'volunteer': 'volunteer',
            };

            // Save lead to CRM
            const utmParams = captureUTMParams();
            await firestoreLeadsApi.createOrUpdate({
                ...leadAttributionField(), // G1b-1: where this person first came from (set once)
                firstName,
                lastName,
                email: formData.email,
                phone: formData.phone || undefined,
                source: 'contact-form',
                sourceDetail: `${formType} inquiry`,
                contactType: contactTypeMap[formType],
                message: formData.message,
                pageUrl: window.location.href,
                ...utmParams,
                stage: 'new',
                stageChangedAt: new Date().toISOString(),
                temperature: formType === 'individual' ? 'warm' : 'hot',
                score: formType === 'partnership' ? 80 : (formType === 'partner' || formType === 'volunteer') ? 70 : 50,
                tags: [`type:${formType}`, 'source:contact-form'],
                followUpCount: 0,
                whatsappOptIn: formData.whatsappOptIn,
            }, { markInquiry: true });

            setIsSubmitted(true);

            // Track successful submission
            trackFormSubmitSuccess();
            trackLeadGenerated({
                leadSource: `contact-form-${formType}`,
            });
        } catch (error) {
            console.error('Error saving lead:', error);
            trackFormSubmitError('Submission failed');
            // Still show success to user even if CRM fails
            setIsSubmitted(true);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/contact" />
            <BreadcrumbSchema items={[{ label: 'Contact Us' }]} />
            <OrganizationSchema />
            <PageHero
                title="We're Here to Help You Take the Next Step"
                subtitle="Get in Touch"
                description="Whether you're exploring a program, interested in becoming a Care Partner, or seeking collaboration, we're here to connect with you."
                backgroundImage="/photos/health-test.webp"
                breadcrumbs={[{ label: 'Contact', href: '/contact' }]}
                height="medium"
            />

            {/* Contact Options */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
                        {/* Form Section */}
                        <div id="contact-application" className="lg:col-span-2 min-w-0 scroll-mt-28">
                            <AnimatedSection className="mb-8">
                                <h2 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                                    Choose Your Inquiry Type
                                </h2>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                                    {formTypes.map((type) => (
                                        <motion.button
                                            key={type.id}
                                            onClick={() => setFormType(type.id)}
                                            aria-pressed={formType === type.id}
                                            whileHover={{ scale: 1.02 }}
                                            whileTap={{ scale: 0.98 }}
                                            className={`flex flex-col items-start justify-start p-4 rounded-xl text-left transition-all ${formType === type.id
                                                ? 'bg-brand-primary text-white shadow-lg'
                                                : 'bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text border border-brand-text/10 dark:border-dark-border'
                                                }`}
                                        >
                                            <div className="mb-2">{type.icon}</div>
                                            <p className="font-semibold text-sm">{type.label}</p>
                                            <p className={`text-xs ${formType === type.id ? 'text-white/90' : 'text-brand-textLight dark:text-dark-textLight'}`}>
                                                {type.description}
                                            </p>
                                        </motion.button>
                                    ))}
                                </div>
                            </AnimatedSection>

                            {/* Form */}
                            <div hidden={formType !== 'volunteer'}>
                                <VolunteerApplicationForm />
                            </div>
                            {formType !== 'volunteer' && (isSubmitted ? (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg text-center"
                                >
                                    <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                                        <Check className="w-8 h-8 text-green-600 dark:text-green-400" />
                                    </div>
                                    <h3 className="text-2xl font-bold text-brand-text dark:text-dark-text mb-2">
                                        Thank You!
                                    </h3>
                                    <p className="text-brand-textLight dark:text-dark-textLight mb-4">
                                        We've received your message and will get back to you within 24 hours.
                                    </p>
                                    <button
                                        onClick={() => {
                                            setIsSubmitted(false);
                                            setFormData({ name: '', email: '', phone: '', message: '', whatsappOptIn: false });
                                        }}
                                        className="text-brand-primary hover:underline"
                                    >
                                        Send another message
                                    </button>
                                </motion.div>
                            ) : (
                                <motion.form
                                    initial={{ opacity: 0, y: 30 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.6 }}
                                    ref={formRef}
                                    onSubmit={handleSubmit}
                                    onFocusCapture={humanCheck.start}
                                    className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg"
                                >
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                        <div>
                                            <label className="block text-sm font-semibold text-brand-text dark:text-dark-text mb-2">
                                                Full Name *
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={formData.name}
                                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                                onFocus={getFieldFocusHandler()}
                                                className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                                placeholder="Your name"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-semibold text-brand-text dark:text-dark-text mb-2">
                                                Email *
                                            </label>
                                            <input
                                                type="email"
                                                required
                                                value={formData.email}
                                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                                className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                                placeholder="your@email.com"
                                            />
                                        </div>
                                    </div>
                                    <div className="mb-6">
                                        <PhoneInput
                                            value={formData.phone}
                                            onChange={(phone) => setFormData({ ...formData, phone })}
                                            label="Phone Number"
                                        />
                                    </div>
                                    <div className="mb-6">
                                        <label className="block text-sm font-semibold text-brand-text dark:text-dark-text mb-2">
                                            Message *
                                        </label>
                                        <textarea
                                            required
                                            rows={5}
                                            value={formData.message}
                                            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                            className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-brand-primary resize-none"
                                            placeholder="How can we help you?"
                                        />
                                    </div>
                                    <div className="mb-6">
                                        <label className="flex items-center gap-3 text-sm text-brand-text dark:text-dark-text cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={formData.whatsappOptIn}
                                                onChange={(e) => setFormData({ ...formData, whatsappOptIn: e.target.checked })}
                                                className="w-4 h-4 rounded border-brand-text/20 text-brand-primary focus:ring-brand-primary/20"
                                            />
                                            <span>I'd like to receive updates via WhatsApp</span>
                                        </label>
                                    </div>
                                    <motion.button
                                        type="submit"
                                        disabled={isSubmitting}
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                        className="w-full bg-brand-primary text-white py-4 rounded-xl font-semibold flex items-center justify-center gap-2 hover:bg-brand-primaryDark transition-all shadow-lg disabled:opacity-70"
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <Loader2 className="w-5 h-5 animate-spin" />
                                                {humanCheck.isInteractive ? 'Waiting for the check below…' : 'Sending...'}
                                            </>
                                        ) : (
                                            <>
                                                Send Message
                                                <Send className="w-5 h-5" />
                                            </>
                                        )}
                                    </motion.button>
                                    <HumanCheckField check={humanCheck} variant="message" onRetry={() => formRef.current?.requestSubmit()} draftText={formData.message} />
                                </motion.form>
                            ))}
                        </div>

                        {/* Contact Info */}
                        <div className="space-y-6">
                            <MotionInView
                                initial={{ opacity: 0, x: 30 }}
                                whileInView={{ opacity: 1, x: 0 }}
                                className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-6 shadow-lg"
                            >
                                <h3 className="font-bold text-brand-text dark:text-dark-text mb-6">{formType === 'volunteer' ? 'Volunteer Support' : 'Direct Support'}</h3>
                                <div className="space-y-4">
                                    <a
                                        href={`mailto:${contactInfo.email}`}
                                        className="flex items-start gap-4 p-4 bg-brand-bg dark:bg-dark-bg rounded-xl hover:bg-brand-primaryLight dark:hover:bg-dark-primaryLight transition-colors"
                                    >
                                        <Mail className="w-5 h-5 text-brand-primary flex-shrink-0 mt-0.5" />
                                        <div>
                                            <p className="font-semibold text-brand-text dark:text-dark-text text-sm">Email</p>
                                            <p className="text-brand-textLight dark:text-dark-textLight text-sm [overflow-wrap:anywhere]">{contactInfo.email.split('@')[0]}<wbr />@{contactInfo.email.split('@')[1]}</p>
                                        </div>
                                    </a>
                                    <a
                                        href={`tel:${contactInfo.phone}`}
                                        className="flex items-start gap-4 p-4 bg-brand-bg dark:bg-dark-bg rounded-xl hover:bg-brand-primaryLight dark:hover:bg-dark-primaryLight transition-colors"
                                    >
                                        <Phone className="w-5 h-5 text-brand-primary flex-shrink-0 mt-0.5" />
                                        <div>
                                            <p className="font-semibold text-brand-text dark:text-dark-text text-sm">Phone</p>
                                            <p className="text-brand-textLight dark:text-dark-textLight text-sm">{contactInfo.phone}</p>
                                        </div>
                                    </a>
                                    <div className="flex items-start gap-4 p-4 bg-brand-bg dark:bg-dark-bg rounded-xl">
                                        <MapPin className="w-5 h-5 text-brand-primary flex-shrink-0 mt-0.5" />
                                        <div>
                                            <p className="font-semibold text-brand-text dark:text-dark-text text-sm">Address</p>
                                            <p className="text-brand-textLight dark:text-dark-textLight text-sm">
                                                {contactInfo.address.line1}<br />
                                                {contactInfo.address.line2}<br />
                                                {contactInfo.address.city}, {contactInfo.address.state} {contactInfo.address.zip}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-4 p-4 bg-brand-bg dark:bg-dark-bg rounded-xl">
                                        <Clock className="w-5 h-5 text-brand-primary flex-shrink-0 mt-0.5" />
                                        <div>
                                            <p className="font-semibold text-brand-text dark:text-dark-text text-sm">Hours</p>
                                            <p className="text-brand-textLight dark:text-dark-textLight text-sm">{contactInfo.hours}</p>
                                        </div>
                                    </div>
                                </div>
                            </MotionInView>
                        </div>
                    </div>
                </div>
            </section>

            {/* Location & Virtual Options Section */}
            <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-12">
                        <h2 className="text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            Location & Virtual Options
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Global Reach, Local Presence. We serve clients worldwide through our at home programs and
                            offer residential experiences at our Illinois campus.
                        </p>
                    </AnimatedSection>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Global Reach Card */}
                        <MotionInView
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            className="bg-brand-bg dark:bg-dark-bg rounded-3xl p-8 border border-brand-text/5 dark:border-dark-border"
                        >
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-12 h-12 rounded-2xl bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center">
                                    <Globe className="w-6 h-6 text-brand-primary" />
                                </div>
                                <h3 className="text-xl font-bold text-brand-text dark:text-dark-text">Global Reach</h3>
                            </div>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6 leading-relaxed">
                                Programs are available digitally worldwide through the Lifeline App. Get personalized
                                coaching, AI support, and community access from anywhere.
                            </p>
                            <ul className="space-y-3">
                                <li className="flex items-center gap-3 text-brand-text dark:text-dark-text">
                                    <div className="w-2 h-2 rounded-full bg-brand-primary" />
                                    At home programs accessible 24/7
                                </li>
                                <li className="flex items-center gap-3 text-brand-text dark:text-dark-text">
                                    <div className="w-2 h-2 rounded-full bg-brand-primary" />
                                    Care Partners available across time zones
                                </li>
                                <li className="flex items-center gap-3 text-brand-text dark:text-dark-text">
                                    <div className="w-2 h-2 rounded-full bg-brand-primary" />
                                    Welly AI coach in your pocket
                                </li>
                            </ul>
                        </MotionInView>

                        {/* Physical Location Card */}
                        <MotionInView
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className="bg-brand-bg dark:bg-dark-bg rounded-3xl p-8 border border-brand-text/5 dark:border-dark-border"
                        >
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-12 h-12 rounded-2xl bg-brand-secondaryLight dark:bg-brand-secondary/20 flex items-center justify-center">
                                    <Home className="w-6 h-6 text-brand-secondary" />
                                </div>
                                <h3 className="text-xl font-bold text-brand-text dark:text-dark-text">Our Campus</h3>
                            </div>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6 leading-relaxed">
                                Residential programs offered seasonally at our flagship location in Knoxville, Illinois.
                            </p>
                            <div className="space-y-4">
                                <div className="p-4 bg-white dark:bg-dark-bgSecondary rounded-xl">
                                    <p className="font-semibold text-brand-text dark:text-dark-text">{contactInfo.address.line1}</p>
                                    <p className="text-brand-textLight dark:text-dark-textLight">{contactInfo.address.line2}</p>
                                    <p className="text-brand-textLight dark:text-dark-textLight">
                                        {contactInfo.address.city}, {contactInfo.address.state} {contactInfo.address.zip}
                                    </p>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <a href={`tel:${contactInfo.phone}`} className="flex items-center gap-2 text-brand-primary hover:underline">
                                        <Phone size={16} /> {contactInfo.phone}
                                    </a>
                                    <a href={`mailto:${contactInfo.email}`} className="flex items-center gap-2 text-brand-primary hover:underline text-sm [overflow-wrap:anywhere]">
                                        <Mail size={16} /> {contactInfo.email}
                                    </a>
                                </div>
                                <p className="text-sm text-brand-textLight dark:text-dark-textLight flex items-center gap-2">
                                    <Clock size={14} /> {contactInfo.hours}
                                </p>
                            </div>
                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* Google Maps Section */}
            <section className="py-20 px-4 bg-brand-bg dark:bg-dark-bg">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-12">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            Find <span className="text-brand-primary">Us</span>
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Visit our wellness center in Knoxville, IL and start your transformation journey.
                        </p>
                    </AnimatedSection>

                    <MotionInView
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        className="rounded-3xl overflow-hidden shadow-2xl"
                    >
                        <iframe
                            src="https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d24121.02409365531!2d-90.281533!3d40.91293900000001!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x87e1c08c978d8879%3A0x68489ee4f27e88f4!2sLifeline%20Wellness%20Institute%20places%20to%20visit!5e0!3m2!1sen!2sus!4v1768401290561!5m2!1sen!2sus"
                            width="100%"
                            height="450"
                            style={{ border: 0 }}
                            allowFullScreen
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            title="Lifeline Wellness Center Location"
                            className="w-full"
                        />
                    </MotionInView>

                    <MotionInView
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="mt-8 text-center"
                    >
                        <a
                            href="https://www.google.com/maps?ll=40.912939,-90.281533&z=14&t=m&hl=en&gl=US&mapclient=embed&cid=7514430684425783540"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-brand-primary hover:text-brand-primaryDark dark:text-brand-accent dark:hover:text-brand-accentDark font-semibold transition-colors"
                        >
                            <MapPin className="w-5 h-5" />
                            View larger map
                        </a>
                    </MotionInView>
                </div>
            </section>
        </div>
    );
};

export default ContactPage;
