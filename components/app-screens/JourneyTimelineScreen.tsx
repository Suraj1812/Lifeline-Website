import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, Play, CheckCircle, Calendar } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface JourneyTimelineScreenProps {
  className?: string;
}

const journeyDays = [
  { day: 1, title: 'Laying The Foundation', subtitle: 'Power Of Nutrition', status: 'completed' },
  { day: 2, title: 'Laying The Foundation', subtitle: 'Healing Properties Of Water', status: 'completed' },
  { day: 3, title: 'Laying The Foundation', subtitle: 'Mindful Movement', status: 'current' },
  { day: 4, title: 'Building Strength', subtitle: 'Rest & Recovery', status: 'upcoming' },
];

export const JourneyTimelineScreen: React.FC<JourneyTimelineScreenProps> = ({ className = '' }) => {
  const [animationKey, setAnimationKey] = useState(0);

  useEffect(() => {
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
    }, 20000);
    return () => clearInterval(resetInterval);
  }, [animationKey]);

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gray-50 flex flex-col overflow-hidden ${className}`}>
      {/* Status Bar */}
      <div className="flex justify-between items-center px-3 pt-1 text-[8px] text-gray-500">
        <span>9:41</span>
        <div className="flex gap-0.5">
          <div className="w-0.5 h-1.5 bg-gray-500 rounded-sm" />
          <div className="w-0.5 h-2 bg-gray-500 rounded-sm" />
          <div className="w-0.5 h-2.5 bg-gray-400 rounded-sm" />
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1.5">
        <ChevronLeft className="w-4 h-4 text-gray-500" />
        <div>
          <p className="text-[11px] font-bold text-gray-800 text-center">Your Journey</p>
          <p className="text-[7px] text-gray-400 text-center">0 of 14 days completed</p>
        </div>
        <motion.button
          className="flex items-center gap-0.5 bg-white border border-teal-500 text-teal-600 px-1.5 py-0.5 rounded-full text-[7px]"
        >
          <Play className="w-2 h-2" fill="currentColor" />
          Orientation
        </motion.button>
      </div>

      {/* Today Badge */}
      <div className="px-3 mb-2">
        <span className="inline-flex items-center gap-0.5 bg-teal-500 text-white px-2 py-0.5 rounded-full text-[7px]">
          <Calendar className="w-2 h-2" />
          Today
        </span>
      </div>

      {/* Day Cards */}
      <div className="flex-1 px-3 overflow-auto">
        <motion.div
          className="space-y-2"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.1 } },
          }}
        >
          {journeyDays.map((day, i) => {
            const isActive = day.status === 'current';
            const isCompleted = day.status === 'completed';
            const isUpcoming = day.status === 'upcoming';

            return (
              <motion.div
                key={day.day}
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  visible: { opacity: 1, y: 0 },
                }}
                className={`bg-white rounded-xl p-2 flex items-center gap-2 ${
                  isActive ? 'border-2 border-teal-500 shadow-sm' : 'border border-gray-100'
                } ${isUpcoming ? 'opacity-50' : ''}`}
              >
                {/* Status Icon */}
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  isCompleted ? 'bg-teal-500' : isActive ? 'bg-teal-100' : 'bg-gray-100'
                }`}>
                  {isCompleted ? (
                    <CheckCircle className="w-4 h-4 text-white" />
                  ) : isActive ? (
                    <Play className="w-3 h-3 text-teal-600" fill="currentColor" />
                  ) : (
                    <span className="text-[8px] text-gray-400">→</span>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-[7px] text-gray-400">DAY {day.day}</span>
                    {isActive && (
                      <span className="text-[6px] bg-teal-500 text-white px-1 py-0.5 rounded-full">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[9px] font-semibold text-gray-800 truncate">{day.title}</p>
                  <p className="text-[7px] text-teal-600 truncate">{day.subtitle}</p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Progress */}
        <motion.div
          className="mt-3 p-2 bg-white rounded-xl border border-gray-100"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <div className="flex justify-between text-[8px] text-gray-500 mb-1">
            <span>Progress</span>
            <span className="text-teal-600 font-medium">2 of 14</span>
          </div>
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-teal-400 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: '14%' }}
              transition={{ duration: 1, delay: 0.6, ease: premiumEase }}
            />
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default JourneyTimelineScreen;
