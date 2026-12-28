import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Bell, TrendingUp, CheckCircle } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface PHTrackerScreenProps {
  className?: string;
}

const phColors = [
  '#FF0000', // 2 - Very Acidic
  '#FF4500', // 3
  '#FF8C00', // 4
  '#FFD700', // 5
  '#FFFF00', // 6
  '#9ACD32', // 7 - Neutral
  '#32CD32', // 8
  '#00CED1', // 9
  '#1E90FF', // 10
  '#4169E1', // 11
  '#8A2BE2', // 12
  '#9400D3', // 13
  '#8B008B', // 14 - Very Alkaline
];

export const PHTrackerScreen: React.FC<PHTrackerScreenProps> = ({ className = '' }) => {
  const [currentPH, setCurrentPH] = useState(7.2);
  const [animationKey, setAnimationKey] = useState(0);
  const [showBadge, setShowBadge] = useState(false);

  useEffect(() => {
    // Animate pH value
    const phInterval = setInterval(() => {
      setCurrentPH((prev) => {
        const newPH = prev + 0.2;
        if (newPH > 7.8) return 6.8;
        return newPH;
      });
    }, 3000);

    // Show badge after animation
    const badgeTimeout = setTimeout(() => setShowBadge(true), 1500);

    // Reset animation periodically
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
      setCurrentPH(7.2);
      setShowBadge(false);
      setTimeout(() => setShowBadge(true), 1500);
    }, 18000);

    return () => {
      clearInterval(phInterval);
      clearInterval(resetInterval);
      clearTimeout(badgeTimeout);
    };
  }, [animationKey]);

  const getPhStatus = (ph: number) => {
    if (ph >= 7.0 && ph <= 7.6) return { label: 'Optimal', color: '#10B981', icon: '✓' };
    if (ph > 7.6 && ph <= 8.0) return { label: 'Alkaline', color: '#3B82F6', icon: '↑' };
    if (ph >= 6.5 && ph < 7.0) return { label: 'Slightly Acidic', color: '#F59E0B', icon: '↓' };
    return { label: 'Review Needed', color: '#EF4444', icon: '!' };
  };

  const status = getPhStatus(currentPH);
  const sliderPosition = ((currentPH - 2) / 12) * 100;

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gradient-to-b from-gray-50 to-emerald-50 flex flex-col overflow-hidden ${className}`}>
      {/* Status Bar */}
      <div className="flex justify-between items-center px-6 pt-3 pb-1 text-xs text-gray-600">
        <span className="font-medium">9:41</span>
        <div className="flex items-center gap-1">
          <div className="w-4 h-2 bg-gray-400 rounded-sm" />
          <div className="w-4 h-2 bg-gray-400 rounded-sm" />
          <div className="w-5 h-2.5 bg-gray-600 rounded-sm" />
        </div>
      </div>

      {/* Content */}
      <div className="px-4 py-4 flex-1 overflow-y-auto">
        {/* Header */}
        <motion.div
          className="flex items-center justify-between mb-6"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div>
            <p className="font-bold text-gray-800 text-lg">pH Tracker</p>
            <p className="text-xs text-gray-500">Monitor your body's pH balance</p>
          </div>
          <motion.div
            className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center"
            whileHover={{ rotate: 10 }}
          >
            <Activity className="w-5 h-5 text-emerald-500" />
          </motion.div>
        </motion.div>

        {/* Current pH Display */}
        <motion.div
          className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 mb-6"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
        >
          <div className="text-center mb-6">
            <p className="text-xs text-gray-500 mb-2">Current pH Level</p>
            <motion.div
              className="flex items-center justify-center gap-2"
              key={currentPH}
            >
              <motion.span
                className="text-5xl font-bold"
                style={{ color: status.color }}
                initial={{ scale: 1.2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
              >
                {currentPH.toFixed(1)}
              </motion.span>
            </motion.div>

            {/* Status Badge */}
            <AnimatePresence>
              {showBadge && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full mt-3"
                  style={{ backgroundColor: `${status.color}20`, color: status.color }}
                >
                  <span className="text-sm">{status.icon}</span>
                  <span className="text-sm font-medium">{status.label}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* pH Scale with Rainbow Gradient */}
          <div className="relative mb-4">
            <div className="text-[10px] text-gray-400 flex justify-between mb-2">
              <span>Acidic</span>
              <span>Neutral</span>
              <span>Alkaline</span>
            </div>

            {/* Rainbow Scale */}
            <div className="relative h-6 rounded-full overflow-hidden" style={{
              background: `linear-gradient(to right, ${phColors.join(', ')})`
            }}>
              {/* Optimal Range Indicator */}
              <div
                className="absolute h-full bg-white/30 border-2 border-white shadow-lg"
                style={{
                  left: `${((7.0 - 2) / 12) * 100}%`,
                  width: `${((7.6 - 7.0) / 12) * 100}%`,
                }}
              />
            </div>

            {/* Current pH Indicator */}
            <motion.div
              className="absolute -bottom-2 transform -translate-x-1/2"
              style={{ left: `${sliderPosition}%` }}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.5, type: 'spring' }}
            >
              <motion.div
                className="w-6 h-8 flex flex-col items-center"
                animate={{ y: [0, -3, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                <div className="w-4 h-4 bg-white rounded-full shadow-lg border-2" style={{ borderColor: status.color }} />
                <div className="w-0 h-0 border-l-4 border-r-4 border-t-6 border-transparent mt-[-1px]" style={{ borderTopColor: status.color }} />
              </motion.div>
            </motion.div>

            {/* Scale Numbers */}
            <div className="flex justify-between mt-4 text-[10px] text-gray-400">
              {[2, 4, 6, 7, 8, 10, 12, 14].map((num) => (
                <span key={num} className={num === 7 ? 'font-bold text-gray-600' : ''}>
                  {num}
                </span>
              ))}
            </div>
          </div>

          {/* Goal Range */}
          <div className="flex items-center justify-center gap-2 text-xs text-gray-500 mt-4">
            <CheckCircle className="w-4 h-4 text-emerald-500" />
            <span>Healthy range: <span className="font-medium text-emerald-600">7.0 - 7.6</span></span>
          </div>
        </motion.div>

        {/* Quick Stats */}
        <motion.div
          className="grid grid-cols-2 gap-3 mb-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              <span className="text-xs text-gray-500">7-Day Avg</span>
            </div>
            <p className="text-xl font-bold text-gray-800">7.3</p>
            <p className="text-[10px] text-emerald-500">+0.2 from last week</p>
          </div>
          <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-blue-500" />
              <span className="text-xs text-gray-500">Tests</span>
            </div>
            <p className="text-xl font-bold text-gray-800">12</p>
            <p className="text-[10px] text-gray-400">This month</p>
          </div>
        </motion.div>

        {/* Daily Reminders */}
        <motion.div
          className="bg-white rounded-xl p-4 shadow-sm border border-gray-100"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-purple-500" />
              <span className="text-sm font-semibold text-gray-800">Daily Reminders</span>
            </div>
            <motion.div
              className="w-10 h-5 bg-purple-500 rounded-full relative cursor-pointer"
              whileTap={{ scale: 0.95 }}
            >
              <motion.div
                className="w-4 h-4 bg-white rounded-full absolute top-0.5 right-0.5 shadow-sm"
                layoutId="toggle"
              />
            </motion.div>
          </div>
          <div className="space-y-2">
            {['Morning test (7:00 AM)', 'Evening test (7:00 PM)'].map((reminder, i) => (
              <motion.div
                key={i}
                className="flex items-center gap-2 text-xs text-gray-500"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1 + i * 0.1 }}
              >
                <div className="w-2 h-2 bg-purple-400 rounded-full" />
                <span>{reminder}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Log Button */}
        <motion.button
          className="w-full mt-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-2xl font-semibold text-sm shadow-lg"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          Log New Reading
        </motion.button>
      </div>
    </motion.div>
  );
};

export default PHTrackerScreen;
