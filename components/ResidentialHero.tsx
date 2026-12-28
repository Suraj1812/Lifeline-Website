import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from './MotionInView';
import { Play, Home, Users, Clock, Utensils, ArrowRight, Award, Sparkles } from 'lucide-react';
import { AnimatedText, AnimatedSection, premiumEase } from './AnimatedText';

const ResidentialHero: React.FC = () => {
    const features = [
        { icon: <Clock className="w-5 h-5" />, text: "14-Day Immersive Program" },
        { icon: <Utensils className="w-5 h-5" />, text: "Plant-Based Cuisine" },
        { icon: <Users className="w-5 h-5" />, text: "50+ Hours Instruction" },
        { icon: <Award className="w-5 h-5" />, text: "Private Coaching" },
    ];

    return (
        <section className="relative py-0 overflow-hidden">
            {/* Full-width Background Image */}
            <div className="relative h-[80vh] min-h-[600px]">
                <div className="absolute inset-0">
                    <img
                        src="/photos/community.webp"
                        alt="Lifeline Wellness Campus - Organic Garden"
                        className="w-full h-full object-cover"
                    />
                    {/* Gradient Overlays */}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent" />
                    <div className="absolute inset-0 bg-gradient-to-t from-brand-bg dark:from-dark-bg via-transparent to-transparent" />
                </div>

                {/* Content */}
                <div className="relative z-10 h-full flex items-center">
                    <div className="max-w-7xl mx-auto px-4 md:px-8 w-full">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                            {/* Left Content */}
                            <div className="space-y-6">
                                <MotionInView
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.6, ease: premiumEase }}
                                    className="inline-flex items-center gap-2 bg-brand-primary/90 backdrop-blur-sm px-4 py-2 rounded-full"
                                >
                                    <Home className="w-4 h-4 text-white" />
                                    <span className="text-sm font-semibold text-white">On-Site Experience</span>
                                </MotionInView>

                                <MotionInView
                                    as="h2"
                                    initial={{ opacity: 0, y: 30 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.8, delay: 0.1, ease: premiumEase }}
                                    className="text-4xl md:text-5xl lg:text-6xl font-serif font-bold text-white leading-[1.1]"
                                >
                                    What Do We Offer at{' '}
                                    <span className="text-brand-accent">Lifeline?</span>
                                </MotionInView>

                                <MotionInView
                                    as="p"
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.6, delay: 0.2, ease: premiumEase }}
                                    className="text-lg text-white/80 max-w-lg"
                                >
                                    Our residential campus in Knoxville, IL offers complete immersion into wellness.
                                    Experience transformation through plant-based nutrition, expert coaching, and
                                    lifestyle therapies in a serene, supportive environment.
                                </MotionInView>

                                {/* Feature Pills */}
                                <MotionInView
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.6, delay: 0.3, ease: premiumEase }}
                                    className="flex flex-wrap gap-3"
                                >
                                    {features.map((feature, idx) => (
                                        <MotionInView
                                            key={idx}
                                            initial={{ opacity: 0, scale: 0.9 }}
                                            whileInView={{ opacity: 1, scale: 1 }}
                                            transition={{ delay: 0.4 + idx * 0.1 }}
                                            whileHover={{ scale: 1.05 }}
                                            className="flex items-center gap-2 bg-white/10 backdrop-blur-sm border border-white/20 px-4 py-2 rounded-full text-white text-sm"
                                        >
                                            {feature.icon}
                                            {feature.text}
                                        </MotionInView>
                                    ))}
                                </MotionInView>

                                {/* CTA */}
                                <MotionInView
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.6, delay: 0.5, ease: premiumEase }}
                                    className="pt-4"
                                >
                                    <motion.a
                                        href="#programs"
                                        whileHover={{ scale: 1.05, boxShadow: "0 20px 40px -10px rgba(45, 139, 111, 0.5)" }}
                                        whileTap={{ scale: 0.95 }}
                                        className="inline-flex items-center gap-3 bg-brand-primary text-white px-8 py-4 rounded-full font-semibold text-lg hover:bg-brand-primaryDark transition-all shadow-lg"
                                    >
                                        Reserve Your Spot
                                        <ArrowRight size={20} />
                                    </motion.a>
                                </MotionInView>
                            </div>

                            {/* Right - Video Preview Card */}
                            <MotionInView
                                initial={{ opacity: 0, x: 50 }}
                                whileInView={{ opacity: 1, x: 0 }}
                                transition={{ duration: 0.8, delay: 0.3, ease: premiumEase }}
                                className="hidden lg:block"
                            >
                                <div className="relative">
                                    {/* Video Thumbnail */}
                                    <motion.div
                                        whileHover={{ scale: 1.02 }}
                                        className="relative rounded-3xl overflow-hidden shadow-2xl cursor-pointer group"
                                    >
                                        <img
                                            src="/photos/lecture.webp"
                                            alt="Wellness Journey Video"
                                            className="w-full aspect-video object-cover"
                                        />
                                        <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition-all" />

                                        {/* Play Button */}
                                        <motion.div
                                            className="absolute inset-0 flex items-center justify-center"
                                            whileHover={{ scale: 1.1 }}
                                        >
                                            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-xl">
                                                <Play className="w-8 h-8 text-brand-primary fill-brand-primary ml-1" />
                                            </div>
                                        </motion.div>

                                        {/* Duration Badge */}
                                        <div className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-sm px-3 py-1 rounded-full text-white text-sm font-medium">
                                            00:44
                                        </div>
                                    </motion.div>

                                    {/* Floating Stats Card */}
                                    <MotionInView
                                        initial={{ opacity: 0, y: 30 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.6, duration: 0.6 }}
                                        className="absolute -bottom-6 -left-6 bg-white dark:bg-dark-bgSecondary p-4 rounded-2xl shadow-xl"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-12 h-12 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-xl flex items-center justify-center">
                                                <Sparkles className="w-6 h-6 text-brand-primary" />
                                            </div>
                                            <div>
                                                <p className="text-2xl font-bold text-brand-text dark:text-dark-text">10,000+</p>
                                                <p className="text-xs text-brand-textLight dark:text-dark-textLight">Lives Transformed</p>
                                            </div>
                                        </div>
                                    </MotionInView>
                                </div>
                            </MotionInView>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default ResidentialHero;
