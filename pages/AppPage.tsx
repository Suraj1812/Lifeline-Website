import React, { useState, useEffect } from 'react';
import { APP_STORE_URL, GOOGLE_PLAY_URL } from "@/constants/appStoreLinks";
import { motion, AnimatePresence } from 'framer-motion';
import MotionInView from '../components/MotionInView';
import QRCode from 'react-qr-code';
import {
    Smartphone,
    CheckCircle,
    Utensils,
    Bot,
    Users,
    Trophy,
    Video,
    BarChart3,
    Download,
    ArrowRight,
    Star,
    TrendingUp,
    Heart,
    Quote
} from 'lucide-react';

// Custom Apple logo icon
const AppleIcon = () => (
    <svg viewBox="0 0 24 24" className="w-7 h-7" fill="currentColor">
        <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
    </svg>
);

// Custom Google Play Store icon
const GooglePlayIcon = () => (
    <svg viewBox="0 0 24 24" className="w-7 h-7" fill="currentColor">
        <path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 0 1 0 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.8 8.99l-2.302 2.302-8.634-8.634z"/>
    </svg>
);
import PageHero from '../components/PageHero';
import { AnimatedSection, AnimatedText, premiumEase } from '../components/AnimatedText';
import { APP_FEATURES } from '../constants';
import { useAppFeatures } from '@/contexts/SiteContentContext';
import SEOHead from '@/components/seo/SEOHead';
import {
    AnimatedAppScreens,
    WellyScreen,
    FeaturesShowcaseScreen,
    HomeScreen,
    WellnessJourneyScreen,
    WaterTrackerScreen,
    MoodInsightsScreen,
    JourneyTimelineScreen,
    MealPlanScreen,
    PhoneFrame,
} from '../components/AnimatedAppScreens';

// Mini Screen Components for Hero Section (sized for medium phone mockups)
// Enhanced with new high-impact designs matching the app screens

