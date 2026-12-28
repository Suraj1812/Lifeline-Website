import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, Dumbbell, Activity, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface FitcareReportScreenProps {
  className?: string;
}

const healthMetrics = [
  { label: 'BMI', value: '23.5', status: 'Normal', statusColor: 'text-green-500', bg: 'bg-green-50' },
  { label: 'Body Fat', value: '18%', status: 'Healthy', statusColor: 'text-green-500', bg: 'bg-green-50' },
  { label: 'Muscle Mass', value: '42kg', status: 'Good', statusColor: 'text-blue-500', bg: 'bg-blue-50' },
  { label: 'Hydration', value: '58%', status: 'Improve', statusColor: 'text-amber-500', bg: 'bg-amber-50' },
];

const muscleAnalysis = [
  { label: 'Upper Body', value: 85, color: 'bg-teal-500' },
  { label: 'Core', value: 72, color: 'bg-emerald-500' },
  { label: 'Lower Body', value: 90, color: 'bg-cyan-500' },
];

const recommendations = [
  { text: 'Increase water intake to 2.5L daily', type: 'warning', icon: AlertCircle },
  { text: 'Great protein intake! Keep it up', type: 'success', icon: CheckCircle },
  { text: 'Add more core exercises', type: 'info', icon: Activity },
];

export const FitcareReportScreen: React.FC<FitcareReportScreenProps> = ({ className = '' }) => {
  const [animationKey, setAnimationKey] = useState(0);
  const [overallScore, setOverallScore] = useState(0);

  useEffect(() => {
    // Animate overall score
    let score = 0;
    const scoreInterval = setInterval(() => {
      score += 2;
      setOverallScore(Math.min(score, 82));
      if (score >= 82) clearInterval(scoreInterval);
    }, 30);

    // Reset animation periodically
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
      setOverallScore(0);
    }, 20000);

    return () => {
      clearInterval(scoreInterval);
      clearInterval(resetInterval);
    };
  }, [animationKey]);

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gray-50 flex flex-col overflow-hidden ${className}`}>
      {/* Teal Header Bar */}
      <motion.div
        className="bg-gradient-to-r from-teal-500 to-cyan-500 px-4 pt-2 pb-4"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {/* Status Bar */}
        <div className="flex justify-between items-center text-[10px] text-white/80 mb-2">
          <span>9:41</span>
          <div className="flex gap-1">
            <div className="w-1 h-2 bg-white/60 rounded-sm" />
            <div className="w-1 h-2.5 bg-white/60 rounded-sm" />
            <div className="w-1 h-3 bg-white/80 rounded-sm" />
          </div>
        </div>

        {/* Header */}
        <div className="flex items-center justify-between">
          <ChevronLeft className="w-5 h-5 text-white" />
          <div className="text-center">
            <p className="text-sm font-bold text-white">Fitcare Report</p>
            <p className="text-[10px] text-white/70">Last updated: Today</p>
          </div>
          <motion.div
            className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center"
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <Dumbbell className="w-4 h-4 text-white" />
          </motion.div>
        </div>
      </motion.div>

      {/* Content */}
      <div className="flex-1 px-4 py-3 overflow-auto -mt-2">
        {/* Overall Health Score Card */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm mb-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-xs font-bold text-gray-800">Overall Health Score</p>
              <p className="text-[9px] text-gray-400">Based on your latest assessment</p>
            </div>
            <motion.div
              className="text-3xl font-bold text-teal-600"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.5, type: 'spring' }}
            >
              {overallScore}
              <span className="text-sm font-normal text-gray-400">/100</span>
            </motion.div>
          </div>

          {/* Progress Ring */}
          <div className="flex items-center justify-center mb-3">
            <div className="relative w-24 h-24">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth="8"
                />
                <motion.circle
                  cx="48"
                  cy="48"
                  r="40"
                  fill="none"
                  stroke="url(#scoreGradient)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 40}`}
                  initial={{ strokeDashoffset: 2 * Math.PI * 40 }}
                  animate={{ strokeDashoffset: 2 * Math.PI * 40 * (1 - overallScore / 100) }}
                  transition={{ duration: 1.5, ease: premiumEase }}
                />
                <defs>
                  <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#14B8A6" />
                    <stop offset="100%" stopColor="#06B6D4" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.8 }}
                >
                  <TrendingUp className="w-6 h-6 text-teal-500" />
                </motion.div>
                <span className="text-[9px] text-gray-500 mt-1">Good</span>
              </div>
            </div>
          </div>

          <p className="text-center text-[10px] text-teal-600 bg-teal-50 py-1 px-3 rounded-full">
            +5 points from last month
          </p>
        </motion.div>

        {/* Health Metrics Grid */}
        <motion.div
          className="grid grid-cols-2 gap-2 mb-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          {healthMetrics.map((metric, i) => (
            <motion.div
              key={metric.label}
              className={`${metric.bg} rounded-xl p-3`}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.5 + i * 0.1 }}
            >
              <p className="text-[9px] text-gray-500 mb-1">{metric.label}</p>
              <p className="text-lg font-bold text-gray-800">{metric.value}</p>
              <p className={`text-[9px] ${metric.statusColor}`}>{metric.status}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Muscle-Fat Analysis */}
        <motion.div
          className="bg-white rounded-2xl p-3 shadow-sm mb-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <p className="text-xs font-bold text-gray-800 mb-3">Muscle Analysis</p>
          <div className="space-y-2.5">
            {muscleAnalysis.map((item, i) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + i * 0.1 }}
              >
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-gray-600">{item.label}</span>
                  <span className="font-medium text-gray-800">{item.value}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full ${item.color} rounded-full`}
                    initial={{ width: 0 }}
                    animate={{ width: `${item.value}%` }}
                    transition={{ duration: 1, delay: 0.8 + i * 0.1, ease: premiumEase }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Recommendations */}
        <motion.div
          className="bg-white rounded-2xl p-3 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <p className="text-xs font-bold text-gray-800 mb-3">Recommendations</p>
          <div className="space-y-2">
            {recommendations.map((rec, i) => {
              const Icon = rec.icon;
              const bgColor = rec.type === 'warning' ? 'bg-amber-50' : rec.type === 'success' ? 'bg-green-50' : 'bg-blue-50';
              const iconColor = rec.type === 'warning' ? 'text-amber-500' : rec.type === 'success' ? 'text-green-500' : 'text-blue-500';

              return (
                <motion.div
                  key={i}
                  className={`${bgColor} rounded-xl p-2.5 flex items-center gap-2`}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.9 + i * 0.1 }}
                >
                  <Icon className={`w-4 h-4 ${iconColor} flex-shrink-0`} />
                  <p className="text-[10px] text-gray-600">{rec.text}</p>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* View Full Report Button */}
        <motion.button
          className="w-full mt-3 py-2.5 bg-gradient-to-r from-teal-500 to-cyan-500 text-white rounded-xl font-semibold text-xs shadow-lg"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          View Full Report
        </motion.button>
      </div>
    </motion.div>
  );
};

export default FitcareReportScreen;
