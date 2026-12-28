import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Link } from 'react-router-dom';
import {
    Truck,
    Package,
    RotateCcw,
    Clock,
    MapPin,
    Phone,
    CheckCircle,
    AlertCircle,
    Globe,
    DollarSign,
    Calendar,
    ShieldCheck
} from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection } from '../components/AnimatedText';
import { CONTACT_INFO } from '../constants';
import { useSiteSettings } from '../contexts/SiteContentContext';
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
    { id: 'us-shipping', label: 'US Shipping', icon: Truck },
    { id: 'international', label: 'International Orders', icon: Globe },
    { id: 'satisfaction', label: 'Satisfaction Guarantee', icon: ShieldCheck },
    { id: 'return-policy', label: 'Return Policy', icon: RotateCcw },
    { id: 'return-address', label: 'Return Address', icon: MapPin },
];

const ShippingReturnsPage: React.FC = () => {
    // Use dynamic site settings with fallback to constants
    const { settings } = useSiteSettings();
    const contactPhone = settings?.contact?.phone || CONTACT_INFO.phone;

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
        <div className="shipping-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <PageHero
                title="Shipping & Returns"
                subtitle="Policies"
                description="Everything you need to know about shipping, returns, and our satisfaction guarantee."
                breadcrumbs={[{ label: 'Shipping & Returns', href: '/shipping-returns' }]}
                height="small"
            />

            {/* Quick Info Cards */}
            <section className="py-12 px-4">
                <div className="max-w-4xl mx-auto">
                    <AnimatedSection>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className="bg-brand-primary text-white rounded-2xl p-6 text-center"
                            >
                                <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
                                    <Truck size={24} />
                                </div>
                                <h3 className="font-bold text-lg mb-1">Free Shipping</h3>
                                <p className="text-white/80 text-sm">On orders $50+</p>
                            </motion.div>

                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className="bg-brand-accent text-brand-text rounded-2xl p-6 text-center"
                            >
                                <div className="w-12 h-12 bg-white/30 rounded-full flex items-center justify-center mx-auto mb-3">
                                    <RotateCcw size={24} />
                                </div>
                                <h3 className="font-bold text-lg mb-1">30-Day Returns</h3>
                                <p className="text-brand-text/70 text-sm">Hassle-free returns</p>
                            </motion.div>

                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 }}
                                className="bg-brand-secondary text-brand-text rounded-2xl p-6 text-center"
                            >
                                <div className="w-12 h-12 bg-white/30 rounded-full flex items-center justify-center mx-auto mb-3">
                                    <ShieldCheck size={24} />
                                </div>
                                <h3 className="font-bold text-lg mb-1">100% Satisfaction</h3>
                                <p className="text-brand-text/70 text-sm">Guaranteed</p>
                            </motion.div>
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

                                    {/* Quick Contact */}
                                    <div className="mt-6 pt-6 border-t border-brand-primary/10 dark:border-dark-border">
                                        <p className="text-xs font-bold uppercase tracking-wider text-brand-textLight dark:text-dark-textLight mb-3">
                                            Need Help?
                                        </p>
                                        <a
                                            href={`tel:${contactPhone}`}
                                            className="flex items-center gap-2 text-sm text-brand-primary hover:text-brand-primaryDark transition-colors"
                                        >
                                            <Phone size={14} />
                                            <span>{contactPhone}</span>
                                        </a>
                                    </div>
                                </motion.div>
                            </div>
                        </div>

                        {/* Content Sections */}
                        <div className="lg:col-span-9 space-y-6">
                            <Section id="us-shipping" icon={<Truck className="w-6 h-6 text-brand-primary" />} title="United States Shipping">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                    <div className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-xl p-5 border border-brand-primary/10">
                                        <div className="flex items-center gap-2 mb-2">
                                            <DollarSign className="w-5 h-5 text-brand-primary" />
                                            <h4 className="font-semibold text-brand-text dark:text-dark-text">Free Shipping</h4>
                                        </div>
                                        <p className="text-sm">Orders of <span className="font-bold text-brand-primary">$50.00 or more</span></p>
                                    </div>
                                    <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 border border-brand-primary/10">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Package className="w-5 h-5 text-brand-primary" />
                                            <h4 className="font-semibold text-brand-text dark:text-dark-text">Flat Rate</h4>
                                        </div>
                                        <p className="text-sm"><span className="font-bold text-brand-primary">$10.00</span> for orders under $49.99</p>
                                    </div>
                                </div>

                                <p>
                                    All free shipping orders will go by US Postal Service, Parcel Select, or First Class. Priority Mail has a 2-3 day target for delivery, but does not have a time guarantee.
                                </p>

                                <div className="bg-brand-secondary/10 dark:bg-dark-secondary/10 rounded-xl p-5 border border-brand-secondary/20 mt-4">
                                    <div className="flex items-start gap-3">
                                        <Clock className="w-5 h-5 text-brand-secondary flex-shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="font-semibold text-brand-text dark:text-dark-text mb-2">Need Expedited Shipping?</h4>
                                            <p className="text-sm">
                                                If you need time guaranteed shipments like 2-Day or Overnight, please call us at{' '}
                                                <a href={`tel:${contactPhone}`} className="text-brand-primary font-medium hover:underline">
                                                    {contactPhone}
                                                </a>{' '}
                                                and we will use UPS or FedEx.
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-4">
                                    <div className="flex items-center gap-2 mb-3">
                                        <Calendar className="w-5 h-5 text-brand-primary" />
                                        <h4 className="font-semibold text-brand-text dark:text-dark-text">Processing Times</h4>
                                    </div>
                                    <ul className="space-y-2 text-sm">
                                        <li className="flex items-start gap-2">
                                            <CheckCircle className="w-4 h-4 text-brand-primary flex-shrink-0 mt-0.5" />
                                            <span>Orders received by <strong>11:00 AM CST</strong> ship same day</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <CheckCircle className="w-4 h-4 text-brand-primary flex-shrink-0 mt-0.5" />
                                            <span>Orders after 11:00 AM CST ship the following business day</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <CheckCircle className="w-4 h-4 text-brand-primary flex-shrink-0 mt-0.5" />
                                            <span>We ship Monday through Friday</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <CheckCircle className="w-4 h-4 text-brand-primary flex-shrink-0 mt-0.5" />
                                            <span>Orders after 11:00 AM Friday ship on Monday</span>
                                        </li>
                                    </ul>
                                </div>

                                <div className="flex items-start gap-3 mt-4 text-sm bg-brand-bg dark:bg-dark-bg rounded-xl p-4">
                                    <AlertCircle className="w-5 h-5 text-brand-textLight flex-shrink-0 mt-0.5" />
                                    <p className="text-brand-textLight dark:text-dark-textLight">
                                        Sorry - No refunds for expedited shipment fees that do not arrive on time due to the carrier.
                                    </p>
                                </div>
                            </Section>

                            <Section id="international" icon={<Globe className="w-6 h-6 text-brand-primary" />} title="International Orders" delay={0.05}>
                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-6 border border-brand-primary/10">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 bg-brand-textLight/10 rounded-full flex items-center justify-center">
                                            <Globe className="w-6 h-6 text-brand-textLight" />
                                        </div>
                                        <div>
                                            <h4 className="font-semibold text-brand-text dark:text-dark-text">Currently Unavailable</h4>
                                            <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                                We do not ship outside of the United States at this time.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </Section>

                            <Section id="satisfaction" icon={<ShieldCheck className="w-6 h-6 text-brand-primary" />} title="Satisfaction Guarantee" delay={0.1}>
                                <div className="bg-gradient-to-br from-brand-primaryLight to-brand-accent/20 dark:from-dark-primaryLight/50 dark:to-dark-accent/10 rounded-xl p-6 border border-brand-primary/10">
                                    <div className="flex items-start gap-4">
                                        <div className="w-16 h-16 bg-brand-primary rounded-2xl flex items-center justify-center flex-shrink-0">
                                            <ShieldCheck className="w-8 h-8 text-white" />
                                        </div>
                                        <div>
                                            <h4 className="text-xl font-bold text-brand-text dark:text-dark-text mb-2">
                                                100% Satisfaction Guaranteed
                                            </h4>
                                            <p className="text-brand-textLight dark:text-dark-textLight">
                                                We want you to be 100% satisfied with your order. If for any reason you are not satisfied, just call us at{' '}
                                                <a href={`tel:${contactPhone}`} className="text-brand-primary font-medium hover:underline">
                                                    {contactPhone}
                                                </a>{' '}
                                                and one of our customer service representatives will take care of you.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </Section>

                            <Section id="return-policy" icon={<RotateCcw className="w-6 h-6 text-brand-primary" />} title="Return Policy" delay={0.15}>
                                <p>
                                    You may return any unopened item purchased from Lifeline Wellness Institute for any reason within <strong>thirty (30) days</strong> of purchase. For online orders, the product ship date is the date of purchase.
                                </p>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                                    <div className="bg-brand-primaryLight/50 dark:bg-dark-primaryLight/30 rounded-xl p-5 border border-brand-primary/10">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Package className="w-5 h-5 text-brand-primary" />
                                            <h4 className="font-semibold text-brand-text dark:text-dark-text">Unopened Items</h4>
                                        </div>
                                        <p className="text-sm">Full refund in original form of payment for items in good condition.</p>
                                    </div>
                                    <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 border border-brand-primary/10">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Package className="w-5 h-5 text-brand-accent" />
                                            <h4 className="font-semibold text-brand-text dark:text-dark-text">Opened Items</h4>
                                        </div>
                                        <p className="text-sm">Store credit will be issued for opened items.</p>
                                    </div>
                                </div>

                                <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-5 mt-6">
                                    <h4 className="font-semibold text-brand-text dark:text-dark-text mb-4">How to Return</h4>
                                    <ol className="space-y-3">
                                        <li className="flex items-start gap-3">
                                            <span className="w-6 h-6 bg-brand-primary text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">1</span>
                                            <div>
                                                <p className="font-medium text-brand-text dark:text-dark-text">Call for Authorization</p>
                                                <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                                    Call us at{' '}
                                                    <a href={`tel:${contactPhone}`} className="text-brand-primary hover:underline">
                                                        {contactPhone}
                                                    </a>{' '}
                                                    for a return authorization and label.
                                                </p>
                                            </div>
                                        </li>
                                        <li className="flex items-start gap-3">
                                            <span className="w-6 h-6 bg-brand-primary text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">2</span>
                                            <div>
                                                <p className="font-medium text-brand-text dark:text-dark-text">Include Required Information</p>
                                                <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                                    Please include your Name, Order Number, and Reason for return in your package.
                                                </p>
                                            </div>
                                        </li>
                                        <li className="flex items-start gap-3">
                                            <span className="w-6 h-6 bg-brand-primary text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0">3</span>
                                            <div>
                                                <p className="font-medium text-brand-text dark:text-dark-text">Ship Your Return</p>
                                                <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                                    Mail your package to our return address below.
                                                </p>
                                            </div>
                                        </li>
                                    </ol>
                                </div>

                                <div className="flex items-start gap-3 mt-4 text-sm bg-brand-secondary/10 dark:bg-dark-secondary/10 rounded-xl p-4 border border-brand-secondary/20">
                                    <AlertCircle className="w-5 h-5 text-brand-secondary flex-shrink-0 mt-0.5" />
                                    <p className="text-brand-text dark:text-dark-text">
                                        <strong>Important:</strong> Shipping and handling charges are non-refundable after the order has been shipped.
                                    </p>
                                </div>
                            </Section>

                            <Section id="return-address" icon={<MapPin className="w-6 h-6 text-brand-primary" />} title="Return Shipping Address" delay={0.2}>
                                <div className="bg-gradient-to-br from-brand-primary to-brand-accent rounded-xl p-6 text-white">
                                    <div className="flex items-start gap-4">
                                        <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
                                            <MapPin className="w-6 h-6" />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-lg mb-2">Lifeline Wellness Institute</h4>
                                            <p className="text-white/90">407 N Hebard St</p>
                                            <p className="text-white/90">Knoxville, IL 61448</p>
                                            <p className="text-white/90">United States</p>
                                        </div>
                                    </div>
                                </div>
                            </Section>

                            {/* Contact Section */}
                            <MotionInView
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6, delay: 0.25, ease: premiumEase }}
                                className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-8 shadow-sm border border-brand-primary/5 dark:border-dark-border"
                            >
                                <div className="text-center">
                                    <div className="w-16 h-16 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-2xl flex items-center justify-center mx-auto mb-4">
                                        <Phone className="w-8 h-8 text-brand-primary" />
                                    </div>
                                    <h2 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                                        Questions? We're Here to Help
                                    </h2>
                                    <p className="text-brand-textLight dark:text-dark-textLight mb-6">
                                        Our customer service team is ready to assist you with any shipping or return questions.
                                    </p>
                                    <div className="flex flex-wrap justify-center gap-4">
                                        <a
                                            href={`tel:${contactPhone}`}
                                            className="inline-flex items-center gap-2 bg-brand-primary text-white px-6 py-3 rounded-full font-semibold hover:bg-brand-primaryDark transition-all"
                                        >
                                            <Phone size={18} />
                                            {contactPhone}
                                        </a>
                                        <Link
                                            to="/contact"
                                            className="inline-flex items-center gap-2 border-2 border-brand-primary text-brand-primary px-6 py-3 rounded-full font-semibold hover:bg-brand-primaryLight dark:hover:bg-dark-primaryLight transition-all"
                                        >
                                            Contact Us
                                        </Link>
                                    </div>
                                </div>
                            </MotionInView>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
};

export default ShippingReturnsPage;
