import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Link } from 'react-router-dom';
import {
    Shield,
    Mail,
    MapPin,
    Eye,
    Database,
    Share2,
    Clock,
    Users,
    RefreshCw,
    Cookie,
    FileText,
    Server,
    BarChart3,
    ShoppingCart,
    CalendarCheck
} from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection } from '../components/AnimatedText';
import { CONTACT_INFO } from '../constants';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import { promoTickerHeight } from '@/utils/promoTickerOffset';

const premiumEase = [0.22, 1, 0.36, 1];

interface SectionProps {
    id: string;
    icon: React.ReactNode;
    title: string;
    children: React.ReactNode;
    delay?: number;
}

const Section: React.FC<SectionProps> = ({ id, icon, title, children, delay = 0 }) => (
    <MotionInView
        id={id}
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ margin: "-50px" }}
        transition={{ duration: 0.6, delay, ease: premiumEase }}
        className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 shadow-sm border border-brand-primary/5 dark:border-dark-border"
    >
        <div className="flex items-start gap-4 mb-6">
            <div className="w-12 h-12 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-xl flex items-center justify-center flex-shrink-0">
                {icon}
            </div>
            <h2 className="text-xl md:text-2xl font-serif font-bold text-brand-text dark:text-dark-text pt-2">
                {title}
            </h2>
        </div>
        <div className="text-brand-textLight dark:text-dark-textLight leading-relaxed space-y-4 pl-16">
            {children}
        </div>
    </MotionInView>
);

const TABLE_OF_CONTENTS = [
    { id: 'info-collected', label: 'Information We Collect', icon: Database },
    { id: 'cookies', label: 'Cookies & Technologies', icon: Cookie },
    { id: 'how-we-use', label: 'How We Use Your Info', icon: BarChart3 },
    { id: 'email-marketing', label: 'Email Marketing', icon: Mail },
    { id: 'sharing', label: 'Sharing Your Info', icon: Share2 },
    { id: 'do-not-track', label: 'Do Not Track', icon: Eye },
    { id: 'google-calendar', label: 'Google Calendar Data', icon: CalendarCheck },
    { id: 'retention', label: 'Data Retention', icon: Clock },
    { id: 'minors', label: 'Minors', icon: Users },
    { id: 'changes', label: 'Changes', icon: RefreshCw },
];

