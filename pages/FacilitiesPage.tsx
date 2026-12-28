import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { MapPin, Phone, X } from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, premiumEase } from '../components/AnimatedText';
import { CONTACT_INFO } from '../constants';
import { useSiteSettings } from '../contexts/SiteContentContext';
import SEOHead from '@/components/seo/SEOHead';
import BreadcrumbSchema from '@/components/seo/BreadcrumbSchema';
import OrganizationSchema from '@/components/seo/OrganizationSchema';

const FacilitiesPage: React.FC = () => {
    const [selectedImage, setSelectedImage] = useState<string | null>(null);

    // Use dynamic site settings with fallback to constants
    const { settings } = useSiteSettings();
    const contactInfo = {
        phone: settings?.contact?.phone || CONTACT_INFO.phone,
        address: {
            line2: settings?.contact?.address?.line2 || CONTACT_INFO.address.line2,
            city: settings?.contact?.address?.city || CONTACT_INFO.address.city,
        },
    };

    const facilityImages = [
        { src: '/photos/campfire.webp', alt: 'Lifeline Wellness Campus' },
        { src: '/photos/cooking.webp', alt: 'Plant-Based Dining' },
        { src: '/photos/campfire.webp', alt: 'Garden & Outdoor Space' },
        { src: '/photos/fresh-food.webp', alt: 'Organic Farm' },
        { src: '/photos/walk.webp', alt: 'Group Activities' },
        { src: '/photos/stretching.webp', alt: 'Stretching and Movement Studio' },
        { src: '/photos/hug.webp', alt: 'Comfortable Accommodations' },
        { src: '/photos/lecture.webp', alt: 'Learning Center' },
        { src: '/photos/health-test.webp', alt: 'Modern Amenities' },
        { src: '/photos/community.webp', alt: 'Group Instruction' },
    ];

    return (
        <div className="facility-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/facilities" />
            <BreadcrumbSchema items={[{ label: 'Facilities' }]} />
            <OrganizationSchema />
            <PageHero
                title="Check Us Out!"
                subtitle="Our Facilities"
                description="Experience transformation in our modern wellness center designed to accommodate all your health needs."
                backgroundImage="/photos/building.webp"
                breadcrumbs={[{ label: 'Facilities', href: '/facilities' }]}
                height="medium"
            />

            {/* Photo Gallery */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-12">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            Browse Our <span className="text-brand-primary">Facility</span>
                        </h2>
                        <p className="text-lg text-brand-textLight dark:text-dark-textLight max-w-3xl mx-auto mb-6">
                            Lifeline Wellness Center has a modern facility to accommodate all of your wellness needs.
                            Browse the photos and see how we are transforming lives.
                        </p>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-brand-text dark:text-dark-text">
                            <a href={`tel:${contactInfo.phone}`} className="flex items-center gap-2 hover:text-brand-primary transition-colors">
                                <Phone className="w-5 h-5 text-brand-primary" />
                                <span className="font-semibold">{contactInfo.phone}</span>
                            </a>
                            <span className="hidden sm:inline text-brand-textLight dark:text-dark-textLight">|</span>
                            <div className="flex items-center gap-2">
                                <MapPin className="w-5 h-5 text-brand-primary" />
                                <span>{contactInfo.address.line2}, {contactInfo.address.city}</span>
                            </div>
                        </div>
                    </AnimatedSection>

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {facilityImages.map((image, idx) => (
                            <MotionInView
                                key={idx}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05, duration: 0.5, ease: premiumEase }}
                                whileHover={{ scale: 1.03, zIndex: 10 }}
                                onClick={() => setSelectedImage(image.src)}
                                className={`cursor-pointer overflow-hidden rounded-2xl shadow-lg relative group ${idx === 0 || idx === 5 ? 'col-span-2 row-span-2' : ''
                                    }`}
                            >
                                <img
                                    src={image.src}
                                    alt={image.alt}
                                    className="w-full h-full object-cover aspect-square"
                                />
                                {/* Hover overlay showing image caption */}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-4">
                                    <span className="bg-white/90 text-brand-text px-3 py-1 rounded-full text-xs font-medium">
                                        {image.alt}
                                    </span>
                                </div>
                            </MotionInView>
                        ))}
                    </div>
                </div>
            </section>

            {/* Lightbox */}
            <AnimatePresence>
                {selectedImage && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setSelectedImage(null)}
                        className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
                    >
                        <motion.button
                            className="absolute top-4 right-4 text-white p-2 rounded-full bg-white/10 hover:bg-white/20"
                            onClick={() => setSelectedImage(null)}
                        >
                            <X size={24} />
                        </motion.button>
                        <motion.img
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.8, opacity: 0 }}
                            src={selectedImage}
                            alt="Facility"
                            className="max-w-full max-h-[90vh] rounded-2xl shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Services */}
            <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                        <MotionInView
                            initial={{ opacity: 0, x: -50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                        >
                            <h2 className="text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                                What We Offer
                            </h2>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-4 leading-relaxed">
                                We offer Health Evaluations and follow-ups. Our services are affordable, and our knowledgeable
                                staff will make your visit a wonderful experience. Schedule a personalized treatment at our center today.
                            </p>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-8 leading-relaxed">
                                Lifeline Wellness Center has modern facilities to accommodate all of your wellness needs.
                            </p>
                            <ul className="space-y-3 mb-8">
                                {[
                                    'Health Evaluations and Follow-ups',
                                    'Plant-Based Organic Cuisine',
                                    'Private Coaching Sessions',
                                    'Group Instruction & Exercise',
                                    'Detox and Lifestyle Therapies',
                                    'Stretching & Movement Studio',
                                ].map((item, idx) => (
                                    <MotionInView
                                        as="li"
                                        key={idx}
                                        initial={{ opacity: 0, x: -20 }}
                                        whileInView={{ opacity: 1, x: 0 }}
                                        transition={{ delay: idx * 0.1 }}
                                        className="flex items-center gap-3 text-brand-text dark:text-dark-text"
                                    >
                                        <span className="w-2 h-2 bg-brand-primary rounded-full" />
                                        {item}
                                    </MotionInView>
                                ))}
                            </ul>
                        </MotionInView>

                        <MotionInView
                            initial={{ opacity: 0, x: 50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                        >
                            <img
                                src="/photos/dining-hall.webp"
                                alt="Facility Interior"
                                className="w-full rounded-3xl shadow-2xl"
                            />
                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* Location CTA */}
            <section className="py-16 px-4 bg-brand-primary">
                <div className="max-w-4xl mx-auto text-center">
                    <h2 className="text-3xl font-serif font-bold text-white mb-4">
                        Visit Us Today
                    </h2>
                    <p className="text-white/80 mb-6">
                        Schedule a personalized treatment at our center.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8">
                        <div className="flex items-center gap-2 text-white">
                            <Phone className="w-5 h-5" />
                            <span>{contactInfo.phone}</span>
                        </div>
                        <div className="flex items-center gap-2 text-white">
                            <MapPin className="w-5 h-5" />
                            <span>{contactInfo.address.line2}, {contactInfo.address.city}</span>
                        </div>
                    </div>
                    <motion.a
                        href="/contact"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="inline-flex items-center gap-2 bg-white text-brand-primary px-8 py-4 rounded-full font-semibold shadow-lg"
                    >
                        Schedule a Visit
                    </motion.a>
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
                            Located in the heart of Knoxville, IL — visit us and start your wellness journey.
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

export default FacilitiesPage;
