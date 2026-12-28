import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import { Star, Play, Quote, ArrowRight, CheckCircle, Loader2 } from 'lucide-react';
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, premiumEase } from '../components/AnimatedText';
import { useTestimonials } from '../contexts/SiteContentContext';
import { Link } from 'react-router-dom';
import SEOHead from '@/components/seo/SEOHead';
import ReviewSchema from '@/components/seo/ReviewSchema';
import VideoSchema from '@/components/seo/VideoSchema';
import VideoPopup, { type PopupVideo } from '@/components/VideoPopup';
import { takeOverPlayClick, videoTilePicture } from '@/utils/youtube';
import StoryVideoTile from '@/components/StoryVideoTile';
import SwipeDots from '@/components/common/SwipeDots';
import { safeRating } from '@/utils/stories';
import { trackTestimonialVideoClick } from '@/services/analytics';
import { RESIDENTIAL_LOCATION } from '@/constants';

const TestimonialsPage: React.FC = () => {
    // Use dynamic testimonials from CMS with fallback to constants
    const { testimonials, loading } = useTestimonials();

    // Video testimonials (testimonials with videoUrl)
    const videoTestimonials = testimonials.filter(t => t.videoUrl).slice(0, 3);

    // Program filter state
    const [activeFilter, setActiveFilter] = useState('All');

    // The video playing in the pop-up, if any
    const [video, setVideo] = useState<PopupVideo | null>(null);

    const programNames = useMemo(() => {
        const names = Array.from(new Set(testimonials.map(t => t.program)));
        return ['All', ...names];
    }, [testimonials]);

    const filteredTestimonials = useMemo(() => {
        if (activeFilter === 'All') return testimonials;
        return testimonials.filter(t => t.program === activeFilter);
    }, [testimonials, activeFilter]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-brand-bg dark:bg-dark-bg">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="w-12 h-12 text-brand-primary animate-spin" />
                    <p className="text-brand-textLight dark:text-dark-textLight">Loading testimonials...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="stories-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/testimonials" />
            <ReviewSchema
                reviews={testimonials.map(t => ({
                    name: t.name,
                    text: t.text,
                    rating: t.rating,
                    program: t.program,
                }))}
            />
            {videoTestimonials.map((t) => (
                t.videoUrl ? (
                    <VideoSchema
                        key={t.id}
                        name={`${t.name} - ${t.program} Testimonial`}
                        description={t.text}
                        thumbnailUrl={t.image}
                        contentUrl={t.videoUrl}
                    />
                ) : null
            ))}
            <PageHero
                title="Your Health, Made Visible"
                subtitle="Real Results"
                description="Lifeline programs don't just inspire change—they measure it. With pre- and post-assessments, you'll see your progress in black and white."
                backgroundImage="/photos/stretching.webp"
                breadcrumbs={[{ label: 'Testimonials', href: '/testimonials' }]}
                cta={{ text: 'Start Your Journey', href: '/programs' }}
                height="medium"
            />

            {/* Featured Video Testimonials */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Real Transformations, Real People" highlightWords={['Real']} />
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Watch how Lifeline programs have changed lives across the globe.
                        </p>
                        <a className="google-rating" href={RESIDENTIAL_LOCATION.googleUrl} target="_blank" rel="noopener noreferrer">
                            <Star size={18} aria-hidden="true" />
                            <span><strong>{RESIDENTIAL_LOCATION.rating}</strong> on Google</span>
                        </a>
                    </AnimatedSection>

                    <div className={`swipe-row grid grid-cols-1 gap-8 ${videoTestimonials.length <= 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-2 lg:grid-cols-3'}`}>
                        {videoTestimonials.map((testimonial, idx) => (
                            <MotionInView
                                key={testimonial.id}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.15, duration: 0.6, ease: premiumEase }}
                                whileHover={{ y: -8 }}
                                className="bg-white dark:bg-dark-bgSecondary rounded-3xl overflow-hidden shadow-lg border border-brand-text/5 dark:border-dark-border"
                            >
                                {/* Video Thumbnail */}
                                <a
                                    href={testimonial.videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(event) => {
                                        trackTestimonialVideoClick(testimonial.name, testimonial.videoUrl || '');
                                        const id = takeOverPlayClick(event, testimonial.videoUrl);
                                        if (id) setVideo({ id, title: testimonial.name, subtitle: testimonial.program });
                                    }}
                                    className="relative block aspect-video bg-brand-text/10 group"
                                >
                                    <img
                                        src={testimonial.image}
                                        alt={testimonial.name}
                                        className="w-full h-full object-cover object-[50%_18%]"
                                    />
                                    <div className="absolute inset-0 bg-black/5 group-hover:bg-black/20 transition-all flex items-end justify-end p-3">
                                        <motion.div
                                            whileHover={{ scale: 1.1 }}
                                            className="play-mark w-11 h-11 md:w-12 md:h-12 bg-white rounded-full flex items-center justify-center shadow-xl"
                                        >
                                            <Play className="w-5 h-5 text-brand-primary fill-brand-primary ml-0.5" />
                                        </motion.div>
                                    </div>
                                </a>

                                {/* Content */}
                                <div className="p-6">
                                    <div className="flex items-center gap-1 mb-3">
                                        {[...Array(safeRating(testimonial.rating))].map((_, i) => (
                                            <Star key={i} className="w-4 h-4 text-brand-secondary fill-brand-secondary" />
                                        ))}
                                    </div>
                                    <h3 className="font-bold text-brand-text dark:text-dark-text mb-2">{testimonial.name}</h3>
                                    <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4">
                                        {testimonial.text}
                                    </p>
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary px-3 py-1 rounded-full font-medium">
                                            {testimonial.program}
                                        </span>
                                        <span className="text-xs text-brand-primary font-bold">{testimonial.outcome}</span>
                                    </div>
                                </div>
                            </MotionInView>
                        ))}
                    </div>
                    <SwipeDots />
                </div>
            </section>

            {/* All Testimonials with Filter */}
            <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-8">
                        <h2 className="text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-3">
                            What Participants Say
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Hear from real participants across all our programs.
                        </p>
                    </AnimatedSection>

                    {/* Program Filter Tabs */}
                    <div className="flex justify-center mb-12">
                        <div className="flex flex-wrap justify-center gap-2">
                            {programNames.map((name) => (
                                <motion.button
                                    key={name}
                                    onClick={() => setActiveFilter(name)}
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-300 ${
                                        activeFilter === name
                                            ? 'bg-brand-primary text-white shadow-lg'
                                            : 'bg-brand-bg dark:bg-dark-bg text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text border border-brand-text/10 dark:border-dark-border'
                                    }`}
                                >
                                    {name}
                                </motion.button>
                            ))}
                        </div>
                    </div>

                    {/* Testimonial Cards Grid */}
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeFilter}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            transition={{ duration: 0.3, ease: premiumEase }}
                        >
                        <div className="swipe-row grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredTestimonials.map((testimonial, idx) => (
                                <motion.div
                                    key={testimonial.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: idx * 0.08, duration: 0.5, ease: premiumEase }}
                                    className="bg-brand-bg dark:bg-dark-bg rounded-2xl border border-brand-text/5 dark:border-dark-border p-6 flex flex-col"
                                >
                                    {/* A story with a video leads with it */}
                                    {testimonial.videoUrl && (
                                        <StoryVideoTile
                                            videoUrl={testimonial.videoUrl}
                                            picture={videoTilePicture(testimonial.videoUrl, testimonial.image)}
                                            name={testimonial.name}
                                            onClick={(event) => {
                                                trackTestimonialVideoClick(testimonial.name, testimonial.videoUrl || '');
                                                const id = takeOverPlayClick(event, testimonial.videoUrl);
                                                if (id) setVideo({ id, title: testimonial.name, subtitle: testimonial.program });
                                            }}
                                            className="-mx-6 -mt-6 mb-5 rounded-t-2xl"
                                        />
                                    )}

                                    <Quote className="w-7 h-7 text-brand-primary/25 mb-3 flex-shrink-0" />

                                    <p className="text-brand-text dark:text-dark-text italic leading-relaxed flex-1 mb-5">
                                        "{testimonial.text}"
                                    </p>

                                    {/* Author row */}
                                    <div className="flex items-center gap-3 mb-4">
                                        <img
                                            src={testimonial.image}
                                            alt={testimonial.name}
                                            className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="font-semibold text-brand-text dark:text-dark-text text-sm truncate">
                                                {testimonial.name}
                                            </p>
                                            <p className="text-xs text-brand-textLight dark:text-dark-textLight">
                                                {testimonial.duration}
                                            </p>
                                        </div>
                                        <div className="flex gap-0.5 flex-shrink-0">
                                            {[...Array(safeRating(testimonial.rating))].map((_, i) => (
                                                <Star key={i} className="w-3 h-3 text-brand-secondary fill-brand-secondary" />
                                            ))}
                                        </div>
                                    </div>

                                    {/* Bottom metadata */}
                                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-brand-text/5 dark:border-dark-border">
                                        <span className="text-xs bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary px-3 py-1 rounded-full font-medium truncate">
                                            {testimonial.program}
                                        </span>
                                        <div className="flex items-center gap-2 flex-shrink-0">
                                            <span className="text-xs text-brand-primary font-bold">{testimonial.outcome}</span>
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                        <SwipeDots />
                        </motion.div>
                    </AnimatePresence>
                </div>
            </section>

            {/* Outcomes Guardrails */}
            <section className="py-20 px-4">
                <div className="max-w-4xl mx-auto">
                    <AnimatedSection className="text-center mb-12">
                        <h2 className="text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            We Believe in Honesty
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight">
                            Our programs support natural healing through lifestyle change.
                        </p>
                    </AnimatedSection>

                    <MotionInView
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        className="bg-white dark:bg-dark-bgSecondary rounded-3xl p-8 shadow-lg"
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <h3 className="font-bold text-brand-primary mb-4">What We Do ✓</h3>
                                <ul className="space-y-3">
                                    {[
                                        'Support natural healing through lifestyle change',
                                        'Help manage stress, fatigue, and digestion',
                                        'Provide measurable pre/post assessments',
                                        'Offer transparent outcomes and dashboards',
                                    ].map((item, idx) => (
                                        <li key={idx} className="flex items-start gap-2 text-brand-text dark:text-dark-text">
                                            <CheckCircle className="w-5 h-5 text-brand-primary flex-shrink-0 mt-0.5" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div>
                                <h3 className="font-bold text-red-500 mb-4">What We Don't ✗</h3>
                                <ul className="space-y-3">
                                    {[
                                        'Claim to cure medical conditions',
                                        'Replace medical treatment',
                                        'Promise specific weight loss numbers',
                                        'Guarantee disease reversal',
                                    ].map((item, idx) => (
                                        <li key={idx} className="flex items-start gap-2 text-brand-text dark:text-dark-text">
                                            <span className="w-5 h-5 flex-shrink-0 text-red-500 mt-0.5">✗</span>
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </MotionInView>
                </div>
            </section>

            {/* CTA */}
            <section className="py-16 px-4 bg-brand-primary">
                <div className="max-w-4xl mx-auto text-center">
                    <h2 className="text-3xl font-serif font-bold text-white mb-4">
                        See Your First Results in Your First Session
                    </h2>
                    <p className="text-white/80 mb-8">
                        Begin with Know Your Health—your baseline assessment for personalized transformation.
                    </p>
                    <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                        <Link
                            to="/programs"
                            className="inline-flex items-center gap-2 bg-white text-brand-primary px-8 py-4 rounded-full font-semibold shadow-lg"
                        >
                            Talk to Us
                            <ArrowRight size={20} />
                        </Link>
                    </motion.div>
                </div>
            </section>

            <VideoPopup
                videoId={video?.id ?? null}
                onClose={() => setVideo(null)}
                title={video?.title}
                subtitle={video?.subtitle}
            />
        </div>
    );
};

export default TestimonialsPage;