const MiniMoodScreen: React.FC = () => (
    <div className="h-full bg-gradient-to-b from-amber-50 via-orange-50 to-amber-100 flex flex-col">
        <div className="px-4 pt-3 flex justify-between text-[10px] text-gray-400">
            <span>9:41</span>
            <span>●●●</span>
        </div>
        <div className="px-4 py-2 text-center">
            <span className="font-bold text-gray-800 text-xs">Mood Check-in</span>
        </div>
        <div className="flex-1 px-4 pb-4 flex flex-col items-center justify-center">
            <p className="text-amber-500 font-semibold text-sm mb-3">How are you feeling?</p>
            {/* Current Mood Display */}
            <div className="bg-white rounded-2xl p-3 shadow-sm w-full mb-3">
                <p className="text-[10px] text-gray-400 text-center mb-1">Current Mood</p>
                <div className="flex flex-col items-center">
                    <span className="text-4xl mb-1">😊</span>
                    <span className="text-emerald-500 font-semibold text-sm">Happy</span>
                </div>
            </div>
            {/* Simple Emoji Row */}
            <div className="bg-white rounded-xl p-2 shadow-sm w-full mb-3">
                <div className="flex justify-around">
                    {['😊', '😌', '😢', '😴', '😰', '😤'].map((emoji, i) => (
                        <div
                            key={i}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center ${i === 0 ? 'bg-amber-100 ring-1 ring-amber-400' : 'bg-gray-50'}`}
                        >
                            <span className="text-lg">{emoji}</span>
                        </div>
                    ))}
                </div>
            </div>
            {/* Stats */}
            <div className="flex gap-3">
                <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg shadow-sm">
                    <span className="text-[10px]">📊</span>
                    <span className="text-[9px] font-bold text-gray-700">12</span>
                </div>
                <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-lg shadow-sm">
                    <span className="text-[10px]">🔥</span>
                    <span className="text-[9px] font-bold text-gray-700">5 days</span>
                </div>
            </div>
        </div>
    </div>
);

const MiniStreakScreen: React.FC = () => (
    <div className="h-full bg-gradient-to-b from-stone-900 via-stone-800 to-amber-900 flex flex-col">
        <div className="px-4 pt-3 flex justify-between text-[10px] text-stone-400">
            <span>9:41</span>
            <span>●●●</span>
        </div>
        <div className="px-4 py-2 text-center">
            <span className="font-bold text-amber-100 text-xs">Daily Streak</span>
        </div>
        <div className="flex-1 px-4 pb-4 flex flex-col items-center justify-center">
            {/* Fire animation placeholder */}
            <div className="relative mb-3">
                <div className="text-6xl animate-bounce">🔥</div>
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 text-2xl opacity-60 animate-pulse">✨</div>
            </div>
            <p className="text-4xl font-bold text-amber-400 mb-1">7</p>
            <p className="text-amber-200 text-sm font-medium mb-4">Day Streak!</p>
            {/* Week view */}
            <div className="flex gap-2 bg-black/30 rounded-xl p-2">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                        <span className="text-[8px] text-stone-400">{day}</span>
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center ${i < 5 ? 'bg-amber-500' : 'bg-stone-700'}`}>
                            {i < 5 && <span className="text-[8px]">🔥</span>}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const MiniPHScreen: React.FC = () => (
    <div className="h-full bg-gray-50 flex flex-col">
        <div className="px-4 pt-3 flex justify-between text-[10px] text-gray-400">
            <span>9:41</span>
            <span>●●●</span>
        </div>
        <div className="px-4 py-2 text-center">
            <span className="font-bold text-gray-800 text-xs">pH Tracker</span>
        </div>
        <div className="flex-1 px-4 pb-4 flex flex-col items-center justify-center">
            <div className="bg-white rounded-2xl p-4 shadow-sm w-full">
                <p className="text-gray-500 text-[10px] text-center mb-2">Today's Reading</p>
                <p className="text-4xl font-bold text-center text-purple-600 mb-1">7.0</p>
                <p className="text-center text-[10px] text-emerald-500 font-medium mb-3">Healthy Range</p>
                {/* Rainbow pH scale */}
                <div className="h-4 rounded-full overflow-hidden flex mb-2">
                    <div className="flex-1 bg-red-500" />
                    <div className="flex-1 bg-orange-500" />
                    <div className="flex-1 bg-yellow-400" />
                    <div className="flex-1 bg-green-400" />
                    <div className="flex-1 bg-emerald-500" />
                    <div className="flex-1 bg-teal-500" />
                    <div className="flex-1 bg-blue-500" />
                    <div className="flex-1 bg-indigo-500" />
                    <div className="flex-1 bg-purple-500" />
                </div>
                <div className="flex justify-between text-[8px] text-gray-400">
                    <span>Acidic</span>
                    <span>Neutral</span>
                    <span>Alkaline</span>
                </div>
            </div>
            <button className="mt-3 bg-purple-500 text-white px-4 py-2 rounded-xl text-[10px] font-medium">
                Add Reading
            </button>
        </div>
    </div>
);

const MiniWaterScreen: React.FC = () => (
    <div className="h-full bg-gray-50 flex flex-col">
        <div className="px-4 pt-3 flex justify-between text-[10px] text-gray-400">
            <span>9:41</span>
            <span>●●●</span>
        </div>
        <div className="px-4 py-2 text-center">
            <span className="font-bold text-gray-800 text-xs">Water Tracker</span>
        </div>
        <div className="flex-1 px-4 pb-4 flex flex-col items-center justify-center">
            <div className="bg-white rounded-2xl p-4 shadow-sm w-full mb-4">
                <p className="text-gray-500 text-[10px] mb-3 text-center">Today's Progress</p>
                <div className="w-24 h-24 mx-auto rounded-full bg-teal-50 flex items-center justify-center mb-3 relative overflow-hidden border-4 border-teal-100">
                    {/* Animated wave effect */}
                    <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-teal-500 to-teal-400">
                        <div className="absolute top-0 left-0 right-0 h-2 bg-teal-300 opacity-50" style={{
                            borderRadius: '100%',
                            transform: 'scaleX(1.5)',
                        }} />
                    </div>
                    <div className="relative z-10 text-center">
                        <span className="text-xl font-bold text-gray-800">1000</span>
                        <span className="text-[8px] text-teal-600 block">ml</span>
                    </div>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-teal-400 to-teal-500 rounded-full" style={{ width: '50%' }} />
                </div>
                <p className="text-center text-teal-500 text-[10px] font-medium mt-1">50% of 2000 ml</p>
            </div>
            <div className="w-14 h-14 bg-gradient-to-b from-teal-400 to-teal-500 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-lg">
                +
            </div>
        </div>
    </div>
);

const MiniWellnessScreen: React.FC = () => (
    <div className="h-full bg-gray-50 flex flex-col">
        <div className="px-4 pt-3 flex justify-between text-[10px] text-gray-400">
            <span>9:41</span>
            <span>●●●</span>
        </div>
        <div className="px-4 py-2 text-center">
            <span className="font-bold text-gray-800 text-xs">Wellness Journey</span>
        </div>
        <div className="flex-1 px-4 pb-4 flex flex-col gap-3">
            <div className="bg-white rounded-2xl p-3 shadow-sm flex-1">
                <p className="font-bold text-gray-700 text-[10px] mb-2">Score Trends</p>
                <div className="h-20 relative">
                    <svg className="w-full h-full" viewBox="0 0 100 50" preserveAspectRatio="none">
                        <polyline points="0,45 15,38 30,32 45,26 60,22 75,18 90,14 100,12" fill="none" stroke="#14B8A6" strokeWidth="2.5" strokeLinecap="round" />
                        <polyline points="0,38 15,32 30,28 45,22 60,18 75,14 90,12 100,10" fill="none" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
                    </svg>
                </div>
                <div className="flex gap-4 mt-2">
                    <div className="flex items-center gap-1">
                        <div className="w-2 h-2 rounded-full bg-teal-500" />
                        <span className="text-[8px] text-gray-500">Habit</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <div className="w-2 h-2 rounded-full bg-emerald-400" />
                        <span className="text-[8px] text-gray-500">Health</span>
                    </div>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded-2xl p-3 shadow-sm text-center">
                    <p className="text-teal-600 font-bold text-lg">62</p>
                    <p className="text-gray-400 text-[9px]">Habit Score</p>
                </div>
                <div className="bg-white rounded-2xl p-3 shadow-sm text-center">
                    <p className="text-emerald-500 font-bold text-lg">84</p>
                    <p className="text-gray-400 text-[9px]">Health Score</p>
                </div>
            </div>
        </div>
    </div>
);

const MiniMealScreen: React.FC = () => (
    <div className="h-full bg-gray-50 flex flex-col">
        <div className="px-4 pt-3 flex justify-between text-[10px] text-gray-400">
            <span>9:41</span>
            <span>●●●</span>
        </div>
        <div className="px-4 py-2 text-center">
            <span className="font-bold text-gray-800 text-xs">Meal Plan</span>
        </div>
        <div className="flex-1 px-4 pb-4">
            <div className="flex gap-1.5 mb-3 text-[8px]">
                <span className="bg-teal-500 text-white px-2 py-1 rounded-md font-medium">1190 cal</span>
                <span className="bg-gray-200 px-2 py-1 rounded-md">48g P</span>
                <span className="bg-gray-200 px-2 py-1 rounded-md">142g C</span>
            </div>
            <div className="space-y-2">
                {[
                    { meal: 'Avocado Toast', cal: '320 cal', color: 'bg-green-100' },
                    { meal: 'Asian Salad', cal: '280 cal', color: 'bg-orange-100' },
                    { meal: 'Chickpea Curry', cal: '420 cal', color: 'bg-yellow-100' },
                ].map((item, i) => (
                    <div key={i} className="bg-white rounded-xl p-2.5 shadow-sm flex items-center gap-3">
                        <div className={`w-10 h-10 ${item.color} rounded-lg`} />
                        <div className="flex-1">
                            <span className="text-gray-700 text-[10px] font-medium block">{item.meal}</span>
                            <span className="text-gray-400 text-[9px]">{item.cal}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const MiniJourneyScreen: React.FC = () => (
    <div className="h-full bg-gray-50 flex flex-col">
        <div className="px-4 pt-3 flex justify-between text-[10px] text-gray-400">
            <span>9:41</span>
            <span>●●●</span>
        </div>
        <div className="px-4 py-2 text-center">
            <span className="font-bold text-gray-800 text-xs">Journey Timeline</span>
        </div>
        <div className="flex-1 px-4 pb-4">
            <div className="space-y-3">
                {[
                    { time: '8:00 AM', text: 'Morning Ritual', done: true },
                    { time: '12:30 PM', text: 'Logged Lunch', done: true },
                    { time: '3:00 PM', text: 'Water Goal 50%', done: true },
                    { time: '6:00 PM', text: 'Evening Walk', done: false },
                ].map((item, i) => (
                    <div key={i} className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center ${item.done ? 'bg-teal-500' : 'bg-gray-200'}`}>
                            {item.done && <span className="text-white text-[8px]">✓</span>}
                        </div>
                        <div className="flex-1 bg-white rounded-xl p-2.5 shadow-sm">
                            <p className="text-gray-400 text-[9px]">{item.time}</p>
                            <p className={`text-[10px] font-medium ${item.done ? 'text-gray-700' : 'text-gray-400'}`}>{item.text}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </div>
);

const MiniHomeScreen: React.FC = () => (
    <div className="h-full bg-gray-50 flex flex-col">
        <div className="px-4 pt-3 flex justify-between text-[10px] text-gray-400">
            <span>9:41</span>
            <span>●●●</span>
        </div>
        <div className="px-4 py-2 flex justify-between items-center">
            <span className="text-gray-400 text-base">☰</span>
            <div className="w-7 h-7 bg-teal-100 rounded-full" />
        </div>
        <div className="flex-1 px-4 pb-4">
            <p className="font-bold text-gray-800 text-xs mb-2">Our Experts</p>
            <div className="flex gap-2 mb-4">
                <div className="w-14 h-10 bg-yellow-100 rounded-xl" />
                <div className="w-14 h-10 bg-blue-100 rounded-xl" />
            </div>
            <p className="font-bold text-gray-800 text-xs mb-2">Wellness Tracker</p>
            <div className="grid grid-cols-2 gap-2">
                <div className="bg-amber-50 rounded-xl p-2.5"><span className="text-[10px] font-medium text-gray-600">Rituals</span></div>
                <div className="bg-purple-50 rounded-xl p-2.5"><span className="text-[10px] font-medium text-gray-600">Mood</span></div>
                <div className="bg-cyan-50 rounded-xl p-2.5"><span className="text-[10px] font-medium text-gray-600">Hydration</span></div>
                <div className="bg-emerald-50 rounded-xl p-2.5"><span className="text-[10px] font-medium text-gray-600">pH Level</span></div>
            </div>
        </div>
    </div>
);

// Hero Phone Mockups Component with 3 floating phones
const HeroPhoneMockups: React.FC = () => {
    const [leftIndex, setLeftIndex] = useState(0);
    const [centerIndex, setCenterIndex] = useState(0);
    const [rightIndex, setRightIndex] = useState(0);

    // Enhanced with new high-impact screens
    const leftScreens = [MiniMoodScreen, MiniPHScreen];
    const centerScreens = [MiniWaterScreen, MiniWellnessScreen];
    const rightScreens = [MiniStreakScreen, MiniMealScreen];

    useEffect(() => {
        const leftInterval = setInterval(() => {
            setLeftIndex((prev) => (prev + 1) % leftScreens.length);
        }, 6000);
        const centerInterval = setInterval(() => {
            setCenterIndex((prev) => (prev + 1) % centerScreens.length);
        }, 5000);
        const rightInterval = setInterval(() => {
            setRightIndex((prev) => (prev + 1) % rightScreens.length);
        }, 5500);

        return () => {
            clearInterval(leftInterval);
            clearInterval(centerInterval);
            clearInterval(rightInterval);
        };
    }, []);

    const LeftScreen = leftScreens[leftIndex];
    const CenterScreen = centerScreens[centerIndex];
    const RightScreen = rightScreens[rightIndex];

    return (
        <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3, ease: premiumEase }}
            className="relative flex justify-center items-center"
        >
            {/* Ambient glow effect */}
            <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-[300px] h-[300px] md:w-[400px] md:h-[400px] bg-white/10 rounded-full blur-3xl" />
            </div>

            {/* Three phones in a row with overlap */}
            <div className="app-mock relative flex items-end justify-center">
                {/* Left Phone */}
                <motion.div
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0, y: [0, -6, 0] }}
                    transition={{
                        opacity: { duration: 0.6, delay: 0.4 },
                        x: { duration: 0.6, delay: 0.4 },
                        y: { duration: 4, repeat: Infinity, ease: "easeInOut" }
                    }}
                    className="relative z-[1] w-[130px] md:w-[150px] lg:w-[170px] -mr-8 md:-mr-12"
                    style={{ transform: 'rotate(-8deg) translateY(24px)' }}
                >
                    <div data-no-crawl className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-[1.75rem] p-1.5 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)]">
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-2.5 bg-gray-900 rounded-b-lg z-10" />
                        <div className="bg-gray-50 rounded-[1.5rem] overflow-hidden aspect-[9/19]">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={leftIndex}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.4 }}
                                    className="h-full"
                                >
                                    <LeftScreen />
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                </motion.div>

                {/* Center Phone - Main (elevated) */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: [0, -10, 0] }}
                    transition={{
                        opacity: { duration: 0.6, delay: 0.2 },
                        y: { duration: 4, repeat: Infinity, ease: "easeInOut", delay: 0.5 }
                    }}
                    className="relative z-10 w-[170px] md:w-[200px] lg:w-[230px]"
                >
                    <div data-no-crawl className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-[2.25rem] p-2.5 shadow-[0_35px_60px_-15px_rgba(0,0,0,0.6)]">
                        {/* Subtle shine effect on frame */}
                        <div className="absolute inset-0 rounded-[2.25rem] bg-gradient-to-tr from-white/10 to-transparent pointer-events-none" />
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-16 h-4 bg-gray-900 rounded-b-xl z-10" />
                        <div className="bg-gray-50 rounded-[1.75rem] overflow-hidden aspect-[9/19.5]">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={centerIndex}
                                    initial={{ opacity: 0, scale: 0.98 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.98 }}
                                    transition={{ duration: 0.5, ease: premiumEase }}
                                    className="h-full"
                                >
                                    <CenterScreen />
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                    {/* Screen indicators */}
                    <div className="flex justify-center gap-2 mt-4">
                        {centerScreens.map((_, i) => (
                            <motion.div
                                key={i}
                                className={`w-2 h-2 rounded-full transition-all duration-300 ${i === centerIndex ? 'bg-white scale-125' : 'bg-white/40'}`}
                            />
                        ))}
                    </div>
                </motion.div>

                {/* Right Phone */}
                <motion.div
                    initial={{ opacity: 0, x: 30 }}
                    animate={{ opacity: 1, x: 0, y: [0, -6, 0] }}
                    transition={{
                        opacity: { duration: 0.6, delay: 0.4 },
                        x: { duration: 0.6, delay: 0.4 },
                        y: { duration: 4, repeat: Infinity, ease: "easeInOut", delay: 1 }
                    }}
                    className="relative z-[1] w-[130px] md:w-[150px] lg:w-[170px] -ml-8 md:-ml-12"
                    style={{ transform: 'rotate(8deg) translateY(24px)' }}
                >
                    <div data-no-crawl className="relative bg-gradient-to-b from-gray-800 to-gray-900 rounded-[1.75rem] p-1.5 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.5)]">
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-2.5 bg-gray-900 rounded-b-lg z-10" />
                        <div className="bg-gray-50 rounded-[1.5rem] overflow-hidden aspect-[9/19]">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={rightIndex}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.4 }}
                                    className="h-full"
                                >
                                    <RightScreen />
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                </motion.div>
            </div>

            {/* Subtle reflection/shadow beneath phones */}
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[280px] md:w-[350px] h-6 bg-black/20 rounded-full blur-xl" />
        </motion.div>
    );
};

const iconMap: Record<string, React.ReactNode> = {
    'clipboard-check': <CheckCircle className="w-6 h-6" />,
    'utensils': <Utensils className="w-6 h-6" />,
    'bot': <Bot className="w-6 h-6" />,
    'check-circle': <CheckCircle className="w-6 h-6" />,
    'users': <Users className="w-6 h-6" />,
    'message-circle': <Users className="w-6 h-6" />,
    'trophy': <Trophy className="w-6 h-6" />,
    'video': <Video className="w-6 h-6" />,
    'bar-chart': <BarChart3 className="w-6 h-6" />,
};

const APP_STATS = [
    { value: '4.8', label: 'App Rating', icon: <Star className="w-5 h-5" fill="currentColor" /> },
    { value: '98%', label: 'User Satisfaction', icon: <Heart className="w-5 h-5" fill="currentColor" /> },
    { value: '24/7', label: 'AI Support', icon: <Bot className="w-5 h-5" /> },
];

const APP_TESTIMONIALS = [
    {
        name: "Priya M.",
        role: "SYH Participant",
        text: "The Welly AI coach is amazing! It's like having a wellness expert in my pocket. The reminders keep me on track.",
        rating: 5,
    },
    {
        name: "James R.",
        role: "TYH at home Graduate",
        text: "The meal planner feature changed everything. Personalized plant-based recipes that actually taste great!",
        rating: 5,
    },
    {
        name: "Sunita K.",
        role: "KYH Participant",
        text: "Being able to track my progress and see my health scores improve week by week is incredibly motivating.",
        rating: 5,
    },
];

const AppPage: React.FC = () => {
    // Use dynamic content from Firestore with fallback to constants
    const { features: dynamicFeatures, loading } = useAppFeatures();

    const appFeatures = React.useMemo(() => {
        if (dynamicFeatures && dynamicFeatures.length > 0) {
            return dynamicFeatures.filter(f => f.isActive);
        }
        return APP_FEATURES;
    }, [dynamicFeatures]);

    return (
        <div className="app-page min-h-screen bg-brand-bg dark:bg-dark-bg">
            <SEOHead pathname="/app" />
            {/* Hero Section with App Preview */}
            <section className="relative min-h-[90vh] bg-gradient-to-br from-brand-primary via-brand-primary/90 to-brand-accent overflow-hidden">
                {/* Background Pattern */}
                <div className="absolute inset-0 opacity-10">
                    <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '40px 40px' }} />
                </div>

                <div className="relative max-w-7xl mx-auto px-5 pt-32 pb-20">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                        {/* Text Content */}
                        <motion.div
                            initial={{ opacity: 0, x: -50 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.8, ease: premiumEase }}
                        >
                            <span className="inline-block bg-white/20 text-white px-4 py-2 rounded-full text-sm font-semibold mb-6">
                                Your Wellness Companion
                            </span>
                            <h1 className="text-4xl md:text-5xl lg:text-6xl font-serif font-bold text-white mb-6 leading-tight">
                                Transform Your Health, <span className="text-brand-accent">One Tap at a Time</span>
                            </h1>
                            <p className="text-lg text-white/80 mb-8 max-w-lg">
                                The Lifeline Wellness App brings the full power of our programs to your pocket—with AI coaching, meal planning, progress tracking, and 24/7 support.
                            </p>

                            {/* Download Buttons */}
                            <div className="flex flex-wrap gap-4 mb-10">
                                <motion.a
                                    href={APP_STORE_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    className="inline-flex items-center gap-3 bg-white text-brand-text px-5 py-3 rounded-xl font-semibold shadow-lg"
                                >
                                    <AppleIcon />
                                    <div className="text-left">
                                        <p className="text-xs text-brand-textLight">Download on the</p>
                                        <p className="font-bold">App Store</p>
                                    </div>
                                </motion.a>
                                <motion.a
                                    href={GOOGLE_PLAY_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    className="inline-flex items-center gap-3 bg-white text-brand-text px-5 py-3 rounded-xl font-semibold shadow-lg"
                                >
                                    <GooglePlayIcon />
                                    <div className="text-left">
                                        <p className="text-xs text-brand-textLight">Get it on</p>
                                        <p className="font-bold">Google Play</p>
                                    </div>
                                </motion.a>
                            </div>

                            {/* QR Code Section */}
                            <div className="flex items-center gap-4 bg-white/10 backdrop-blur-sm rounded-2xl p-4 max-w-xs">
                                <div className="bg-white p-2 rounded-xl">
                                    <QRCode
                                        value="https://onelink.to/9nwhss"
                                        size={80}
                                        level="M"
                                    />
                                </div>
                                <div>
                                    <p className="text-white font-semibold text-sm">Scan to Download</p>
                                    <p className="text-white/70 text-xs">Works on iOS & Android</p>
                                </div>
                            </div>

                            {/* Stats */}
                            <div className="grid grid-cols-3 gap-4">
                                {APP_STATS.map((stat, idx) => (
                                    <motion.div
                                        key={idx}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.5 + idx * 0.1 }}
                                        className="text-center"
                                    >
                                        <div className="text-brand-accent mb-1">{stat.icon}</div>
                                        <p className="text-2xl font-bold text-white">{stat.value}</p>
                                        <p className="text-xs text-white/60">{stat.label}</p>
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>

                        {/* Phone Mockups - 3 Floating Phones with Cycling Screens */}
                        <HeroPhoneMockups />
                    </div>
                </div>
            </section>

            {/* App Testimonials */}
            <section data-no-crawl className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-12">
                        <span className="inline-block bg-brand-primary/10 text-brand-primary px-4 py-1 rounded-full text-sm font-semibold mb-4">
                            User Love
                        </span>
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            What Our Users Say
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Real feedback from people transforming their health with the Lifeline App
                        </p>
                    </AnimatedSection>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {APP_TESTIMONIALS.map((testimonial, idx) => (
                            <MotionInView
                                key={idx}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.1 }}
                                className="bg-brand-bg dark:bg-dark-bg p-6 rounded-3xl border border-brand-text/5 dark:border-dark-border"
                            >
                                <Quote className="w-8 h-8 text-brand-primary/20 mb-4" />
                                <p className="text-brand-text dark:text-dark-text mb-4">
                                    "{testimonial.text}"
                                </p>
                                <div className="flex gap-1 mb-4">
                                    {[...Array(testimonial.rating)].map((_, i) => (
                                        <Star key={i} size={14} className="text-brand-secondary fill-brand-secondary" />
                                    ))}
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-brand-primaryLight rounded-full flex items-center justify-center">
                                        <Users className="w-5 h-5 text-brand-primary" />
                                    </div>
                                    <div>
                                        <p className="font-semibold text-brand-text dark:text-dark-text">{testimonial.name}</p>
                                        <p className="text-sm text-brand-textLight dark:text-dark-textLight">{testimonial.role}</p>
                                    </div>
                                </div>
                            </MotionInView>
                        ))}
                    </div>
                </div>
            </section>

            {/* Animated App Screens Showcase */}
            <AnimatedAppScreens />

            {/* App Experience Showcase */}
            <section className="py-20 px-4 bg-gradient-to-br from-brand-bg via-white to-brand-primaryLight/20 dark:from-dark-bg dark:via-dark-bgSecondary dark:to-dark-bg">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                        <MotionInView
                            initial={{ opacity: 0, x: -50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                        >
                            <span className="inline-block bg-brand-primary/10 text-brand-primary dark:bg-dark-primaryLight dark:text-dark-primary px-4 py-2 rounded-full text-sm font-semibold mb-4">
                                Complete Experience
                            </span>
                            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                                <AnimatedText text="Your Wellness Journey, Beautifully Designed" highlightWords={['Beautifully']} />
                            </h2>
                            <p className="text-brand-textLight dark:text-dark-textLight mb-6">
                                From tracking your daily moods to completing wellness programs, every feature is crafted to make your journey enjoyable and effective.
                            </p>

                            <div className="space-y-4">
                                {[
                                    { title: 'Home Dashboard', desc: 'Your wellness score, rituals, and quick actions at a glance', icon: '🏠' },
                                    { title: 'Mood Tracking', desc: 'Track how you feel with our fun panda mood selector', icon: '🐼' },
                                    { title: 'Program Journey', desc: 'Follow structured programs with daily milestones', icon: '🔥' },
                                ].map((feature, i) => (
                                    <MotionInView
                                        key={i}
                                        initial={{ opacity: 0, x: -20 }}
                                        whileInView={{ opacity: 1, x: 0 }}
                                        transition={{ delay: i * 0.1 }}
                                        className="flex items-start gap-4 p-4 bg-white dark:bg-dark-bg rounded-xl border border-brand-text/5 dark:border-dark-border"
                                    >
                                        <span className="text-2xl">{feature.icon}</span>
                                        <div>
                                            <h4 className="font-bold text-brand-text dark:text-dark-text">{feature.title}</h4>
                                            <p className="text-sm text-brand-textLight dark:text-dark-textLight">{feature.desc}</p>
                                        </div>
                                    </MotionInView>
                                ))}
                            </div>
                        </MotionInView>

                        <MotionInView
                            initial={{ opacity: 0, x: 50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            className="relative flex justify-center"
                        >
                            <FeaturesShowcaseScreen />
                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* Features Grid */}
            <section className="py-24 px-4">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Everything You Need to Transform" highlightWords={['Transform']} />
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
                            Powerful features designed to support every step of your wellness journey.
                        </p>
                    </AnimatedSection>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {appFeatures.map((feature, idx) => (
                            <MotionInView
                                key={idx}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.08, duration: 0.6, ease: premiumEase }}
                                whileHover={{ y: -8, boxShadow: '0 25px 50px -12px rgba(0,0,0,0.1)' }}
                                className="bg-white dark:bg-dark-bgSecondary p-6 rounded-3xl border border-brand-text/5 dark:border-dark-border"
                            >
                                <motion.div
                                    whileHover={{ scale: 1.1, rotate: 5 }}
                                    className="w-12 h-12 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-xl flex items-center justify-center mb-4 text-brand-primary"
                                >
                                    {iconMap[feature.icon] || <Smartphone className="w-6 h-6" />}
                                </motion.div>
                                <h3 className="text-lg font-bold text-brand-text dark:text-dark-text mb-2">
                                    {feature.title}
                                </h3>
                                <p className="text-brand-textLight dark:text-dark-textLight text-sm">
                                    {feature.description}
                                </p>
                            </MotionInView>
                        ))}
                    </div>
                </div>
            </section>

            {/* Welly Section */}
            <section className="py-20 px-4 bg-gradient-to-br from-brand-primary to-brand-accent">
                <div className="max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                        <MotionInView
                            initial={{ opacity: 0, x: -50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                        >
                            <span className="inline-block bg-white/20 text-white px-4 py-2 rounded-full text-sm font-semibold mb-4">
                                Meet Your AI Coach
                            </span>
                            <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-6">
                                Welly is Always There for You
                            </h2>
                            <p className="text-white/80 mb-6 leading-relaxed">
                                Welly is your pocket companion for everything health. Ask questions, track progress,
                                get reminders, or simply talk through challenges. Welly keeps you accountable,
                                answers instantly, and even celebrates your wins.
                            </p>
                            <ul className="space-y-3 mb-8">
                                {[
                                    'Daily check-ins and reminders',
                                    'Instant answers to health questions',
                                    'Progress tracking and celebrations',
                                    'Available 24/7',
                                ].map((item, idx) => (
                                    <MotionInView
                                        as="li"
                                        key={idx}
                                        initial={{ opacity: 0, x: -20 }}
                                        whileInView={{ opacity: 1, x: 0 }}
                                        transition={{ delay: idx * 0.1 }}
                                        className="flex items-center gap-3 text-white"
                                    >
                                        <CheckCircle className="w-5 h-5 flex-shrink-0" />
                                        {item}
                                    </MotionInView>
                                ))}
                            </ul>
                        </MotionInView>

                        <MotionInView
                            initial={{ opacity: 0, x: 50 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            className="relative flex justify-center"
                        >
                            <WellyScreen />
                        </MotionInView>
                    </div>
                </div>
            </section>

            {/* How to Get Started */}
            <section className="py-24 px-4 bg-white dark:bg-dark-bgSecondary">
                <div className="max-w-6xl mx-auto">
                    <AnimatedSection className="text-center mb-16">
                        <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text">
                            Get Started in Minutes
                        </h2>
                    </AnimatedSection>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {[
                            { step: 1, title: 'Download & Register', description: 'Create your profile and complete your baseline health assessment.' },
                            { step: 2, title: 'Pick Your Program', description: 'Choose the plan that matches your current goal—Detox, Transform, or Sustain.' },
                            { step: 3, title: 'Start Your Journey', description: 'Follow daily plans, get support, and track your progress.' },
                        ].map((item, idx) => (
                            <MotionInView
                                key={idx}
                                initial={{ opacity: 0, y: 30 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.15 }}
                                className="text-center"
                            >
                                <motion.div
                                    whileHover={{ scale: 1.1 }}
                                    className="w-16 h-16 mx-auto mb-4 bg-brand-primary text-white rounded-2xl flex items-center justify-center text-2xl font-bold shadow-lg"
                                >
                                    {item.step}
                                </motion.div>
                                <h3 className="font-bold text-lg text-brand-text dark:text-dark-text mb-2">{item.title}</h3>
                                <p className="text-brand-textLight dark:text-dark-textLight">{item.description}</p>
                            </MotionInView>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA */}
            <section className="py-16 px-4 bg-brand-primary">
                <div className="max-w-4xl mx-auto text-center">
                    <h2 className="text-3xl font-serif font-bold text-white mb-4">
                        Download the Lifeline Wellness App
                    </h2>
                    <p className="text-white/80 mb-8">
                        Start exploring for free. Your transformation is one tap away.
                    </p>
                    <motion.a
                        href="https://onelink.to/9nwhss"
                        target="_blank"
                        rel="noopener noreferrer"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="inline-flex items-center gap-2 bg-white text-brand-primary px-8 py-4 rounded-full font-semibold shadow-lg"
                    >
                        <Download className="w-5 h-5" />
                        Download Now
                    </motion.a>
                </div>
            </section>
        </div>
    );
};

export default AppPage;
