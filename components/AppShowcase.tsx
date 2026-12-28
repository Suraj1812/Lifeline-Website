import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MotionInView from './MotionInView';
import {
    ClipboardCheck, Utensils, Bot, CheckCircle, Users,
    MessageCircle, Trophy, Video, BarChart, Star
} from 'lucide-react';
import { APP_FEATURES } from '../constants';
import { AnimatedText, premiumEase } from './AnimatedText';
import {
    HomeScreen,
    WellnessJourneyScreen,
    WaterTrackerScreen,
    MoodInsightsScreen,
    MoodCheckinScreen,
    JourneyTimelineScreen,
    StreakScreen,
    PHTrackerScreen,
} from './app-screens';

const iconMap: { [key: string]: React.ReactNode } = {
    'clipboard-check': <ClipboardCheck aria-hidden="true" />,
    'utensils': <Utensils aria-hidden="true" />,
    'bot': <Bot aria-hidden="true" />,
    'check-circle': <CheckCircle aria-hidden="true" />,
    'users': <Users aria-hidden="true" />,
    'message-circle': <MessageCircle aria-hidden="true" />,
    'trophy': <Trophy aria-hidden="true" />,
    'video': <Video aria-hidden="true" />,
    'bar-chart': <BarChart aria-hidden="true" />,
};

// Screen data for cycling - enhanced with new high-impact screens
const showcaseScreens = [
    { id: 'water', component: WaterTrackerScreen, label: 'Hydration Tracking' },
    { id: 'mood', component: MoodCheckinScreen, label: 'Mood Check-in' },
    { id: 'streak', component: StreakScreen, label: 'Daily Streaks' },
    { id: 'pH', component: PHTrackerScreen, label: 'pH Monitoring' },
];

const AppShowcase: React.FC = () => {
    const [currentScreenIndex, setCurrentScreenIndex] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentScreenIndex((prev) => (prev + 1) % showcaseScreens.length);
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    const currentScreen = showcaseScreens[currentScreenIndex];
    const ScreenComponent = currentScreen.component;

    return (
        <section id="download" className="pocket">
            {/* Phone with cycling screens */}
            <div className="pocket-phone">
                <AnimatePresence mode="wait">
                    <motion.p
                        key={currentScreen.label}
                        className="pocket-label"
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                    >
                        {currentScreen.label}
                    </motion.p>
                </AnimatePresence>

                <div className="phone">
                    <div className="phone-screen">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={currentScreen.id}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.25 }}
                                className="h-full"
                            >
                                <ScreenComponent />
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </div>

                {/* Screen Indicators */}
                <div className="pocket-dots">
                    {showcaseScreens.map((screen, i) => (
                        <button
                            key={screen.id}
                            type="button"
                            aria-label={screen.label}
                            aria-current={i === currentScreenIndex}
                            onClick={() => setCurrentScreenIndex(i)}
                        />
                    ))}
                </div>

                <p className="pocket-note pocket-note--coach"><Bot aria-hidden="true" /><span><strong>Welly</strong> AI Coach</span></p>
                <p className="pocket-note pocket-note--points"><Trophy aria-hidden="true" /><strong>+50 pts</strong></p>
            </div>

            {/* Content */}
            <div className="pocket-words">
                <p className="kicker">Lifeline Wellness App</p>
                <h2 className="display"><AnimatedText text="Your 24/7 Wellness Companion" delay={0.1} /></h2>
                <MotionInView
                    as="p"
                    className="lede"
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3, duration: 0.9, ease: premiumEase }}
                >
                    Download the Lifeline Wellness App and get tools, guidance, and community support to keep your health journey on track.
                </MotionInView>

                <ul className="pocket-features">
                    {APP_FEATURES.slice(0, 6).map((feature) => (
                        <li key={feature.title}>
                            {iconMap[feature.icon]}
                            <h4>{feature.title}</h4>
                            <p>{feature.description}</p>
                        </li>
                    ))}
                </ul>

                <div className="pocket-get">
                    <a href="https://apps.apple.com/in/app/lifeline-wellness/id6741750886" target="_blank" rel="noopener noreferrer" className="btn store-btn">
                        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                        </svg>
                        <span><small>Download on the</small> App Store</span>
                    </a>
                    <a href="https://play.google.com/store/apps/details?id=com.wellm.lifeline" target="_blank" rel="noopener noreferrer" className="btn store-btn">
                        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 01-.61-.92V2.734a1 1 0 01.609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.198l2.807 1.626a1 1 0 010 1.73l-2.808 1.626L15.206 12l2.492-2.491zM5.864 2.658L16.802 8.99l-2.303 2.303-8.635-8.635z" />
                        </svg>
                        <span><small>GET IT ON</small> Google Play</span>
                    </a>
                </div>

                <p className="pocket-rating">
                    <span aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={18} fill="currentColor" />)}</span>
                    <span><strong>4.8</strong> rating <i>·</i> <strong>98%</strong> satisfaction</span>
                </p>
            </div>
        </section>
    );
};

export default AppShowcase;
