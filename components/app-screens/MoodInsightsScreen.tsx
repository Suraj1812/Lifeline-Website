import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, TrendingUp } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface MoodInsightsScreenProps {
  className?: string;
}

// Y-axis mood emojis (from top to bottom: great, good, okay, sad, tired)
const yAxisMoods = [
  { emoji: '😊', level: 5, label: 'Great' },
  { emoji: '🙂', level: 4, label: 'Good' },
  { emoji: '😐', level: 3, label: 'Okay' },
  { emoji: '😢', level: 2, label: 'Sad' },
  { emoji: '😴', level: 1, label: 'Tired' },
];

// Mood distribution data
const moodDistribution = [
  { emoji: '😊', label: 'Happy', percent: 33, color: 'bg-emerald-400' },
  { emoji: '😌', label: 'Calm', percent: 25, color: 'bg-blue-400' },
  { emoji: '😢', label: 'Sad', percent: 15, color: 'bg-gray-400' },
  { emoji: '😴', label: 'Tired', percent: 10, color: 'bg-purple-400' },
  { emoji: '😰', label: 'Anxious', percent: 17, color: 'bg-yellow-400' },
];

export const MoodInsightsScreen: React.FC<MoodInsightsScreenProps> = ({ className = '' }) => {
  const [animationKey, setAnimationKey] = useState(0);

  useEffect(() => {
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
    }, 20000);
    return () => clearInterval(resetInterval);
  }, []);

  // Chart data points (mood levels 1-5, Mon-Sun)
  const chartData = [3, 2, 4, 4, 4, 5, 1];
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gray-50 flex flex-col overflow-hidden ${className}`}>
      {/* Status Bar */}
      <div className="flex justify-between items-center px-4 pt-2 text-[10px] text-gray-500">
        <span>6:05</span>
        <div className="flex gap-1">
          <div className="w-1 h-2 bg-gray-500 rounded-sm" />
          <div className="w-1 h-2.5 bg-gray-500 rounded-sm" />
          <div className="w-1 h-3 bg-gray-400 rounded-sm" />
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center px-4 py-2">
        <ChevronLeft className="w-5 h-5 text-gray-500" />
        <span className="flex-1 text-center text-sm font-bold text-gray-800">Mood Insights</span>
        <div className="w-5" />
      </div>

      {/* Content */}
      <div className="flex-1 px-4 pb-4 flex flex-col gap-3 overflow-auto">
        {/* Mood Trends Card */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-gray-800">Mood Trends</span>
            <span className="text-[9px] text-gray-400 px-2 py-1 bg-gray-100 rounded-full">7 days</span>
          </div>

          {/* Chart with Emoji Y-axis */}
          <div className="relative h-28 mb-2">
            {/* Y-axis with emojis */}
            <div className="absolute left-0 top-0 bottom-2 w-6 flex flex-col justify-between items-center py-1">
              {yAxisMoods.map(({ emoji, level }) => (
                <motion.div
                  key={level}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + (5 - level) * 0.1 }}
                  className="text-sm"
                >
                  {emoji}
                </motion.div>
              ))}
            </div>

            {/* Chart Area */}
            <div className="ml-8 h-full relative">
              {/* Grid lines */}
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="absolute left-0 right-0 border-t border-gray-100"
                  style={{ top: `${(i / 4) * 100}%` }}
                />
              ))}

              {/* Line Chart */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 100" preserveAspectRatio="none">
                {/* Gradient fill under line */}
                <defs>
                  <linearGradient id="moodGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#5EAAA8" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#5EAAA8" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Area fill */}
                <motion.path
                  d={`M0,${100 - (chartData[0] / 5) * 100} ${chartData.map((d, i) => `L${(i / 6) * 200},${100 - (d / 5) * 100}`).join(' ')} L200,100 L0,100 Z`}
                  fill="url(#moodGradient)"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5, duration: 0.5 }}
                />

                {/* Line */}
                <motion.polyline
                  points={chartData.map((d, i) => `${(i / 6) * 200},${100 - (d / 5) * 100}`).join(' ')}
                  fill="none"
                  stroke="#5EAAA8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.5, delay: 0.3, ease: premiumEase }}
                />

                {/* Data points */}
                {chartData.map((d, i) => (
                  <motion.g key={i}>
                    {/* Outer glow */}
                    <motion.circle
                      cx={(i / 6) * 200}
                      cy={100 - (d / 5) * 100}
                      r="8"
                      fill="#5EAAA8"
                      opacity="0.2"
                      initial={{ scale: 0 }}
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ delay: 1 + i * 0.1, duration: 2, repeat: Infinity }}
                    />
                    {/* Point */}
                    <motion.circle
                      cx={(i / 6) * 200}
                      cy={100 - (d / 5) * 100}
                      r="5"
                      fill="white"
                      stroke="#5EAAA8"
                      strokeWidth="2"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.5 + i * 0.1, type: 'spring' }}
                    />
                  </motion.g>
                ))}
              </svg>
            </div>
          </div>

          {/* X-axis labels */}
          <div className="flex justify-between ml-8 text-[8px] text-gray-400">
            {days.map((day, i) => (
              <motion.span
                key={day}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.8 + i * 0.05 }}
              >
                {day}
              </motion.span>
            ))}
          </div>

          {/* Weekly Average */}
          <motion.div
            className="flex items-center justify-center gap-2 mt-3 pt-3 border-t border-gray-100"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          >
            <TrendingUp className="w-3.5 h-3.5 text-teal-500" />
            <span className="text-[10px] text-gray-600">Weekly Avg: <span className="font-bold text-teal-600">3.7</span></span>
            <span className="text-gray-300">|</span>
            <span className="text-[10px] text-emerald-500 font-medium bg-emerald-50 px-2 py-0.5 rounded-full">Good</span>
          </motion.div>
        </motion.div>

        {/* Monthly Overview Card */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <span className="text-xs font-bold text-gray-800 block mb-3">Monthly Overview</span>

          <div className="flex justify-around">
            {[
              { icon: '📝', value: '24', label: 'Total Entries', color: 'bg-gray-100' },
              { icon: '📊', value: '3.5', label: 'Avg Mood', color: 'bg-amber-100' },
              { emoji: '😊', value: 'Happy', label: 'Most Frequent', color: 'bg-emerald-100', isEmoji: true },
            ].map((stat, i) => (
              <motion.div
                key={i}
                className="flex flex-col items-center"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + i * 0.1 }}
              >
                <div className={`w-10 h-10 ${stat.color} rounded-xl flex items-center justify-center mb-1.5`}>
                  {stat.isEmoji ? (
                    <span className="text-xl">{stat.emoji}</span>
                  ) : (
                    <span className="text-base">{stat.icon}</span>
                  )}
                </div>
                <span className="text-sm font-bold text-gray-800">{stat.value}</span>
                <span className="text-[8px] text-gray-400">{stat.label}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Mood Distribution */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
        >
          <span className="text-xs font-bold text-gray-800 block mb-3">Mood Distribution</span>

          <div className="space-y-2.5">
            {moodDistribution.map((item, i) => (
              <motion.div
                key={i}
                className="flex items-center gap-2"
                initial={{ opacity: 0, x: -5 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + i * 0.1 }}
              >
                <div className="w-5 flex items-center justify-center text-sm">
                  {item.emoji}
                </div>
                <span className="text-[9px] text-gray-500 w-12">{item.label}</span>
                <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full ${item.color} rounded-full`}
                    initial={{ width: 0 }}
                    animate={{ width: `${item.percent}%` }}
                    transition={{ duration: 0.8, delay: 0.8 + i * 0.1 }}
                  />
                </div>
                <span className="text-[9px] font-medium text-gray-600 w-7 text-right">{item.percent}%</span>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Recent Moods */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
        >
          <span className="text-xs font-bold text-gray-800 block mb-3">Recent Moods</span>
          <div className="flex justify-between">
            {[
              { emoji: '😊', time: '10:30 AM', label: 'Happy' },
              { emoji: '🤩', time: '2:15 PM', label: 'Excited' },
              { emoji: '😌', time: '6:00 PM', label: 'Calm' },
              { emoji: '😊', time: '9:30 PM', label: 'Happy' },
            ].map((item, i) => (
              <motion.div
                key={i}
                className="flex flex-col items-center"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.9 + i * 0.1 }}
              >
                <div className="w-8 h-8 bg-gray-50 rounded-full flex items-center justify-center mb-1 text-lg">
                  {item.emoji}
                </div>
                <span className="text-[7px] text-gray-400">{item.time}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default MoodInsightsScreen;
