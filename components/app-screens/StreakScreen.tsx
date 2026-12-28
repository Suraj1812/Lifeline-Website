import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Flame, Calendar, Award, Zap } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface StreakScreenProps {
  className?: string;
}

const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const streakData = [true, true, true, true, true, true, true]; // All days completed

const milestones = [
  { days: 7, label: '1 Week', achieved: true },
  { days: 14, label: '2 Weeks', achieved: false },
  { days: 30, label: '1 Month', achieved: false },
  { days: 90, label: '3 Months', achieved: false },
];

export const StreakScreen: React.FC<StreakScreenProps> = ({ className = '' }) => {
  const [animationKey, setAnimationKey] = useState(0);
  const [streakCount, setStreakCount] = useState(0);

  useEffect(() => {
    // Animate streak counter
    let count = 0;
    const countInterval = setInterval(() => {
      count++;
      setStreakCount(count);
      if (count >= 7) clearInterval(countInterval);
    }, 200);

    // Reset animation periodically
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
      setStreakCount(0);
    }, 20000);

    return () => {
      clearInterval(countInterval);
      clearInterval(resetInterval);
    };
  }, [animationKey]);

  return (
    <motion.div
      key={animationKey}
      className={`w-full h-full bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 flex flex-col overflow-hidden ${className}`}
    >
      {/* Status Bar */}
      <div className="flex justify-between items-center px-6 pt-3 pb-1 text-xs text-gray-400">
        <span className="font-medium">9:41</span>
        <div className="flex items-center gap-1">
          <div className="w-4 h-2 bg-gray-600 rounded-sm" />
          <div className="w-4 h-2 bg-gray-600 rounded-sm" />
          <div className="w-5 h-2.5 bg-gray-500 rounded-sm" />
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
            <p className="font-bold text-white text-lg">Your Streak</p>
            <p className="text-xs text-gray-400">Keep the fire burning!</p>
          </div>
          <motion.div
            className="w-10 h-10 bg-orange-500/20 rounded-xl flex items-center justify-center"
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          >
            <Calendar className="w-5 h-5 text-orange-400" />
          </motion.div>
        </motion.div>

        {/* Animated Flame with Streak Counter */}
        <motion.div
          className="flex flex-col items-center mb-8"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
        >
          {/* Flame Container */}
          <div className="relative w-32 h-32 flex items-center justify-center mb-4">
            {/* Glow Effect */}
            <motion.div
              className="absolute inset-0 rounded-full"
              animate={{
                background: [
                  'radial-gradient(circle, rgba(249,115,22,0.3) 0%, transparent 70%)',
                  'radial-gradient(circle, rgba(249,115,22,0.5) 0%, transparent 70%)',
                  'radial-gradient(circle, rgba(249,115,22,0.3) 0%, transparent 70%)',
                ],
              }}
              transition={{ duration: 1, repeat: Infinity }}
            />

            {/* Main Flame */}
            <motion.div
              className="relative z-10"
              animate={{
                y: [0, -5, 0],
                scale: [1, 1.1, 1],
              }}
              transition={{ duration: 0.5, repeat: Infinity }}
            >
              {/* Flame Layers */}
              <svg width="80" height="100" viewBox="0 0 80 100" className="drop-shadow-lg">
                {/* Outer Flame */}
                <motion.path
                  d="M40 5 C20 30 10 50 10 70 C10 88 24 100 40 100 C56 100 70 88 70 70 C70 50 60 30 40 5"
                  fill="url(#flameGradientOuter)"
                  animate={{
                    d: [
                      "M40 5 C20 30 10 50 10 70 C10 88 24 100 40 100 C56 100 70 88 70 70 C70 50 60 30 40 5",
                      "M40 8 C18 28 12 52 12 68 C12 86 25 98 40 98 C55 98 68 86 68 68 C68 52 62 28 40 8",
                      "M40 5 C20 30 10 50 10 70 C10 88 24 100 40 100 C56 100 70 88 70 70 C70 50 60 30 40 5",
                    ],
                  }}
                  transition={{ duration: 0.5, repeat: Infinity }}
                />
                {/* Inner Flame */}
                <motion.path
                  d="M40 25 C28 45 22 60 22 75 C22 88 30 95 40 95 C50 95 58 88 58 75 C58 60 52 45 40 25"
                  fill="url(#flameGradientInner)"
                  animate={{
                    d: [
                      "M40 25 C28 45 22 60 22 75 C22 88 30 95 40 95 C50 95 58 88 58 75 C58 60 52 45 40 25",
                      "M40 30 C30 48 25 62 25 73 C25 85 32 92 40 92 C48 92 55 85 55 73 C55 62 50 48 40 30",
                      "M40 25 C28 45 22 60 22 75 C22 88 30 95 40 95 C50 95 58 88 58 75 C58 60 52 45 40 25",
                    ],
                  }}
                  transition={{ duration: 0.4, repeat: Infinity }}
                />
                {/* Core Flame */}
                <motion.ellipse
                  cx="40"
                  cy="80"
                  rx="10"
                  ry="12"
                  fill="#FEF3C7"
                  animate={{
                    ry: [12, 15, 12],
                    opacity: [0.9, 1, 0.9],
                  }}
                  transition={{ duration: 0.3, repeat: Infinity }}
                />
                <defs>
                  <linearGradient id="flameGradientOuter" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#DC2626" />
                    <stop offset="50%" stopColor="#F97316" />
                    <stop offset="100%" stopColor="#FBBF24" />
                  </linearGradient>
                  <linearGradient id="flameGradientInner" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#F97316" />
                    <stop offset="100%" stopColor="#FCD34D" />
                  </linearGradient>
                </defs>
              </svg>
            </motion.div>

            {/* Sparks */}
            {[...Array(6)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-1 h-1 bg-yellow-400 rounded-full"
                style={{
                  left: `${40 + Math.cos(i * 60 * Math.PI / 180) * 30}%`,
                  top: `${30 + Math.sin(i * 60 * Math.PI / 180) * 20}%`,
                }}
                animate={{
                  y: [-10, -30],
                  opacity: [1, 0],
                  scale: [1, 0],
                }}
                transition={{
                  duration: 1,
                  repeat: Infinity,
                  delay: i * 0.2,
                }}
              />
            ))}
          </div>

          {/* Streak Counter */}
          <motion.div
            className="text-center"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            <motion.p
              className="text-5xl font-bold text-orange-400"
              key={streakCount}
              initial={{ scale: 1.5 }}
              animate={{ scale: 1 }}
            >
              {streakCount}
            </motion.p>
            <p className="text-lg text-gray-300">Day Streak</p>
          </motion.div>
        </motion.div>

        {/* Weekly Calendar */}
        <motion.div
          className="bg-gray-800/50 rounded-2xl p-4 mb-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <p className="text-sm font-semibold text-white mb-3">This Week</p>
          <div className="flex justify-between">
            {weekDays.map((day, i) => (
              <motion.div
                key={day}
                className="flex flex-col items-center"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 + i * 0.1 }}
              >
                <span className="text-[10px] text-gray-400 mb-2">{day}</span>
                <motion.div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    streakData[i]
                      ? 'bg-gradient-to-br from-orange-400 to-red-500'
                      : 'bg-gray-700'
                  }`}
                  animate={streakData[i] ? {
                    boxShadow: [
                      '0 0 0 0 rgba(249, 115, 22, 0)',
                      '0 0 10px 2px rgba(249, 115, 22, 0.3)',
                      '0 0 0 0 rgba(249, 115, 22, 0)',
                    ],
                  } : {}}
                  transition={{ duration: 2, repeat: Infinity, delay: i * 0.2 }}
                >
                  {streakData[i] ? (
                    <Flame className="w-4 h-4 text-white" />
                  ) : (
                    <span className="text-xs text-gray-500">{10 + i}</span>
                  )}
                </motion.div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Milestones */}
        <motion.div
          className="space-y-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
        >
          <p className="text-sm font-semibold text-white mb-2">Milestones</p>
          <div className="grid grid-cols-2 gap-2">
            {milestones.map((milestone, i) => (
              <motion.div
                key={milestone.days}
                className={`p-3 rounded-xl flex items-center gap-2 ${
                  milestone.achieved
                    ? 'bg-gradient-to-r from-orange-500/20 to-red-500/20 border border-orange-500/30'
                    : 'bg-gray-800/50'
                }`}
                initial={{ opacity: 0, x: i % 2 === 0 ? -20 : 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.2 + i * 0.1 }}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    milestone.achieved ? 'bg-orange-500' : 'bg-gray-700'
                  }`}
                >
                  {milestone.achieved ? (
                    <Award className="w-4 h-4 text-white" />
                  ) : (
                    <Zap className="w-4 h-4 text-gray-500" />
                  )}
                </div>
                <div>
                  <p className={`text-xs font-medium ${milestone.achieved ? 'text-orange-400' : 'text-gray-400'}`}>
                    {milestone.label}
                  </p>
                  <p className="text-[10px] text-gray-500">{milestone.days} days</p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Encouragement */}
        <motion.div
          className="mt-4 text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
        >
          <p className="text-sm text-gray-400">
            <span className="text-orange-400 font-medium">7 more days</span> to reach 2 Week milestone!
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default StreakScreen;
