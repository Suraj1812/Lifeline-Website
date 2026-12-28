import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, BarChart2, Minus, Pencil } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface WaterTrackerScreenProps {
  className?: string;
}

// Wave animation component for realistic water effect
const WaveAnimation: React.FC<{ percentage: number }> = ({ percentage }) => {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-full">
      {/* Wave container - positioned based on percentage */}
      <motion.div
        className="absolute left-0 right-0 bottom-0"
        initial={{ height: 0 }}
        animate={{ height: `${percentage}%` }}
        transition={{ duration: 1.2, ease: premiumEase }}
        style={{ overflow: 'hidden' }}
      >
        {/* Background water color */}
        <div className="absolute inset-0 bg-gradient-to-t from-teal-500 to-teal-400" />

        {/* First wave layer */}
        <motion.div
          className="absolute -top-2 left-0 right-0 h-4"
          style={{
            background: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 200 20\'%3E%3Cpath fill=\'%2314b8a6\' d=\'M0,10 Q25,0 50,10 T100,10 T150,10 T200,10 V20 H0 Z\' /%3E%3C/svg%3E")',
            backgroundSize: '100px 20px',
            backgroundRepeat: 'repeat-x',
          }}
          animate={{
            x: [0, -100],
          }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: 'linear',
          }}
        />

        {/* Second wave layer (offset) */}
        <motion.div
          className="absolute -top-1 left-0 right-0 h-3 opacity-60"
          style={{
            background: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 200 15\'%3E%3Cpath fill=\'%230d9488\' d=\'M0,7 Q25,0 50,7 T100,7 T150,7 T200,7 V15 H0 Z\' /%3E%3C/svg%3E")',
            backgroundSize: '80px 15px',
            backgroundRepeat: 'repeat-x',
          }}
          animate={{
            x: [-80, 0],
          }}
          transition={{
            duration: 2.5,
            repeat: Infinity,
            ease: 'linear',
          }}
        />

        {/* Subtle bubbles */}
        {[...Array(5)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1.5 h-1.5 bg-white/30 rounded-full"
            style={{
              left: `${20 + i * 15}%`,
              bottom: '10%',
            }}
            animate={{
              y: [0, -30, -50],
              opacity: [0.6, 0.3, 0],
              scale: [1, 1.2, 0.8],
            }}
            transition={{
              duration: 2 + i * 0.3,
              repeat: Infinity,
              delay: i * 0.5,
              ease: 'easeOut',
            }}
          />
        ))}
      </motion.div>
    </div>
  );
};