const PrivacyPolicyPage: React.FC = () => {
    // Use dynamic site settings with fallback to constants
    const { settings } = useSiteSettings();
    const contactEmail = settings?.contact?.email || CONTACT_INFO.email;

    const scrollToSection = (id: string) => {
        const element = document.getElementById(id);
        if (element) {
            const offset = 100 + promoTickerHeight();
            const elementPosition = element.getBoundingClientRect().top;
            const offsetPosition = elementPosition + window.pageYOffset - offset;
            window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
        }
    };

    return (
        <div className="min-h-screen bg-brand-bg dark:bg-dark-bg">
            <PageHero
                title="Privacy Policy"
                subtitle="Legal"
                description="How we collect, use, and protect your personal information."
                breadcrumbs={[{ label: 'Privacy Policy', href: '/privacy-policy' }]}
                height="small"
            />

            {/* Intro Section */}
            <section className="py-12 px-4">
                <div className="max-w-4xl mx-auto">
                    <AnimatedSection>
                        <div className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-2xl p-6 md:p-8 border border-brand-primary/10">
                            <div className="flex items-start gap-4">
                                <Shield className="w-8 h-8 text-brand-primary flex-shrink-0 mt-1" />
                                <div>
                                    <h2 className="text-lg font-semibold text-brand-text dark:text-dark-text mb-2">
                                        Lifeline Wellness Institute Privacy Policy
                                    </h2>
                                    <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">
                                        This Privacy Policy describes how your personal information is collected, used, and shared when you visit or make a purchase from{' '}
                                        <a
                                            href="https://atlifeline.org"
                                            className="text-brand-primary hover:underline"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            https://atlifeline.org
                                        </a>{' '}
                                        (the "Site").
                                    </p>
                                </div>
                            </div>
                        </div>
                    </AnimatedSection>
                </div>
            </section>

            {/* Table of Contents - Mobile */}
            <section className="px-4 pb-8">
                <div className="max-w-6xl mx-auto">
                    <div className="lg:hidden">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-brand-primary/5 dark:border-dark-border mb-8"
                        >
                            <h3 className="text-sm font-bold uppercase tracking-wider text-brand-textLight dark:text-dark-textLight mb-4">
                                Quick Navigation
                            </h3>
                            <div className="grid grid-cols-2 gap-2">
                                {TABLE_OF_CONTENTS.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => scrollToSection(item.id)}
                                        className="text-left text-sm text-brand-primary hover:text-brand-primaryDark dark:text-dark-primary dark:hover:text-dark-primaryLight transition-colors py-1"
                                    >
                                        {item.label}
                                    </button>
                                ))}
                            </div>
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* Main Content */}
            <section className="px-4 pb-24">
                <div className="max-w-6xl mx-auto">
                    <div className="lg:grid lg:grid-cols-12 lg:gap-8">
                        {/* Sticky Sidebar - Desktop */}
                        <div className="hidden lg:block lg:col-span-3">
                            <div className="sticky top-24" style={{ top: 'calc(6rem + var(--promo-ticker-h, 0px))' }}>
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-brand-primary/5 dark:border-dark-border"
                                >
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-brand-textLight dark:text-dark-textLight mb-4">
                                        Contents
                                    </h3>
                                    <nav className="space-y-1">
                                        {TABLE_OF_CONTENTS.map((item) => (
                                            <button
                                                key={item.id}
                                                onClick={() => scrollToSection(item.id)}
                                                className="w-full text-left flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight hover:text-brand-primary dark:hover:text-dark-primary transition-colors py-2 px-3 rounded-lg hover:bg-brand-primaryLight/30 dark:hover:bg-dark-primaryLight/20"
                                            >
                                                <item.icon size={14} className="flex-shrink-0" />
                                                <span className="truncate">{item.label}</span>
                                            </button>
                                        ))}
                                    </nav>
                                </motion.div>
                            </div>
                        </div>

                        {/* Content Sections */}
                        <div className="lg:col-span-9 space-y-6">
                            <Section id="info-collected" icon={<Database className="w-6 h-6 text-brand-primary" />} title="Personal Information We Collect">
                                <p>
                                    When you visit the Site, we automatically collect certain information about your device, including information about your web browser, IP address, time zone, and some of the cookies that are installed on your device. Additionally, as you browse the Site, we collect information about the individual web pages or products that you view, what websites or search terms referred you to the Site, and information about how you interact with the Site. We refer to this automatically-collected information as "Device Information."
                                </p>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Server className="w-5 h-5 text-brand-primary" />
                                        <h3 className="font-semibold text-brand-text dark:text-dark-text">Device Information</h3>
                                    </div>
                                    <p className="text-sm">
                                        Includes your web browser type, IP address, time zone, cookies, pages viewed, referring websites, search terms, and interaction data.
                                    </p>
                                </div>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <div className="flex items-center gap-3 mb-3">
                                        <ShoppingCart className="w-5 h-5 text-brand-primary" />
                                        <h3 className="font-semibold text-brand-text dark:text-dark-text">Order Information</h3>
                                    </div>
                                    <p className="text-sm">
                                        When you make a purchase or attempt to make a purchase through the Site, we collect certain information from you, including your name, billing address, shipping address, payment information (including credit card numbers), email address, and phone number.
                                    </p>
                                </div>

                                <p className="mt-4">
                                    When we talk about "Personal Information" in this Privacy Policy, we are talking both about Device Information and Order Information.
                                </p>
                            </Section>

                            <Section id="cookies" icon={<Cookie className="w-6 h-6 text-brand-primary" />} title="Cookies & Tracking Technologies" delay={0.05}>
                                <p>
                                    We collect Device Information using the following technologies:
                                </p>
                                <div className="space-y-4 mt-4">
                                    <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-4">
                                        <h4 className="font-semibold text-brand-text dark:text-dark-text mb-2">Cookies</h4>
                                        <p className="text-sm">
                                            Data files that are placed on your device or computer and often include an anonymous unique identifier. For more information about cookies, and how to disable cookies, visit{' '}
                                            <a
                                                href="http://www.allaboutcookies.org"
                                                className="text-brand-primary hover:underline"
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                allaboutcookies.org
                                            </a>.
                                        </p>
                                    </div>
                                    <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-4">
                                        <h4 className="font-semibold text-brand-text dark:text-dark-text mb-2">Log Files</h4>
                                        <p className="text-sm">
                                            Track actions occurring on the Site, and collect data including your IP address, browser type, Internet service provider, referring/exit pages, and date/time stamps.
                                        </p>
                                    </div>
                                    <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-4">
                                        <h4 className="font-semibold text-brand-text dark:text-dark-text mb-2">Web Beacons, Tags & Pixels</h4>
                                        <p className="text-sm">
                                            Electronic files used to record information about how you browse the Site.
                                        </p>
                                    </div>
                                </div>
                            </Section>

                            <Section id="how-we-use" icon={<BarChart3 className="w-6 h-6 text-brand-primary" />} title="How Do We Use Your Personal Information?" delay={0.1}>
                                <p>
                                    We use the Order Information that we collect generally to fulfill any orders placed through the Site (including processing your payment information, arranging for shipping, and providing you with invoices and/or order confirmations).
                                </p>
                                <p className="mt-4">
                                    Additionally, we use this Order Information to:
                                </p>
                                <ul className="list-none space-y-3 mt-3">
                                    <li className="flex items-start gap-3">
                                        <div className="w-6 h-6 bg-brand-primary rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                                            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                        <span>Communicate with you</span>
                                    </li>
                                    <li className="flex items-start gap-3">
                                        <div className="w-6 h-6 bg-brand-primary rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                                            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                        <span>Screen our orders for potential risk or fraud</span>
                                    </li>
                                    <li className="flex items-start gap-3">
                                        <div className="w-6 h-6 bg-brand-primary rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                                            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                            </svg>
                                        </div>
                                        <span>When in line with the preferences you have shared with us, provide you with information or advertising relating to our products or services</span>
                                    </li>
                                </ul>
                            </Section>

                            <Section id="email-marketing" icon={<Mail className="w-6 h-6 text-brand-primary" />} title="Email Marketing Communications" delay={0.125}>
                                <p>
                                    This section explains how we use email to communicate with you, how to unsubscribe, and which third parties help us send those emails.
                                </p>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <h3 className="font-semibold text-brand-text dark:text-dark-text mb-2">When you might receive email from us</h3>
                                    <ul className="space-y-2 text-sm list-disc list-inside">
                                        <li><strong>Transactional emails</strong> (order receipts, shipping updates, booking confirmations, password resets, account alerts) — sent because you took an action that requires us to communicate with you. These are not marketing messages and you will continue to receive them even if you opt out of marketing.</li>
                                        <li><strong>Marketing emails</strong> (program announcements, wellness newsletters, event invitations, re-engagement) — sent only to users who have opted in, either by subscribing on our site, submitting a lead form, enrolling in a program, or creating an account with marketing consent.</li>
                                    </ul>
                                </div>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <h3 className="font-semibold text-brand-text dark:text-dark-text mb-2">Legal basis &amp; consent</h3>
                                    <p className="text-sm">
                                        We process marketing email consent on the basis of your explicit opt-in at the point of capture. Transactional emails are sent under our legitimate interest in fulfilling contracted services and complying with applicable regulation. We record the date, time, and source of every consent so we can provide proof if requested.
                                    </p>
                                </div>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <h3 className="font-semibold text-brand-text dark:text-dark-text mb-2">How to unsubscribe</h3>
                                    <ul className="space-y-2 text-sm list-disc list-inside">
                                        <li>Every marketing email includes an unsubscribe link at the bottom and an RFC 8058 one-click unsubscribe header honored by Gmail, Yahoo, Apple Mail, and Outlook.</li>
                                        <li>You can also visit{' '}
                                            <Link to="/unsubscribe" className="text-brand-primary hover:underline">atlifeline.org/unsubscribe</Link>
                                            {' '}at any time to remove your address from marketing.
                                        </li>
                                        <li>Or email{' '}
                                            <a href={`mailto:${contactEmail}`} className="text-brand-primary hover:underline">{contactEmail}</a>
                                            {' '}with the subject line &quot;unsubscribe&quot;.
                                        </li>
                                    </ul>
                                    <p className="text-sm mt-3">
                                        Opt-outs are honored within 48 hours across every marketing stream. Transactional email continues regardless — you cannot opt out of, for example, a password reset or an order receipt while you hold an active account or order.
                                    </p>
                                </div>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <h3 className="font-semibold text-brand-text dark:text-dark-text mb-2">Third-party email processor</h3>
                                    <p className="text-sm">
                                        We rely on Sinch Mailgun (Mailgun.com) as our email service provider. Mailgun processes message metadata (recipient address, subject, delivery status, opens, clicks) on our behalf under a data-processing agreement. We never share the content of marketing emails with any party other than the intended recipient.
                                    </p>
                                </div>
                            </Section>

                            <Section id="sharing" icon={<Share2 className="w-6 h-6 text-brand-primary" />} title="Sharing Your Personal Information" delay={0.15}>
                                <p>
                                    We share your Personal Information with third parties to help us use your Personal Information, as described above.
                                </p>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <div className="flex items-center gap-3 mb-3">
                                        <BarChart3 className="w-5 h-5 text-brand-primary" />
                                        <h3 className="font-semibold text-brand-text dark:text-dark-text">Google Analytics</h3>
                                    </div>
                                    <p className="text-sm mb-3">
                                        We use Google Analytics to help us understand how our customers use the Site.
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        <a
                                            href="https://www.google.com/intl/en/policies/privacy/"
                                            className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            Google Privacy Policy
                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                            </svg>
                                        </a>
                                        <span className="text-brand-textLight dark:text-dark-textLight">|</span>
                                        <a
                                            href="https://tools.google.com/dlpage/gaoptout"
                                            className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            Opt-out of Google Analytics
                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                            </svg>
                                        </a>
                                    </div>
                                </div>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <div className="flex items-center gap-3 mb-3">
                                        <Shield className="w-5 h-5 text-brand-primary" />
                                        <h3 className="font-semibold text-brand-text dark:text-dark-text">Spam protection</h3>
                                    </div>
                                    <p className="text-sm mb-3">
                                        We use Cloudflare Turnstile to keep automated bots off our forms. It checks signals such as your IP address and browser details, may set a strictly necessary security cookie, uses these signals only to detect bots, and never receives what you type.
                                    </p>
                                    <a
                                        href="https://www.cloudflare.com/turnstile-privacy-policy/"
                                        className="inline-flex items-center gap-1 text-sm text-brand-primary hover:underline"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        Cloudflare Turnstile Privacy Addendum
                                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                        </svg>
                                    </a>
                                </div>

                                <p className="mt-4">
                                    We may also share your Personal Information to comply with applicable laws and regulations, to respond to a subpoena, search warrant or other lawful request for information we receive, or to otherwise protect our rights.
                                </p>

                                <div className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-xl p-4 mt-4">
                                    <p className="text-sm">
                                        <span className="font-medium text-brand-text dark:text-dark-text">Opt-out:</span> You can opt out of some of these services by visiting the Digital Advertising Alliance's opt-out portal at{' '}
                                        <a
                                            href="http://optout.aboutads.info/"
                                            className="text-brand-primary hover:underline"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            optout.aboutads.info
                                        </a>.
                                    </p>
                                </div>
                            </Section>

                            <Section id="do-not-track" icon={<Eye className="w-6 h-6 text-brand-primary" />} title="Do Not Track" delay={0.2}>
                                <p>
                                    Please note that we do not alter our Site's data collection and use practices when we see a Do Not Track signal from your browser.
                                </p>
                            </Section>

                            <Section id="google-calendar" icon={<CalendarCheck className="w-6 h-6 text-brand-primary" />} title="Google Calendar Data" delay={0.25}>
                                <p>
                                    Lifeline Care Partners can connect their Google Calendar so that the client sessions and meetings they schedule with Lifeline appear in their own calendar. This is optional and only Care Partners use it.
                                </p>
                                <p>
                                    <strong>What we access.</strong> With your permission, we use the Google Calendar events permission to add, update and remove the events Lifeline creates for your sessions and meetings. We also read the email address of the Google account you connect, so you can see which account is linked. We do not read, copy or store your other calendar events.
                                </p>
                                <p>
                                    <strong>How we use it.</strong> We use this access only to keep your Lifeline sessions and meetings in your calendar. We do not use Google user data for advertising, we do not sell it, and we do not use it to train AI or machine-learning models. People at Lifeline do not read it, except when you ask us for help, for security reasons, or when the law requires it.
                                </p>
                                <p>
                                    <strong>How we store and share it.</strong> We store the access keys Google gives us and the ids of the events we created, on secured Google Cloud servers. We do not share Google user data with anyone else, except our hosting provider (Google Cloud) that runs the service.
                                </p>
                                <p>
                                    <strong>How to disconnect and delete.</strong> You can disconnect at any time from your Care Partner dashboard. You can choose to remove the upcoming Lifeline events from your calendar at the same time. Disconnecting deletes the access keys we hold. You can also remove Lifeline's access at any time at myaccount.google.com/permissions, or ask us to delete your data at {contactEmail}.
                                </p>
                                <p>
                                    <strong>Sign in with Google.</strong> If you sign in to the Lifeline app with your Google account, Google shares your name, email address and profile picture with us. We use them only to create your account and sign you in.
                                </p>
                                <p>
                                    Lifeline's use and transfer of information received from Google APIs to any other app will adhere to the{' '}
                                    <a className="text-brand-primary underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.
                                </p>
                            </Section>

                            <Section id="retention" icon={<Clock className="w-6 h-6 text-brand-primary" />} title="Data Retention" delay={0.25}>
                                <p>
                                    When you place an order through the Site, we will maintain your Order Information for our records unless and until you ask us to delete this information.
                                </p>
                            </Section>

                            <Section id="minors" icon={<Users className="w-6 h-6 text-brand-primary" />} title="Minors" delay={0.3}>
                                <div className="bg-brand-secondary/10 dark:bg-dark-secondary/10 rounded-xl p-4 border border-brand-secondary/20">
                                    <p className="font-medium text-brand-text dark:text-dark-text">
                                        The Site is not intended for individuals under the age of 18.
                                    </p>
                                </div>
                            </Section>

                            <Section id="changes" icon={<RefreshCw className="w-6 h-6 text-brand-primary" />} title="Changes" delay={0.35}>
                                <p>
                                    We may update this privacy policy from time to time in order to reflect, for example, changes to our practices or for other operational, legal or regulatory reasons.
                                </p>
                            </Section>

                            {/* Contact Section */}
                            <MotionInView
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, delay: 0.4, ease: premiumEase }}
                                className="bg-gradient-to-br from-brand-primary to-brand-accent rounded-2xl p-8 text-white"
                            >
                                <h2 className="text-2xl font-serif font-bold mb-4">Contact Us</h2>
                                <p className="text-white/80 mb-6">
                                    For more information about our privacy practices, if you have questions, or if you would like to make a complaint, please contact us:
                                </p>
                                <div className="space-y-4">
                                    <a
                                        href={`mailto:${contactEmail}`}
                                        className="flex items-center gap-3 text-white hover:text-white/80 transition-colors"
                                    >
                                        <div className="w-10 h-10 bg-white/20 rounded-full flex flex-shrink-0 items-center justify-center">
                                            <Mail size={18} />
                                        </div>
                                        <span>{contactEmail.split('@')[0]}<wbr />@{contactEmail.split('@')[1]}</span>
                                    </a>
                                    <div className="flex items-start gap-3 text-white">
                                        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
                                            <MapPin size={18} />
                                        </div>
                                        <div>
                                            <p>407 N Hebard St</p>
                                            <p>Knoxville, IL 61448</p>
                                            <p>United States of America</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-8 pt-6 border-t border-white/20">
                                    <Link
                                        to="/contact"
                                        className="inline-flex items-center gap-2 bg-white text-brand-primary px-6 py-3 rounded-full font-semibold hover:bg-white/90 transition-all"
                                    >
                                        Contact Us
                                    </Link>
                                </div>
                                <p className="mt-6 text-xs text-white/70">
                                    City and state from a ZIP code: postal data &copy; GeoNames (geonames.org), CC BY 4.0.
                                </p>
                            </MotionInView>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default PrivacyPolicyPage;
