import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MotionInView from './MotionInView';
import {
    ChevronLeft,
    Calendar,
    Clock,
    MoreVertical,
    Plus,
    CheckCircle,
    Heart,
    MessageCircle,
    Share2,
    Bookmark,
    Send,
    Menu,
    User,
    Home,
    Search,
    Grid,
    Book
} from 'lucide-react';
import { premiumEase } from './AnimatedText';

// Animation variants
const fadeInUp = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: premiumEase } }
};

const fadeInLeft = {
    hidden: { opacity: 0, x: -30 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.5, ease: premiumEase } }
};

const fadeInRight = {
    hidden: { opacity: 0, x: 30 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.5, ease: premiumEase } }
};

const scaleIn = {
    hidden: { opacity: 0, scale: 0.8 },
    visible: { opacity: 1, scale: 1, transition: { duration: 0.5, ease: premiumEase } }
};

const staggerContainer = {
    hidden: { opacity: 1 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1,
            delayChildren: 0.2
        }
    }
};

// Features Showcase Screen - Cycles through app features
export const FeaturesShowcaseScreen: React.FC<{ className?: string }> = ({ className = '' }) => {
    const [currentScreen, setCurrentScreen] = useState(0);
    const screens = ['home', 'mood', 'journey'];

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentScreen((prev) => (prev + 1) % screens.length);
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    return (
        <motion.div className={`w-full max-w-[280px] md:max-w-[300px] ${className}`}>
            {/* Phone Frame */}
            <div className="app-mock relative bg-gray-900 rounded-[3rem] p-3 shadow-2xl">
                {/* Notch */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-gray-900 rounded-b-2xl z-10" />

                {/* Screen */}
                <div className="bg-gray-50 rounded-[2.5rem] overflow-hidden w-full relative" style={{ aspectRatio: '9/19.5' }}>
                    {/* Status Bar */}
                    <div className="flex justify-between items-center px-6 pt-3 pb-1 text-xs text-gray-600">
                        <span className="font-medium">8:23</span>
                        <div className="flex items-center gap-1">
                            <div className="w-4 h-2 bg-gray-400 rounded-sm" />
                            <div className="w-4 h-2 bg-gray-400 rounded-sm" />
                            <div className="w-5 h-2.5 bg-gray-600 rounded-sm" />
                        </div>
                    </div>

                    <AnimatePresence mode="wait">
                        {/* Home Dashboard Screen */}
                        {currentScreen === 0 && (
                            <motion.div
                                key="home"
                                initial={{ opacity: 0, x: 50 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -50 }}
                                className="p-4 space-y-3"
                            >
                                {/* Header */}
                                <motion.div
                                    className="flex items-center gap-2"
                                    initial={{ opacity: 0, y: -20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                >
                                    <div className="w-8 h-8 bg-teal-100 rounded-lg flex items-center justify-center">
                                        <span className="text-teal-600 text-xs">🌿</span>
                                    </div>
                                    <span className="font-bold text-gray-800">Lifeline</span>
                                </motion.div>

                                {/* Wellness Score Card */}
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.2 }}
                                    className="bg-gradient-to-r from-teal-500 to-teal-600 rounded-2xl p-4 text-white relative"
                                >
                                    <p className="text-xs opacity-80">Your Wellness Score</p>
                                    <div className="flex items-end gap-1 mt-1">
                                        <motion.span
                                            className="text-4xl font-bold"
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            transition={{ delay: 0.5 }}
                                        >
                                            78
                                        </motion.span>
                                        <span className="text-lg opacity-70 mb-1">/100</span>
                                    </div>
                                    <motion.div
                                        className="mt-2 h-2 bg-white/30 rounded-full overflow-hidden"
                                        initial={{ width: 0 }}
                                        animate={{ width: '100%' }}
                                        transition={{ delay: 0.3 }}
                                    >
                                        <motion.div
                                            className="h-full bg-white rounded-full"
                                            initial={{ width: 0 }}
                                            animate={{ width: '78%' }}
                                            transition={{ delay: 0.6, duration: 1 }}
                                        />
                                    </motion.div>

                                    {/* Welly AI Coach Popup */}
                                    <motion.div
                                        initial={{ opacity: 0, scale: 0, x: 20 }}
                                        animate={{ opacity: 1, scale: 1, x: 0 }}
                                        transition={{ delay: 1, type: 'spring' }}
                                        className="absolute -right-2 top-2 bg-white rounded-xl px-3 py-2 shadow-lg"
                                    >
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 bg-teal-100 rounded-lg flex items-center justify-center">
                                                <svg className="w-3 h-3 text-teal-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <rect x="3" y="8" width="18" height="12" rx="2" />
                                                    <circle cx="9" cy="14" r="1.5" fill="currentColor" />
                                                    <circle cx="15" cy="14" r="1.5" fill="currentColor" />
                                                </svg>
                                            </div>
                                            <div>
                                                <p className="text-xs font-bold text-gray-800">Welly</p>
                                                <p className="text-[8px] text-gray-500">AI Coach</p>
                                            </div>
                                        </div>
                                    </motion.div>
                                </motion.div>

                                {/* Quick Actions */}
                                <motion.div
                                    className="flex gap-3 justify-center"
                                    initial="hidden"
                                    animate="visible"
                                    variants={staggerContainer}
                                >
                                    {[
                                        { icon: '🍽️', label: 'Meals' },
                                        { icon: '📊', label: 'Track' },
                                        { icon: '🤖', label: 'Welly' },
                                    ].map((action, i) => (
                                        <motion.div
                                            key={i}
                                            variants={scaleIn}
                                            className="flex flex-col items-center"
                                        >
                                            <div className="w-14 h-14 bg-teal-50 rounded-2xl flex items-center justify-center text-xl mb-1">
                                                {action.icon}
                                            </div>
                                            <span className="text-[10px] text-gray-600">{action.label}</span>
                                        </motion.div>
                                    ))}
                                </motion.div>

                                {/* Today's Rituals */}
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.8 }}
                                >
                                    <p className="font-semibold text-gray-800 text-sm mb-2">Today's Rituals</p>
                                    <div className="space-y-2">
                                        {[
                                            { done: true, label: 'Lemon water' },
                                            { done: false, label: 'Morning meditation' },
                                            { done: false, label: 'Liver cleanse' },
                                        ].map((ritual, i) => (
                                            <motion.div
                                                key={i}
                                                initial={{ opacity: 0, x: -20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                transition={{ delay: 1 + i * 0.2 }}
                                                className="flex items-center gap-3"
                                            >
                                                <motion.div
                                                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${ritual.done ? 'bg-teal-500 border-teal-500' : 'border-gray-300'
                                                        }`}
                                                    animate={ritual.done ? { scale: [1, 1.2, 1] } : {}}
                                                    transition={{ delay: 1.5 }}
                                                >
                                                    {ritual.done && <span className="text-white text-xs">✓</span>}
                                                </motion.div>
                                                <div className="flex-1 h-2 bg-gray-100 rounded-full">
                                                    {ritual.done && (
                                                        <motion.div
                                                            className="h-full bg-teal-200 rounded-full"
                                                            initial={{ width: 0 }}
                                                            animate={{ width: '100%' }}
                                                            transition={{ delay: 1.3 }}
                                                        />
                                                    )}
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                </motion.div>

                                {/* Points Badge */}
                                <motion.div
                                    initial={{ opacity: 0, scale: 0, x: -50 }}
                                    animate={{ opacity: 1, scale: 1, x: 0 }}
                                    transition={{ delay: 2, type: 'spring', stiffness: 200 }}
                                    className="absolute bottom-20 -left-4 bg-amber-500 text-white rounded-xl px-4 py-2 flex items-center gap-2 shadow-lg"
                                >
                                    <span className="text-lg">🏆</span>
                                    <span className="font-bold text-sm">+50 pts</span>
                                </motion.div>
                            </motion.div>
                        )}

                        {/* Mood Tracker Screen */}
                        {currentScreen === 1 && (
                            <motion.div
                                key="mood"
                                initial={{ opacity: 0, x: 50 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -50 }}
                                className="p-4 bg-gradient-to-b from-amber-50 to-orange-50 h-full"
                            >
                                {/* Header */}
                                <motion.div
                                    className="text-center mb-4"
                                    initial={{ opacity: 0, y: -20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                >
                                    <p className="font-bold text-gray-800 text-lg">Evening, Eleen! 🌅</p>
                                    <p className="text-xs text-gray-500">How was your day? Share your mood.</p>
                                </motion.div>

                                {/* Current Mood */}
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.5 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.3 }}
                                    className="text-center mb-4"
                                >
                                    <p className="text-orange-500 font-semibold text-lg">I am feeling Excited</p>
                                </motion.div>

                                {/* Mood Circle */}
                                <motion.div
                                    className="relative flex items-center justify-center py-4"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: 0.4 }}
                                >
                                    {/* Center Panda */}
                                    <motion.div
                                        className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center border-4 border-amber-300 shadow-lg z-10"
                                        animate={{ scale: [1, 1.1, 1] }}
                                        transition={{ duration: 1, repeat: Infinity }}
                                    >
                                        <span className="text-2xl">🐼</span>
                                    </motion.div>

                                    {/* Orbiting Moods */}
                                    {[0, 1, 2, 3, 4, 5].map((i) => (
                                        <motion.div
                                            key={i}
                                            className="absolute w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-md"
                                            initial={{ opacity: 0 }}
                                            animate={{
                                                opacity: 1,
                                                x: Math.cos((i * 60 * Math.PI) / 180) * 50,
                                                y: Math.sin((i * 60 * Math.PI) / 180) * 50
                                            }}
                                            transition={{ delay: 0.5 + i * 0.1 }}
                                        >
                                            <span className="text-lg">
                                                {['😊', '😎', '🥰', '😌', '🤔', '😢'][i]}
                                            </span>
                                        </motion.div>
                                    ))}
                                </motion.div>

                                <motion.p
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: 1 }}
                                    className="text-center text-[10px] text-gray-400 mt-4"
                                >
                                    Drag around the circle to select your mood
                                </motion.p>

                                {/* Continue Button */}
                                <motion.button
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 1.2 }}
                                    className="w-full mt-4 py-3 bg-amber-200 text-gray-800 rounded-2xl font-semibold text-sm"
                                >
                                    Continue
                                </motion.button>
                            </motion.div>
                        )}

                        {/* Journey Progress Screen */}
                        {currentScreen === 2 && (
                            <motion.div
                                key="journey"
                                initial={{ opacity: 0, x: 50 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -50 }}
                                className="h-full bg-gradient-to-b from-orange-900 via-orange-800 to-amber-700 p-4"
                            >
                                {/* Header Stats */}
                                <motion.div
                                    className="flex items-center justify-between mb-4"
                                    initial={{ opacity: 0, y: -20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                >
                                    <div className="flex items-center gap-2">
                                        <div className="bg-orange-600/50 rounded-full px-3 py-1 flex items-center gap-1">
                                            <span className="text-orange-300">🔥</span>
                                            <span className="text-white text-xs font-bold">6</span>
                                        </div>
                                        <div className="bg-orange-600/50 rounded-full px-3 py-1 flex items-center gap-1">
                                            <span className="text-amber-300">⭐</span>
                                            <span className="text-white text-xs font-bold">860</span>
                                        </div>
                                    </div>
                                    <span className="text-2xl">🌙</span>
                                </motion.div>

                                {/* Week Header */}
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.2 }}
                                    className="bg-gray-900/60 rounded-2xl p-4 text-center mb-4"
                                >
                                    <p className="text-orange-400 text-xs flex items-center justify-center gap-1">
                                        <span>🔥</span> WEEK 1
                                    </p>
                                    <p className="text-white font-bold text-lg">The Spark</p>
                                    <p className="text-orange-200 text-[10px] italic">Ignite Your Wellness Journey</p>
                                </motion.div>

                                {/* Days Progress */}
                                <div className="space-y-2 relative">
                                    {[
                                        { day: 1, title: 'Reconnect With Your WHY', done: true, align: 'left' },
                                        { day: 2, title: 'Align Your Habits', done: true, align: 'right' },
                                        { day: 3, title: 'Mindful Living', done: true, align: 'left' },
                                        { day: 4, title: 'Resilience & Growth', done: true, align: 'right' },
                                    ].map((item, i) => (
                                        <motion.div
                                            key={i}
                                            initial={{ opacity: 0, x: item.align === 'left' ? -30 : 30 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: 0.4 + i * 0.2 }}
                                            className={`flex ${item.align === 'right' ? 'justify-end' : ''}`}
                                        >
                                            <div className={`bg-gray-900/70 rounded-xl p-3 flex items-center gap-2 max-w-[80%] ${item.align === 'right' ? 'flex-row-reverse' : ''
                                                }`}>
                                                <motion.div
                                                    className="w-8 h-8 bg-teal-500 rounded-full flex items-center justify-center"
                                                    animate={{ scale: [1, 1.1, 1] }}
                                                    transition={{ delay: 1 + i * 0.2, duration: 0.5 }}
                                                >
                                                    <span className="text-white text-xs">✓</span>
                                                </motion.div>
                                                <div className={item.align === 'right' ? 'text-right' : ''}>
                                                    <p className="text-orange-400 text-[8px]">Day {item.day}</p>
                                                    <p className="text-white text-xs font-medium">{item.title}</p>
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Screen Indicators */}
                    <div className="absolute bottom-16 left-1/2 -translate-x-1/2 flex gap-1">
                        {screens.map((_, i) => (
                            <motion.div
                                key={i}
                                className={`w-2 h-2 rounded-full ${i === currentScreen ? 'bg-teal-500' : 'bg-gray-300'}`}
                                animate={{ scale: i === currentScreen ? 1.2 : 1 }}
                            />
                        ))}
                    </div>

                    {/* Bottom Navigation */}
                    <motion.div
                        className="absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur border-t border-gray-100 px-3 py-2 flex items-center justify-around"
                        initial={{ y: 50, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.5 }}
                    >
                        <div className="flex flex-col items-center text-teal-500">
                            <Home className="w-5 h-5" />
                            <span className="text-[8px] mt-0.5">Home</span>
                        </div>
                        <div className="flex flex-col items-center text-gray-400">
                            <Grid className="w-5 h-5" />
                            <span className="text-[8px] mt-0.5">Explore</span>
                        </div>
                        <div className="flex flex-col items-center">
                            <div className="w-7 h-7 bg-gradient-to-br from-orange-400 to-pink-500 rounded-full" />
                            <span className="text-[8px] mt-0.5 text-gray-400">Welly</span>
                        </div>
                        <div className="flex flex-col items-center text-gray-400">
                            <User className="w-5 h-5" />
                            <span className="text-[8px] mt-0.5">Community</span>
                        </div>
                        <div className="flex flex-col items-center text-gray-400">
                            <Book className="w-5 h-5" />
                            <span className="text-[8px] mt-0.5">Library</span>
                        </div>
                    </motion.div>
                </div>
            </div>
        </motion.div>
    );
};

// Rituals Screen Component
export const RitualsScreen: React.FC<{ className?: string }> = ({ className = '' }) => {
    const [isVisible, setIsVisible] = useState(false);
    const [animationKey, setAnimationKey] = useState(0);

    useEffect(() => {
        setIsVisible(true);
        // Restart animation every 8 seconds
        const interval = setInterval(() => {
            setIsVisible(false);
            setTimeout(() => {
                setAnimationKey(prev => prev + 1);
                setIsVisible(true);
            }, 300);
        }, 10000);
        return () => clearInterval(interval);
    }, []);

    const days = [
        { day: 'Thu', num: 8, active: false },
        { day: 'Fri', num: 9, active: false },
        { day: 'Sat', num: 10, active: true },
        { day: 'Sun', num: 11, active: false },
    ];

    return (
        <motion.div
            key={animationKey}
            className={`w-full max-w-[280px] md:max-w-[300px] ${className}`}
        >
            {/* Phone Frame */}
            <div className="app-mock relative bg-gray-900 rounded-[3rem] p-3 shadow-2xl max-h-[480px] md:max-h-[520px] lg:max-h-[550px]">
                {/* Notch */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-gray-900 rounded-b-2xl z-10" />

                {/* Screen */}
                <div className="bg-gray-50 rounded-[2.5rem] overflow-hidden aspect-[9/19.5] max-h-[420px] md:max-h-[460px] lg:max-h-[500px]">
                    {/* Status Bar */}
                    <div className="flex justify-between items-center px-6 pt-3 pb-1 text-xs text-gray-600">
                        <span className="font-medium">8:24</span>
                        <div className="flex items-center gap-1">
                            <div className="w-4 h-2 bg-gray-400 rounded-sm" />
                            <div className="w-4 h-2 bg-gray-400 rounded-sm" />
                            <div className="w-5 h-2.5 bg-gray-600 rounded-sm" />
                        </div>
                    </div>

                    <AnimatePresence mode="wait">
                        {isVisible && (
                            <motion.div
                                className="p-4 space-y-4"
                                initial="hidden"
                                animate="visible"
                                variants={staggerContainer}
                            >
                                {/* Header */}
                                <motion.div
                                    className="flex items-center gap-4"
                                    variants={fadeInLeft}
                                >
                                    <ChevronLeft className="w-5 h-5 text-gray-600" />
                                    <span className="text-lg font-semibold text-gray-800 flex-1 text-center">Rituals</span>
                                    <div className="w-5" />
                                </motion.div>

                                {/* Date */}
                                <motion.div variants={fadeInUp}>
                                    <p className="text-teal-500 text-sm font-medium">Today</p>
                                    <p className="text-xl font-bold text-gray-900">January 10, 2026</p>
                                </motion.div>

                                {/* Calendar Strip */}
                                <motion.div
                                    className="flex items-center gap-2"
                                    variants={staggerContainer}
                                >
                                    <motion.div
                                        variants={scaleIn}
                                        className="flex flex-col items-center p-2 rounded-xl border-2 border-teal-200 bg-white"
                                    >
                                        <Calendar className="w-4 h-4 text-teal-500 mb-1" />
                                        <span className="text-[10px] text-teal-500">Pick</span>
                                    </motion.div>
                                    {days.map((day, i) => (
                                        <motion.div
                                            key={day.day}
                                            variants={scaleIn}
                                            className={`flex flex-col items-center py-2 px-3 rounded-xl ${day.active
                                                ? 'bg-purple-500 text-white'
                                                : 'bg-white text-gray-600'
                                                }`}
                                        >
                                            <span className="text-[10px]">{day.day}</span>
                                            <span className="text-sm font-bold">{day.num}</span>
                                        </motion.div>
                                    ))}
                                </motion.div>

                                {/* Progress Card */}
                                <motion.div
                                    variants={scaleIn}
                                    className="bg-white rounded-2xl p-4 shadow-sm"
                                >
                                    <div className="flex items-center gap-3 mb-3">
                                        <motion.div
                                            className="relative w-12 h-12"
                                            initial={{ rotate: -90 }}
                                            animate={{ rotate: 0 }}
                                            transition={{ duration: 1, delay: 0.5 }}
                                        >
                                            <svg className="w-12 h-12 transform -rotate-90">
                                                <circle
                                                    cx="24" cy="24" r="20"
                                                    fill="none"
                                                    stroke="#e5e7eb"
                                                    strokeWidth="3"
                                                />
                                                <motion.circle
                                                    cx="24" cy="24" r="20"
                                                    fill="none"
                                                    stroke="#7c3aed"
                                                    strokeWidth="3"
                                                    strokeLinecap="round"
                                                    strokeDasharray={125}
                                                    initial={{ strokeDashoffset: 125 }}
                                                    animate={{ strokeDashoffset: 125 }}
                                                    transition={{ duration: 1, delay: 0.8 }}
                                                />
                                            </svg>
                                            <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-gray-600">
                                                0%
                                            </span>
                                        </motion.div>
                                        <div>
                                            <p className="font-semibold text-gray-800">Let's get started!</p>
                                            <p className="text-xs text-gray-500">0 of 2 rituals completed</p>
                                        </div>
                                    </div>
                                    <motion.button
                                        className="w-full py-2.5 bg-purple-500 text-white rounded-xl flex items-center justify-center gap-2 font-medium text-sm"
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                    >
                                        <CheckCircle className="w-4 h-4" />
                                        Complete All
                                    </motion.button>
                                </motion.div>

                                {/* Morning Rituals */}
                                <motion.div variants={fadeInUp}>
                                    <p className="font-semibold text-gray-800 mb-2">Morning Rituals</p>
                                    <motion.div
                                        className="bg-white rounded-2xl p-3 flex items-center gap-3"
                                        variants={fadeInRight}
                                    >
                                        <div className="w-10 h-10 bg-yellow-100 rounded-xl flex items-center justify-center">
                                            <span className="text-lg">🍋</span>
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-medium text-gray-800 text-sm">Lemon Water</p>
                                            <div className="flex items-center gap-1 text-gray-400 text-xs">
                                                <Clock className="w-3 h-3" />
                                                <span>10:00 AM</span>
                                            </div>
                                        </div>
                                        <MoreVertical className="w-4 h-4 text-gray-400" />
                                        <motion.div
                                            className="w-5 h-5 rounded-full border-2 border-gray-300"
                                            whileHover={{ borderColor: '#7c3aed' }}
                                        />
                                    </motion.div>
                                </motion.div>

                                {/* Afternoon Rituals */}
                                <motion.div variants={fadeInUp}>
                                    <p className="font-semibold text-gray-800 mb-2">Afternoon Rituals</p>
                                    <motion.div
                                        className="bg-white rounded-2xl p-3 flex items-center gap-3"
                                        variants={fadeInRight}
                                    >
                                        <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                                            <span className="text-lg">🌿</span>
                                        </div>
                                        <div className="flex-1">
                                            <p className="font-medium text-gray-800 text-sm">Liver Cleanse</p>
                                            <div className="flex items-center gap-1 text-gray-400 text-xs">
                                                <Clock className="w-3 h-3" />
                                                <span>12:00 PM</span>
                                            </div>
                                        </div>
                                        <MoreVertical className="w-4 h-4 text-gray-400" />
                                        <motion.div
                                            className="w-5 h-5 rounded-full border-2 border-gray-300"
                                            whileHover={{ borderColor: '#7c3aed' }}
                                        />
                                    </motion.div>
                                </motion.div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* FAB */}
                    <motion.div
                        className="absolute bottom-6 right-4"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 1.2, type: 'spring', stiffness: 300 }}
                    >
                        <div className="w-12 h-12 bg-teal-500 rounded-2xl flex items-center justify-center shadow-lg">
                            <Plus className="w-6 h-6 text-white" />
                        </div>
                    </motion.div>
                </div>
            </div>
        </motion.div>
    );
};

// Community Screen Component
export const CommunityScreen: React.FC<{ className?: string }> = ({ className = '' }) => {
    const [isVisible, setIsVisible] = useState(false);
    const [animationKey, setAnimationKey] = useState(0);
    const [liked, setLiked] = useState(false);

    useEffect(() => {
        setIsVisible(true);
        const interval = setInterval(() => {
            setIsVisible(false);
            setLiked(false);
            setTimeout(() => {
                setAnimationKey(prev => prev + 1);
                setIsVisible(true);
            }, 300);
        }, 10000);
        return () => clearInterval(interval);
    }, []);

    // Auto-like after 3 seconds
    useEffect(() => {
        if (isVisible) {
            const timeout = setTimeout(() => setLiked(true), 3000);
            return () => clearTimeout(timeout);
        }
    }, [isVisible, animationKey]);

    return (
        <motion.div
            key={animationKey}
            className={`w-full max-w-[280px] md:max-w-[300px] ${className}`}
        >
            {/* Phone Frame */}
            <div className="app-mock relative bg-gray-900 rounded-[3rem] p-3 shadow-2xl max-h-[480px] md:max-h-[520px] lg:max-h-[550px]">
                {/* Notch */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-gray-900 rounded-b-2xl z-10" />

                {/* Screen */}
                <div className="bg-white rounded-[2.5rem] overflow-hidden aspect-[9/19.5] max-h-[420px] md:max-h-[460px] lg:max-h-[500px]">
                    {/* Status Bar */}
                    <div className="flex justify-between items-center px-6 pt-3 pb-1 text-xs text-gray-600">
                        <span className="font-medium">8:24</span>
                        <div className="flex items-center gap-1">
                            <div className="w-4 h-2 bg-gray-400 rounded-sm" />
                            <div className="w-4 h-2 bg-gray-400 rounded-sm" />
                            <div className="w-5 h-2.5 bg-gray-600 rounded-sm" />
                        </div>
                    </div>

                    <AnimatePresence mode="wait">
                        {isVisible && (
                            <motion.div
                                className="px-4 pb-16 space-y-3"
                                initial="hidden"
                                animate="visible"
                                variants={staggerContainer}
                            >
                                {/* Header */}
                                <motion.div
                                    className="flex items-center justify-between py-2"
                                    variants={fadeInUp}
                                >
                                    <Menu className="w-5 h-5 text-gray-600" />
                                    <span className="text-lg font-semibold text-gray-800">Community</span>
                                    <div className="flex items-center gap-2">
                                        <Bookmark className="w-5 h-5 text-gray-400" />
                                        <div className="w-8 h-8 rounded-full bg-teal-100 overflow-hidden">
                                            <div className="w-full h-full bg-gradient-to-br from-teal-300 to-teal-500" />
                                        </div>
                                    </div>
                                </motion.div>

                                {/* Post Input */}
                                <motion.div
                                    variants={scaleIn}
                                    className="bg-gray-50 rounded-full py-3 px-4 flex items-center gap-2 border border-gray-100"
                                >
                                    <div className="w-6 h-6 bg-teal-100 rounded flex items-center justify-center">
                                        <span className="text-xs">📝</span>
                                    </div>
                                    <span className="text-gray-400 text-sm flex-1">Share, Heal, Thrive!</span>
                                    <Send className="w-4 h-4 text-teal-500" />
                                </motion.div>

                                {/* Post 1 */}
                                <motion.div
                                    variants={fadeInUp}
                                    className="bg-gray-50 rounded-2xl p-3"
                                >
                                    <div className="flex items-start gap-2 mb-2">
                                        <div className="w-8 h-8 rounded-full bg-teal-500 flex items-center justify-center text-white text-xs font-bold">
                                            G
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-sm text-gray-800">Germán</span>
                                                <motion.button
                                                    className="text-xs text-teal-500 border border-teal-500 px-2 py-0.5 rounded-full"
                                                    whileHover={{ backgroundColor: '#0d9488', color: 'white' }}
                                                >
                                                    + Follow
                                                </motion.button>
                                            </div>
                                            <span className="text-[10px] text-gray-400">17 days ago</span>
                                        </div>
                                        <MoreVertical className="w-4 h-4 text-gray-400" />
                                    </div>

                                    {/* Tags */}
                                    <div className="flex gap-1 mb-2">
                                        <span className="text-[10px] text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">#Day6</span>
                                        <span className="text-[10px] text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">#VisionforaPurposefulFuture</span>
                                    </div>

                                    <p className="text-xs text-gray-700 mb-3">
                                        la salud es un regalo divino, consérvalo, celébralo y compártelo !!
                                    </p>

                                    {/* Post Actions */}
                                    <motion.div
                                        className="flex items-center gap-4"
                                        variants={staggerContainer}
                                    >
                                        <motion.button
                                            className="flex items-center gap-1"
                                            onClick={() => setLiked(!liked)}
                                            whileTap={{ scale: 1.3 }}
                                        >
                                            <Heart
                                                className={`w-4 h-4 transition-colors ${liked ? 'text-red-500 fill-red-500' : 'text-gray-400'
                                                    }`}
                                            />
                                            <span className="text-[10px] text-gray-500">{liked ? '2' : '1'}</span>
                                        </motion.button>
                                        <button className="flex items-center gap-1">
                                            <MessageCircle className="w-4 h-4 text-gray-400" />
                                        </button>
                                        <button className="flex items-center gap-1">
                                            <Share2 className="w-4 h-4 text-gray-400" />
                                        </button>
                                        <Bookmark className="w-4 h-4 text-gray-400 ml-auto" />
                                    </motion.div>
                                </motion.div>

                                {/* Post 2 */}
                                <motion.div
                                    variants={fadeInUp}
                                    className="bg-gray-50 rounded-2xl p-3"
                                >
                                    <div className="flex items-start gap-2 mb-2">
                                        <div className="w-8 h-8 rounded-full bg-teal-500 flex items-center justify-center text-white text-xs font-bold">
                                            G
                                        </div>
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-sm text-gray-800">Germán</span>
                                                <motion.button
                                                    className="text-xs text-teal-500 border border-teal-500 px-2 py-0.5 rounded-full"
                                                    whileHover={{ backgroundColor: '#0d9488', color: 'white' }}
                                                >
                                                    + Follow
                                                </motion.button>
                                            </div>
                                            <span className="text-[10px] text-gray-400">18 days ago</span>
                                        </div>
                                        <MoreVertical className="w-4 h-4 text-gray-400" />
                                    </div>

                                    {/* Tags */}
                                    <div className="flex gap-1 mb-2">
                                        <span className="text-[10px] text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">#Day5</span>
                                        <span className="text-[10px] text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">#WellnessisaTeamSport</span>
                                    </div>

                                    <p className="text-xs text-gray-700 mb-2 line-clamp-2">
                                        poder llegar a la edad adulta y tener energía te permitirá disfrutar tu familia y servir a los demás
                                    </p>
                                </motion.div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Bottom Navigation */}
                    <motion.div
                        className="absolute bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-4 py-2 flex items-center justify-around"
                        initial={{ y: 50, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.8 }}
                    >
                        {[
                            { icon: <Home className="w-5 h-5" />, label: 'Home', active: false },
                            { icon: <Grid className="w-5 h-5" />, label: 'Explore', active: false },
                            { icon: <div className="w-6 h-6 bg-gradient-to-br from-orange-400 to-pink-500 rounded-full" />, label: 'Welly', active: false },
                            { icon: <User className="w-5 h-5" />, label: 'Community', active: true },
                            { icon: <Book className="w-5 h-5" />, label: 'Library', active: false },
                        ].map((item, i) => (
                            <div
                                key={i}
                                className={`flex flex-col items-center ${item.active ? 'text-teal-500' : 'text-gray-400'
                                    }`}
                            >
                                {item.icon}
                                <span className="text-[8px] mt-0.5">{item.label}</span>
                            </div>
                        ))}
                    </motion.div>
                </div>
            </div>
        </motion.div>
    );
};

// Welly Chat Screen Component
export const WellyScreen: React.FC<{ className?: string }> = ({ className = '' }) => {
    const [stage, setStage] = useState<'intro' | 'chat'>('intro');
    const [animationKey, setAnimationKey] = useState(0);
    const [showTyping, setShowTyping] = useState(false);
    const [chatMessages, setChatMessages] = useState<number[]>([]);

    useEffect(() => {
        // Start with intro, then transition to chat
        setStage('intro');
        setChatMessages([]);
        setShowTyping(false);

        const introTimeout = setTimeout(() => {
            setStage('chat');
            // Show messages one by one
            setTimeout(() => setChatMessages([0]), 500);
            setTimeout(() => setShowTyping(true), 2000);
            setTimeout(() => {
                setShowTyping(false);
                setChatMessages([0, 1]);
            }, 3500);
        }, 3000);

        // Reset animation every 12 seconds
        const interval = setInterval(() => {
            setAnimationKey(prev => prev + 1);
            setStage('intro');
            setChatMessages([]);
            setShowTyping(false);

            setTimeout(() => {
                setStage('chat');
                setTimeout(() => setChatMessages([0]), 500);
                setTimeout(() => setShowTyping(true), 2000);
                setTimeout(() => {
                    setShowTyping(false);
                    setChatMessages([0, 1]);
                }, 3500);
            }, 3000);
        }, 12000);

        return () => {
            clearInterval(interval);
            clearTimeout(introTimeout);
        };
    }, []);

    return (
        <motion.div
            key={animationKey}
            className={`w-full max-w-[280px] md:max-w-[300px] ${className}`}
        >
            {/* Phone Frame */}
            <div className="app-mock relative bg-gray-900 rounded-[3rem] p-3 shadow-2xl">
                {/* Notch */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-gray-900 rounded-b-2xl z-10" />

                {/* Screen */}
                <div className="bg-gray-50 rounded-[2.5rem] overflow-hidden w-full relative" style={{ aspectRatio: '9/19.5' }}>
                    {/* Status Bar */}
                    <div className="flex justify-between items-center px-6 pt-3 pb-1 text-xs text-gray-600">
                        <span className="font-medium">8:19</span>
                        <div className="flex items-center gap-1">
                            <div className="w-4 h-2 bg-gray-400 rounded-sm" />
                            <div className="w-4 h-2 bg-gray-400 rounded-sm" />
                            <div className="w-5 h-2.5 bg-gray-600 rounded-sm" />
                        </div>
                    </div>

                    <AnimatePresence mode="wait">
                        {stage === 'intro' ? (
                            <motion.div
                                key="intro"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex flex-col items-center justify-center h-full px-6 pb-20"
                            >
                                {/* Animated Welly Character - like Fire from Inside Out */}
                                <motion.div
                                    initial={{ scale: 0, opacity: 0 }}
                                    animate={{
                                        scale: 1,
                                        opacity: 1,
                                        y: [0, -8, 0, -5, 0, -3, 0]
                                    }}
                                    transition={{
                                        scale: { delay: 0.3, type: 'spring', stiffness: 300, damping: 15 },
                                        y: { delay: 0.8, duration: 1.5, repeat: Infinity, repeatDelay: 0.5 }
                                    }}
                                    className="relative mb-6"
                                >
                                    {/* Flame effects on top */}
                                    <motion.div
                                        className="absolute -top-6 left-1/2 -translate-x-1/2 flex gap-1"
                                        animate={{ opacity: [0.7, 1, 0.7] }}
                                        transition={{ duration: 0.3, repeat: Infinity }}
                                    >
                                        <motion.div
                                            className="w-3 h-6 bg-gradient-to-t from-orange-500 to-yellow-300 rounded-full"
                                            animate={{
                                                height: [24, 16, 20, 14, 24],
                                                y: [0, 4, 2, 6, 0]
                                            }}
                                            transition={{ duration: 0.4, repeat: Infinity }}
                                        />
                                        <motion.div
                                            className="w-4 h-8 bg-gradient-to-t from-orange-600 via-orange-400 to-yellow-200 rounded-full"
                                            animate={{
                                                height: [32, 20, 28, 18, 32],
                                                y: [0, 6, 2, 8, 0]
                                            }}
                                            transition={{ duration: 0.35, repeat: Infinity }}
                                        />
                                        <motion.div
                                            className="w-3 h-6 bg-gradient-to-t from-pink-500 to-orange-300 rounded-full"
                                            animate={{
                                                height: [24, 14, 22, 12, 24],
                                                y: [0, 5, 3, 7, 0]
                                            }}
                                            transition={{ duration: 0.45, repeat: Infinity }}
                                        />
                                    </motion.div>

                                    {/* Main Welly Circle */}
                                    <motion.div
                                        className="w-20 h-20 bg-gradient-to-br from-orange-400 via-pink-500 to-pink-600 rounded-full flex items-center justify-center shadow-lg"
                                        animate={{
                                            rotate: [-2, 2, -2],
                                            scale: [1, 1.05, 1]
                                        }}
                                        transition={{
                                            duration: 0.5,
                                            repeat: Infinity,
                                            ease: "easeInOut"
                                        }}
                                    >
                                        {/* Eyes (excited/happy) */}
                                        <div className="flex gap-3">
                                            <motion.div
                                                className="w-3 h-3 bg-white rounded-full"
                                                animate={{ scale: [1, 1.2, 1] }}
                                                transition={{ duration: 0.3, repeat: Infinity, delay: 0.1 }}
                                            />
                                            <motion.div
                                                className="w-3 h-3 bg-white rounded-full"
                                                animate={{ scale: [1, 1.2, 1] }}
                                                transition={{ duration: 0.3, repeat: Infinity, delay: 0.2 }}
                                            />
                                        </div>
                                    </motion.div>

                                    {/* Sparkles around */}
                                    <motion.div
                                        className="absolute -top-2 -right-2 text-yellow-400"
                                        animate={{
                                            scale: [0, 1, 0],
                                            rotate: [0, 180, 360],
                                            opacity: [0, 1, 0]
                                        }}
                                        transition={{ duration: 1, repeat: Infinity, delay: 0.5 }}
                                    >
                                        ✨
                                    </motion.div>
                                    <motion.div
                                        className="absolute -bottom-1 -left-2 text-orange-400"
                                        animate={{
                                            scale: [0, 1, 0],
                                            rotate: [0, -180, -360],
                                            opacity: [0, 1, 0]
                                        }}
                                        transition={{ duration: 1.2, repeat: Infinity, delay: 0.8 }}
                                    >
                                        ✨
                                    </motion.div>
                                </motion.div>
                                <motion.h3
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.6 }}
                                    className="text-xl font-bold text-gray-800 mb-2"
                                >
                                    Hi! I'm Welly 👋
                                </motion.h3>
                                <motion.p
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.8 }}
                                    className="text-gray-500 text-sm"
                                >
                                    Your Wellness Coach
                                </motion.p>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="chat"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="flex flex-col h-full"
                            >
                                {/* Chat Header */}
                                <motion.div
                                    initial={{ opacity: 0, y: -20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="flex items-center justify-between px-4 py-2 border-b border-gray-100"
                                >
                                    <div className="flex items-center gap-1">
                                        <svg className="w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
                                        </svg>
                                        <svg className="w-4 h-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17" />
                                        </svg>
                                    </div>
                                    <span className="text-lg font-semibold text-gray-800">Welly</span>
                                    <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center">
                                        <svg className="w-4 h-4 text-teal-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <rect x="3" y="8" width="18" height="12" rx="2" />
                                            <circle cx="9" cy="14" r="1.5" fill="currentColor" />
                                            <circle cx="15" cy="14" r="1.5" fill="currentColor" />
                                        </svg>
                                    </div>
                                </motion.div>

                                {/* Messages */}
                                <div className="flex-1 px-3 py-2 space-y-3 overflow-hidden">
                                    {/* Welly's welcome message */}
                                    {chatMessages.includes(0) && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20, scale: 0.9 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            className="bg-gray-100 rounded-2xl rounded-tl-sm p-3 max-w-[90%]"
                                        >
                                            <p className="text-xs text-gray-700 leading-relaxed">
                                                <span className="font-semibold">Welcome, Wellness Seeker 🌿</span>
                                            </p>
                                            <p className="text-[10px] text-gray-600 mt-2 leading-relaxed">
                                                I'm Welly, your companion inside the Lifeline Wellness App. I'll help you explore the app, understand your assessments, and build your daily rituals.
                                            </p>
                                            <p className="text-[10px] text-gray-600 mt-2">
                                                Let's take the first step toward lasting health, together.
                                            </p>
                                        </motion.div>
                                    )}

                                    {/* Typing indicator */}
                                    {showTyping && (
                                        <motion.div
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            className="flex gap-1 pl-2"
                                        >
                                            {[0, 1, 2].map((i) => (
                                                <motion.div
                                                    key={i}
                                                    className="w-2 h-2 bg-gray-400 rounded-full"
                                                    animate={{ y: [0, -4, 0] }}
                                                    transition={{
                                                        duration: 0.6,
                                                        repeat: Infinity,
                                                        delay: i * 0.15
                                                    }}
                                                />
                                            ))}
                                        </motion.div>
                                    )}

                                    {/* User's message */}
                                    {chatMessages.includes(1) && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20, scale: 0.9 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            className="flex justify-end"
                                        >
                                            <div className="bg-teal-500 text-white rounded-2xl rounded-tr-sm px-4 py-2">
                                                <p className="text-xs font-medium">Hola</p>
                                            </div>
                                        </motion.div>
                                    )}

                                    {/* Welly's response */}
                                    {chatMessages.includes(1) && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20, scale: 0.9 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            transition={{ delay: 0.3 }}
                                            className="bg-gray-100 rounded-2xl rounded-tl-sm p-3 max-w-[90%]"
                                        >
                                            <p className="text-[10px] text-gray-700 leading-relaxed">
                                                ¡Hola! ¡Qué alegría verte por aquí! Soy Welly, tu asistente de bienestar. Estoy aquí para apoyarte en cada paso de tu camino hacia una vida más saludable. 💚
                                            </p>
                                        </motion.div>
                                    )}
                                </div>

                                {/* Input Bar */}
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.5 }}
                                    className="px-3 py-2 border-t border-gray-100"
                                >
                                    <div className="flex items-center gap-2 bg-gray-100 rounded-full px-3 py-2">
                                        <svg className="w-5 h-5 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                            <line x1="12" y1="19" x2="12" y2="23" />
                                            <line x1="8" y1="23" x2="16" y2="23" />
                                        </svg>
                                        <span className="text-gray-400 text-sm flex-1">Ask me anything...</span>
                                        <div className="w-8 h-8 bg-teal-500 rounded-full flex items-center justify-center">
                                            <Send className="w-4 h-4 text-white" />
                                        </div>
                                    </div>
                                </motion.div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Bottom Navigation - Always visible, absolutely positioned */}
                    <motion.div
                        className="absolute bottom-0 left-0 right-0 bg-gray-50 border-t border-gray-100 px-3 py-2 flex items-center justify-around"
                        initial={{ y: 50, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.8 }}
                    >
                        <div className="flex flex-col items-center text-gray-400">
                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                                <polyline points="9 22 9 12 15 12 15 22" />
                            </svg>
                            <span className="text-[9px] mt-1">Home</span>
                        </div>
                        <div className="flex flex-col items-center text-gray-400">
                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <rect x="3" y="3" width="7" height="7" rx="1" />
                                <rect x="14" y="3" width="7" height="7" rx="1" />
                                <rect x="3" y="14" width="7" height="7" rx="1" />
                                <rect x="14" y="14" width="7" height="7" rx="1" />
                            </svg>
                            <span className="text-[9px] mt-1">Explore</span>
                        </div>
                        <div className="flex flex-col items-center text-teal-500">
                            <div className="w-8 h-8 bg-gradient-to-br from-orange-400 to-pink-500 rounded-full" />
                            <span className="text-[9px] mt-1">Welly</span>
                        </div>
                        <div className="flex flex-col items-center text-gray-400">
                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <circle cx="12" cy="8" r="4" />
                                <path d="M4 20v-1a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v1" />
                                <circle cx="12" cy="4" r="1" fill="currentColor" />
                            </svg>
                            <span className="text-[9px] mt-1">Community</span>
                        </div>
                        <div className="flex flex-col items-center text-gray-400">
                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                <rect x="4" y="2" width="16" height="20" rx="2" />
                                <line x1="8" y1="6" x2="16" y2="6" />
                                <line x1="8" y1="10" x2="16" y2="10" />
                                <line x1="8" y1="14" x2="12" y2="14" />
                            </svg>
                            <span className="text-[9px] mt-1">Library</span>
                        </div>
                    </motion.div>
                </div>
            </div>
        </motion.div>
    );
};

// Import new screen components
import { HomeScreen } from './app-screens/HomeScreen';
import { WaterTrackerScreen } from './app-screens/WaterTrackerScreen';
import { WellnessJourneyScreen } from './app-screens/WellnessJourneyScreen';
import { MoodInsightsScreen } from './app-screens/MoodInsightsScreen';
import { MoodCheckinScreen } from './app-screens/MoodCheckinScreen';
import { JourneyTimelineScreen } from './app-screens/JourneyTimelineScreen';
import { MealPlanScreen } from './app-screens/MealPlanScreen';
import { StreakScreen } from './app-screens/StreakScreen';
import { PHTrackerScreen } from './app-screens/pHTrackerScreen';
import { RecipeDetailScreen } from './app-screens/RecipeDetailScreen';
import { FitcareReportScreen } from './app-screens/FitcareReportScreen';

// Phone Frame Wrapper Component
const PhoneFrame: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => {
    return (
        <div className={`app-mock relative bg-gray-900 rounded-[3rem] p-3 shadow-2xl ${className}`}>
            {/* Notch */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-gray-900 rounded-b-2xl z-10" />
            {/* Screen - fixed height based on width for consistent aspect ratio */}
            <div className="bg-gray-50 rounded-[2.5rem] overflow-hidden w-full" style={{ aspectRatio: '9/19.5' }}>
                <div className="w-full h-full overflow-hidden">
                    {children}
                </div>
            </div>
        </div>
    );
};

// Screen Cycler Component - cycles through multiple screens
const ScreenCycler: React.FC<{
    screens: Array<{ component: React.ReactNode; label: string; color: string }>;
    interval?: number;
}> = ({ screens, interval = 6000 }) => {
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentIndex((prev) => (prev + 1) % screens.length);
        }, interval);
        return () => clearInterval(timer);
    }, [screens.length, interval]);

    const currentScreen = screens[currentIndex];

    return (
        <div className="relative">
            {/* Label */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={currentScreen.label}
                    className="text-center mb-4"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                >
                    <span
                        className="text-sm font-semibold px-3 py-1 rounded-full"
                        style={{ backgroundColor: `${currentScreen.color}20`, color: currentScreen.color }}
                    >
                        {currentScreen.label}
                    </span>
                </motion.div>
            </AnimatePresence>

            {/* Phone with Screen */}
            <PhoneFrame className="w-full max-w-[280px] md:max-w-[300px]">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentIndex}
                        initial={{ opacity: 0, x: 50, filter: "blur(10px)" }}
                        animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                        exit={{ opacity: 0, x: -50, filter: "blur(10px)" }}
                        transition={{ duration: 0.5, ease: premiumEase }}
                        className="w-full h-full overflow-hidden"
                    >
                        {currentScreen.component}
                    </motion.div>
                </AnimatePresence>
            </PhoneFrame>

            {/* Indicators */}
            <div className="flex justify-center gap-2 mt-4">
                {screens.map((_, i) => (
                    <motion.div
                        key={i}
                        className={`w-2 h-2 rounded-full ${i === currentIndex ? 'bg-brand-primary' : 'bg-gray-300'}`}
                        animate={{ scale: i === currentIndex ? 1.2 : 1 }}
                    />
                ))}
            </div>
        </div>
    );
};

// Combined showcase component
export const AnimatedAppScreens: React.FC = () => {
    const leftScreens = [
        { component: <WaterTrackerScreen />, label: 'Hydration Tracking', color: '#14B8A6' },
        { component: <MoodCheckinScreen />, label: 'Mood Check-in', color: '#F59E0B' },
        { component: <PHTrackerScreen />, label: 'pH Monitoring', color: '#8B5CF6' },
        { component: <MoodInsightsScreen />, label: 'Mood Insights', color: '#5EAAA8' },
    ];

    const rightScreens = [
        { component: <StreakScreen />, label: 'Daily Streaks', color: '#EF4444' },
        { component: <JourneyTimelineScreen />, label: 'Your Journey', color: '#14B8A6' },
        { component: <MealPlanScreen />, label: 'Meal Plan', color: '#10B981' },
        { component: <FitcareReportScreen />, label: 'Fitcare Report', color: '#06B6D4' },
    ];

    return (
        <section className="py-20 px-4 bg-gradient-to-b from-brand-bg to-white dark:from-dark-bg dark:to-dark-bgSecondary overflow-hidden">
            <div className="max-w-6xl mx-auto">
                <MotionInView
                    className="text-center mb-12"
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                >
                    <span className="inline-block bg-brand-primary/10 text-brand-primary px-4 py-1 rounded-full text-sm font-semibold mb-4">
                        App Preview
                    </span>
                    <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                        Your Wellness Journey, <span className="text-brand-primary">In Your Pocket</span>
                    </h2>
                    <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                        Track your moods, hydration, nutrition, and progress with our beautifully designed app.
                    </p>
                </MotionInView>

                <div className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-16">
                    <MotionInView
                        initial={{ opacity: 0, x: -50 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8 }}
                        className="relative"
                    >
                        <ScreenCycler screens={leftScreens} interval={6000} />
                        {/* Decorative elements */}
                        <motion.div
                            className="absolute -top-4 -left-4 w-20 h-20 bg-amber-200/50 rounded-full blur-2xl"
                            animate={{ scale: [1, 1.2, 1] }}
                            transition={{ duration: 4, repeat: Infinity }}
                        />
                    </MotionInView>

                    <MotionInView
                        initial={{ opacity: 0, x: 50 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.8, delay: 0.2 }}
                        className="relative"
                    >
                        <ScreenCycler screens={rightScreens} interval={6000} />
                        {/* Decorative elements */}
                        <motion.div
                            className="absolute -bottom-4 -right-4 w-20 h-20 bg-purple-200/50 rounded-full blur-2xl"
                            animate={{ scale: [1, 1.2, 1] }}
                            transition={{ duration: 4, repeat: Infinity, delay: 2 }}
                        />
                    </MotionInView>
                </div>
            </div>
        </section>
    );
};

// Re-export all screen components for use elsewhere
export {
    HomeScreen,
    WaterTrackerScreen,
    WellnessJourneyScreen,
    MoodInsightsScreen,
    MoodCheckinScreen,
    JourneyTimelineScreen,
    MealPlanScreen,
    StreakScreen,
    PHTrackerScreen,
    RecipeDetailScreen,
    FitcareReportScreen,
    PhoneFrame,
    ScreenCycler,
};

export default AnimatedAppScreens;