export const WaterTrackerScreen: React.FC<WaterTrackerScreenProps> = ({ className = '' }) => {
  const [waterAmount, setWaterAmount] = useState(354);
  const [showToast, setShowToast] = useState(false);
  const [animationKey, setAnimationKey] = useState(0);
  const [rippleKey, setRippleKey] = useState(0);
  const goalAmount = 2000;
  const percentage = Math.min((waterAmount / goalAmount) * 100, 100);

  useEffect(() => {
    const addWaterInterval = setInterval(() => {
      setWaterAmount((prev) => {
        const newAmount = prev + 118;
        if (newAmount > 1500) return 354;
        setShowToast(true);
        setRippleKey((k) => k + 1);
        setTimeout(() => setShowToast(false), 1500);
        return newAmount;
      });
    }, 3500);

    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
      setWaterAmount(354);
    }, 21000);

    return () => {
      clearInterval(addWaterInterval);
      clearInterval(resetInterval);
    };
  }, [animationKey]);

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gray-50 flex flex-col overflow-hidden ${className}`}>
      {/* Status Bar */}
      <div className="flex justify-between items-center px-4 pt-2 text-[10px] text-gray-500">
        <span>6:04</span>
        <div className="flex gap-1">
          <div className="w-1 h-2 bg-gray-500 rounded-sm" />
          <div className="w-1 h-2.5 bg-gray-500 rounded-sm" />
          <div className="w-1 h-3 bg-gray-400 rounded-sm" />
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2">
        <ChevronLeft className="w-5 h-5 text-gray-500" />
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-gray-800">Water Tracker</span>
          <div className="w-5 h-5 rounded-full border border-teal-500 flex items-center justify-center">
            <span className="text-teal-500 text-[10px]">?</span>
          </div>
        </div>
        <BarChart2 className="w-5 h-5 text-teal-500" />
      </div>

      {/* Main Content */}
      <div className="flex-1 px-4 pb-4 flex flex-col overflow-hidden">
        {/* Progress Card */}
        <motion.div
          className="bg-white rounded-2xl p-4 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] text-gray-600 font-medium">Today's Progress</span>
            <Pencil className="w-4 h-4 text-gray-400" />
          </div>

          {/* Circular Progress with Wave Animation */}
          <div className="relative mx-auto w-32 h-32 mb-3">
            {/* Background circle */}
            <div className="absolute inset-0 rounded-full bg-teal-50 border-4 border-teal-100" />

            {/* Wave animation inside circle */}
            <div className="absolute inset-1 rounded-full overflow-hidden">
              <WaveAnimation percentage={percentage} />
            </div>

            {/* Glass reflection effect */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/20 via-transparent to-transparent pointer-events-none" />

            {/* Center content */}
            <div className="absolute inset-0 flex flex-col items-center justify-center z-10">
              <motion.span
                key={waterAmount}
                className="text-3xl font-bold text-gray-800 drop-shadow-sm"
                initial={{ scale: 1.2, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3 }}
              >
                {waterAmount}
              </motion.span>
              <span className="text-[10px] text-teal-600 font-medium">of {goalAmount} ml</span>
            </div>

            {/* Ripple effect on add */}
            <AnimatePresence>
              {showToast && (
                <motion.div
                  key={rippleKey}
                  className="absolute inset-0 rounded-full border-4 border-teal-400"
                  initial={{ scale: 0.8, opacity: 0.8 }}
                  animate={{ scale: 1.3, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6 }}
                />
              )}
            </AnimatePresence>
          </div>

          {/* Progress Bar */}
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-2">
            <motion.div
              className="h-full bg-gradient-to-r from-teal-400 to-teal-500 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 0.8, ease: premiumEase }}
            />
          </div>
          <p className="text-center text-[10px] text-gray-400">
            {Math.round(percentage)}% of daily goal
          </p>
        </motion.div>

        {/* Add Water Button */}
        <motion.div
          className="flex flex-col items-center mt-auto py-4"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <motion.div
            className="relative w-20 h-20 mb-3"
            whileTap={{ scale: 0.95 }}
            animate={{
              y: [0, -3, 0],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            {/* Button with wave effect */}
            <div className="absolute inset-0 bg-gradient-to-b from-teal-400 to-teal-500 rounded-full overflow-hidden shadow-lg">
              {/* Mini wave inside button */}
              <motion.div
                className="absolute bottom-0 left-0 right-0 h-1/2"
                style={{
                  background: 'linear-gradient(to top, #0d9488, #14b8a6)',
                }}
              />
              <motion.div
                className="absolute top-1/2 left-0 right-0 h-2 opacity-50"
                style={{
                  background: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 100 10\'%3E%3Cpath fill=\'%23fff\' d=\'M0,5 Q12.5,0 25,5 T50,5 T75,5 T100,5 V10 H0 Z\' /%3E%3C/svg%3E")',
                  backgroundSize: '50px 10px',
                  backgroundRepeat: 'repeat-x',
                }}
                animate={{ x: [0, -50] }}
                transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              />
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
              <span className="text-2xl font-bold leading-none">+</span>
              <span className="text-xs font-bold">4 oz</span>
              <span className="text-[9px] opacity-80">(118ml)</span>
            </div>
          </motion.div>

          {/* Action Buttons */}
          <div className="flex gap-4">
            <motion.div
              className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center cursor-pointer"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
            >
              <Minus className="w-4 h-4 text-rose-400" />
            </motion.div>
            <motion.div
              className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center cursor-pointer"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
            >
              <Pencil className="w-4 h-4 text-purple-400" />
            </motion.div>
          </div>
        </motion.div>

        {/* Toast */}
        <AnimatePresence>
          {showToast && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 5, scale: 0.95 }}
              className="bg-teal-500 text-white px-4 py-3 rounded-xl flex items-center gap-2 shadow-lg"
            >
              <motion.span
                className="text-base"
                animate={{ rotate: [0, -20, 20, 0] }}
                transition={{ duration: 0.5 }}
              >
                💧
              </motion.span>
              <span className="text-[11px] font-medium">Water added!</span>
              <motion.span
                className="ml-auto text-xs font-bold"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: 'spring' }}
              >
                +118ml
              </motion.span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default WaterTrackerScreen;
