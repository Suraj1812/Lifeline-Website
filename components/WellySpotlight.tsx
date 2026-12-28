import React from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import MotionInView from './MotionInView';
import { Bot, MessageCircle, Bell, Trophy, Heart, Zap, CheckCircle, Send } from 'lucide-react';
import { AnimatedSection, AnimatedText, premiumEase } from './AnimatedText';
import { Link } from 'react-router-dom';

const WellySpotlight: React.FC = () => {
    const chatMessages = [
        { from: 'welly', text: "Good morning! 🌅 Ready for your morning walk today?" },
        { from: 'user', text: "Yes! Just woke up feeling great." },
        { from: 'welly', text: "That's wonderful! Your sleep score was 87% last night. Keep it up! 💪" },
    ];

    const wellyFeatures = [
        { icon: <Bell className="w-5 h-5" />, title: 'Smart Reminders', description: 'Timely nudges for meals, water, and activities' },
        { icon: <MessageCircle className="w-5 h-5" />, title: '24/7 Chat Support', description: 'Ask anything, anytime—Welly never sleeps' },
        { icon: <Trophy className="w-5 h-5" />, title: 'Progress Tracking', description: 'Celebrate wins and track your streaks' },
        { icon: <Heart className="w-5 h-5" />, title: 'Personalized Guidance', description: 'Advice tailored to your wellness journey' },
    ];

    return (
        <section className="py-24 px-4 bg-gradient-to-br from-brand-primary via-brand-primaryDark to-brand-accent overflow-hidden relative">
            {/* Background Elements */}
            <div className="absolute inset-0 overflow-hidden">
                <motion.div
                    animate={{
                        scale: [1, 1.2, 1],
                        opacity: [0.1, 0.15, 0.1]
                    }}
                    transition={{ duration: 8, repeat: Infinity }}
                    className="absolute top-20 left-20 w-96 h-96 bg-white/10 rounded-full blur-3xl"
                />
                <motion.div
                    animate={{
                        scale: [1.2, 1, 1.2],
                        opacity: [0.1, 0.2, 0.1]
                    }}
                    transition={{ duration: 10, repeat: Infinity }}
                    className="absolute bottom-20 right-20 w-80 h-80 bg-brand-secondary/20 rounded-full blur-3xl"
                />
            </div>

            <div className="max-w-7xl mx-auto relative z-10">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                    {/* Content */}
                    <MotionInView
                        initial={{ opacity: 0, x: -50 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, ease: premiumEase }}
                    >
                        <MotionInView
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm text-white px-4 py-2 rounded-full text-sm font-semibold mb-6"
                        >
                            <Bot className="w-4 h-4" />
                            Meet Your AI Coach
                        </MotionInView>

                        <h2 className="text-3xl md:text-4xl lg:text-5xl font-serif font-bold text-white mb-6 leading-tight">
                            Welly is Always<br />
                            <span className="text-brand-secondary">There For You</span>
                        </h2>

                        <p className="text-lg text-white/80 mb-8 leading-relaxed">
                            Welly is your pocket companion for everything health. Get instant answers,
                            track your progress, or simply talk through challenges. Available 24/7,
                            Welly keeps you motivated and accountable.
                        </p>

                        {/* Features Grid */}
                        <div className="grid grid-cols-2 gap-4 mb-8">
                            {wellyFeatures.map((feature, idx) => (
                                <MotionInView
                                    key={idx}
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    transition={{ delay: idx * 0.1 }}
                                    whileHover={{ scale: 1.03, backgroundColor: 'rgba(255,255,255,0.15)' }}
                                    className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 transition-all border border-white/10"
                                >
                                    <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center mb-3 text-white">
                                        {feature.icon}
                                    </div>
                                    <h3 className="font-bold text-white text-sm mb-1">{feature.title}</h3>
                                    <p className="text-xs text-white/60">{feature.description}</p>
                                </MotionInView>
                            ))}
                        </div>

                        <MotionInView
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                        >
                            <Link
                                to="/app"
                                className="inline-flex items-center gap-3 bg-white text-brand-primary px-8 py-4 rounded-full font-semibold shadow-xl hover:shadow-2xl hover:scale-105 transition-all"
                            >
                                <Zap className="w-5 h-5" />
                                Try Welly Free
                            </Link>
                        </MotionInView>
                    </MotionInView>

                    {/* Phone Mockup with Chat */}
                    <MotionInView
                        initial={{ opacity: 0, x: 50 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, ease: premiumEase }}
                        className="relative flex justify-center"
                    >
                        {/* Phone Frame */}
                        <motion.div
                            whileHover={{ scale: 1.02, rotateY: 5 }}
                            className="w-72 bg-brand-text rounded-[3rem] p-2 shadow-2xl relative"
                            style={{ perspective: '1000px' }}
                        >
                            {/* Notch */}
                            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-24 h-6 bg-black rounded-full z-20" />

                            {/* Screen */}
                            <div className="bg-brand-bg dark:bg-dark-bg rounded-[2.5rem] overflow-hidden">
                                {/* App Header */}
                                <div className="bg-brand-primary px-6 py-8 pt-12">
                                    <div className="flex items-center gap-3">
                                        <motion.div
                                            animate={{ scale: [1, 1.1, 1] }}
                                            transition={{ duration: 2, repeat: Infinity }}
                                            className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center"
                                        >
                                            <Bot className="w-6 h-6 text-white" />
                                        </motion.div>
                                        <div>
                                            <p className="font-bold text-white">Welly</p>
                                            <div className="flex items-center gap-1">
                                                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                                                <span className="text-xs text-white/70">Online</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Chat Messages */}
                                <div className="px-4 py-6 space-y-4 min-h-[320px]">
                                    {chatMessages.map((msg, idx) => (
                                        <MotionInView
                                            key={idx}
                                            initial={{ opacity: 0, y: 20, scale: 0.9 }}
                                            whileInView={{ opacity: 1, y: 0, scale: 1 }}
                                            transition={{ delay: 0.5 + idx * 0.3 }}
                                            className={`flex ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}
                                        >
                                            <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-sm ${msg.from === 'user'
                                                    ? 'bg-brand-primary text-white rounded-br-md'
                                                    : 'bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text shadow-sm rounded-bl-md'
                                                }`}>
                                                {msg.text}
                                            </div>
                                        </MotionInView>
                                    ))}

                                    {/* Typing Indicator */}
                                    <MotionInView
                                        initial={{ opacity: 0 }}
                                        whileInView={{ opacity: 1 }}
                                        transition={{ delay: 1.5 }}
                                        className="flex gap-1 px-4 py-3 bg-white dark:bg-dark-bgSecondary rounded-2xl rounded-bl-md w-16 shadow-sm"
                                    >
                                        {[0, 1, 2].map((i) => (
                                            <motion.span
                                                key={i}
                                                animate={{ y: [0, -4, 0] }}
                                                transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
                                                className="w-2 h-2 bg-brand-primary/50 rounded-full"
                                            />
                                        ))}
                                    </MotionInView>
                                </div>

                                {/* Input */}
                                <div className="px-4 pb-6">
                                    <div className="flex items-center gap-2 bg-white dark:bg-dark-bgSecondary rounded-full px-4 py-3 shadow-sm border border-brand-text/5 dark:border-dark-border">
                                        <input
                                            type="text"
                                            placeholder="Ask Welly anything..."
                                            className="flex-1 bg-transparent text-sm text-brand-text dark:text-dark-text outline-none"
                                            disabled
                                        />
                                        <motion.button
                                            whileHover={{ scale: 1.1 }}
                                            className="w-8 h-8 bg-brand-primary rounded-full flex items-center justify-center text-white"
                                        >
                                            <Send size={14} />
                                        </motion.button>
                                    </div>
                                </div>
                            </div>
                        </motion.div>

                        {/* Floating Elements */}
                        <MotionInView
                            initial={{ opacity: 0, scale: 0 }}
                            whileInView={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.8, type: "spring" }}
                            className="absolute -top-4 -right-4 bg-white rounded-2xl px-4 py-3 shadow-xl"
                        >
                            <div className="flex items-center gap-2">
                                <CheckCircle className="w-5 h-5 text-green-500" />
                                <span className="text-sm font-semibold text-brand-text">7-day streak! 🔥</span>
                            </div>
                        </MotionInView>

                        <MotionInView
                            initial={{ opacity: 0, scale: 0 }}
                            whileInView={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 1, type: "spring" }}
                            className="absolute -bottom-4 -left-4 bg-white rounded-2xl px-4 py-3 shadow-xl"
                        >
                            <div className="flex items-center gap-2">
                                <Heart className="w-5 h-5 text-red-500" />
                                <span className="text-sm font-semibold text-brand-text">Wellness: 92%</span>
                            </div>
                        </MotionInView>
                    </MotionInView>
                </div>
            </div>
        </section>
    );
};

export default WellySpotlight;
