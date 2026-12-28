import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, Leaf } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface WellnessJourneyScreenProps {
  className?: string;
}

export const WellnessJourneyScreen: React.FC<WellnessJourneyScreenProps> = ({ className = '' }) => {
  const [animationKey, setAnimationKey] = useState(0);

  useEffect(() => {
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
    }, 20000);
    return () => clearInterval(resetInterval);
  }, []);

  const habitScoreData = [30, 35, 40, 45, 50, 55, 60, 62];
  const healthScoreData = [50, 55, 60, 68, 72, 78, 82, 84];

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gray-50 flex flex-col ${className}`}>
      {/* Status Bar */}
      <div className="flex justify-between items-center px-4 pt-2 text-[10px] text-gray-500">
        <span>6:11</span>
        <div className="flex gap-1">
          <div className="w-1 h-2 bg-gray-500 rounded-sm" />
          <div className="w-1 h-2.5 bg-gray-500 rounded-sm" />
          <div className="w-1 h-3 bg-gray-400 rounded-sm" />
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center px-4 py-2">
        <ChevronLeft className="w-5 h-5 text-gray-500" />
        <span className="flex-1 text-center text-sm font-bold text-gray-800">Your Wellness Journey</span>
        <div className="w-5" />
      </div>

      {/* Content */}
      <div className="flex-1 px-4 pb-4 flex flex-col gap-3">
        {/* Score Trends Card */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="mb-2">
            <span className="text-xs font-bold text-gray-800">Score Trends</span>
            <p className="text-[9px] text-gray-400">Track how your habits and health evolve.</p>
          </div>

          {/* Legend */}
          <div className="flex gap-4 mb-3">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-teal-500" />
              <span className="text-[9px] text-gray-600">Habit Score</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span className="text-[9px] text-gray-600">Health Score</span>
            </div>
          </div>

          {/* Chart */}
          <div className="relative h-28 mb-2">
            <svg className="w-full h-full" viewBox="0 0 200 100" preserveAspectRatio="none">
              {[0, 50, 100].map((y) => (
                <line key={y} x1="0" y1={100 - y} x2="200" y2={100 - y} stroke="#f0f0f0" strokeWidth="0.5" />
              ))}
              <motion.polyline
                points={habitScoreData.map((d, i) => `${(i / 7) * 200},${100 - d}`).join(' ')}
                fill="none"
                stroke="#14B8A6"
                strokeWidth="2"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.5, delay: 0.2, ease: premiumEase }}
              />
              <motion.polyline
                points={healthScoreData.map((d, i) => `${(i / 7) * 200},${100 - d}`).join(' ')}
                fill="none"
                stroke="#34D399"
                strokeWidth="2"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.5, delay: 0.4, ease: premiumEase }}
              />
            </svg>
          </div>

          <div className="flex justify-between text-[9px] text-gray-400">
            <span>05 Jan</span>
            <span>14 Jan</span>
          </div>
        </motion.div>

        {/* Wellness Report Card */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <Leaf className="w-5 h-5 text-teal-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-gray-800">Your Wellness Report</p>
              <p className="text-[9px] text-gray-400">Personalized insights by Welly</p>
            </div>
          </div>
          <div className="mt-3 p-3 bg-gray-50 rounded-xl">
            <p className="text-[10px] font-semibold text-gray-800">Welcome to Your Journey!</p>
            <p className="text-[9px] text-gray-500 line-clamp-2">
              This is your baseline assessment. After your next cycle...
            </p>
          </div>
        </motion.div>

        {/* Score Summary */}
        <motion.div
          className="grid grid-cols-2 gap-3 mt-auto"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <div className="bg-white rounded-xl p-3 shadow-sm">
            <div className="flex items-center gap-1.5 mb-1">
              <div className="w-2.5 h-2.5 rounded-full bg-teal-500" />
              <span className="text-[9px] text-gray-500">Habit Score</span>
            </div>
            <div className="flex items-end gap-1">
              <span className="text-2xl font-bold text-teal-600">62</span>
              <span className="text-[10px] text-gray-400 mb-1">/100</span>
            </div>
          </div>
          <div className="bg-white rounded-xl p-3 shadow-sm">
            <div className="flex items-center gap-1.5 mb-1">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span className="text-[9px] text-gray-500">Health Score</span>
            </div>
            <div className="flex items-end gap-1">
              <span className="text-2xl font-bold text-emerald-500">84</span>
              <span className="text-[10px] text-gray-400 mb-1">/100</span>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default WellnessJourneyScreen;
