import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, Flame } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

// Mood data with emojis for simplicity
const moods = [
  { emoji: '😊', label: 'Happy', color: '#10B981' },
  { emoji: '😌', label: 'Calm', color: '#60A5FA' },
  { emoji: '😢', label: 'Sad', color: '#6B7280' },
  { emoji: '😴', label: 'Tired', color: '#8B5CF6' },
  { emoji: '😰', label: 'Anxious', color: '#F59E0B' },
  { emoji: '😤', label: 'Frustrated', color: '#EF4444' },
];

interface MoodCheckinScreenProps {
  className?: string;
}

export const MoodCheckinScreen: React.FC<MoodCheckinScreenProps> = ({ className = '' }) => {
  const [selectedMood, setSelectedMood] = useState(0);
  const [animationKey, setAnimationKey] = useState(0);

  useEffect(() => {
    // Cycle through moods automatically
    const moodInterval = setInterval(() => {
      setSelectedMood((prev) => (prev + 1) % moods.length);
    }, 2500);

    // Reset animation every 15 seconds
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
      setSelectedMood(0);
    }, 15000);

    return () => {
      clearInterval(moodInterval);
      clearInterval(resetInterval);
    };
  }, []);

  const currentMood = moods[selectedMood];

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gradient-to-b from-amber-50 via-orange-50 to-amber-100 flex flex-col overflow-hidden ${className}`}>
      {/* Status Bar */}
      <div className="flex justify-between items-center px-6 pt-3 pb-1 text-xs text-gray-600">
        <span className="font-medium">9:41</span>
        <div className="flex items-center gap-1">
          <div className="w-4 h-2 bg-gray-400 rounded-sm" />
          <div className="w-4 h-2 bg-gray-400 rounded-sm" />
          <div className="w-5 h-2.5 bg-gray-600 rounded-sm" />
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center px-4 py-2">
        <ChevronLeft className="w-5 h-5 text-gray-500" />
        <div className="flex-1 text-center">
          <span className="text-sm font-bold text-gray-800">Mood Check-in</span>
        </div>
        <div className="w-5" />
      </div>

      {/* Content */}
      <div className="px-4 py-2 flex-1 overflow-y-auto">
        {/* Greeting Header */}
        <motion.div
          className="text-center mb-4"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: premiumEase }}
        >
          <p className="font-bold text-gray-800 text-base">Good Evening, Eleen!</p>
          <p className="text-[11px] text-gray-500">How are you feeling today?</p>
        </motion.div>

        {/* Current Mood Display Card */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
        >
          <p className="text-xs text-gray-500 text-center mb-2">Current Mood</p>
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedMood}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center"
            >
              <span className="text-5xl mb-2">{currentMood.emoji}</span>
              <motion.span
                className="font-semibold text-lg"
                style={{ color: currentMood.color }}
              >
                {currentMood.label}
              </motion.span>
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* Emoji Grid */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-4"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <p className="text-xs text-gray-500 text-center mb-3">Tap to select your mood</p>
          <div className="grid grid-cols-6 gap-2">
            {moods.map((mood, i) => {
              const isSelected = i === selectedMood;
              return (
                <motion.button
                  key={i}
                  onClick={() => setSelectedMood(i)}
                  className={`w-full aspect-square rounded-xl flex items-center justify-center transition-all ${
                    isSelected
                      ? 'bg-amber-100 ring-2 ring-amber-400 shadow-md'
                      : 'bg-gray-50 hover:bg-gray-100'
                  }`}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 + i * 0.05 }}
                >
                  <span className={`text-2xl ${isSelected ? '' : 'opacity-70'}`}>
                    {mood.emoji}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </motion.div>

        {/* Stats row */}
        <motion.div
          className="flex justify-center gap-4 mb-4"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl shadow-sm">
            <div className="w-6 h-6 bg-amber-100 rounded-lg flex items-center justify-center">
              <span className="text-xs">📊</span>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-800">12</p>
              <p className="text-[8px] text-gray-400">Today's Logs</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl shadow-sm">
            <motion.div
              className="w-6 h-6 bg-orange-100 rounded-lg flex items-center justify-center"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <Flame className="w-3 h-3 text-orange-500" />
            </motion.div>
            <div>
              <p className="text-xs font-bold text-gray-800">5</p>
              <p className="text-[8px] text-gray-400">Day Streak</p>
            </div>
          </div>
        </motion.div>

        {/* Continue Button */}
        <motion.button
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="w-full py-3 rounded-2xl font-semibold text-sm shadow-lg text-white"
          style={{
            background: `linear-gradient(135deg, ${currentMood.color}, ${currentMood.color}CC)`,
          }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          Continue
        </motion.button>
      </div>
    </motion.div>
  );
};

export default MoodCheckinScreen;
