import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, Clock, Flame, Leaf } from 'lucide-react';

interface MealPlanScreenProps {
  className?: string;
}

const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const mealsData: Record<string, { meals: Array<{ name: string; time: string; emoji: string; calories: number }>; macros: { calories: number; protein: number; carbs: number; fat: number } }> = {
  Mon: {
    meals: [
      { name: 'Green Smoothie Bowl', time: '7:30 AM', emoji: '🥗', calories: 320 },
      { name: 'Quinoa Buddha Bowl', time: '12:30 PM', emoji: '🥙', calories: 480 },
      { name: 'Lentil Soup', time: '6:30 PM', emoji: '🍲', calories: 360 },
    ],
    macros: { calories: 1160, protein: 45, carbs: 156, fat: 38 },
  },
  Tue: {
    meals: [
      { name: 'Overnight Oats', time: '7:30 AM', emoji: '🥣', calories: 350 },
      { name: 'Mediterranean Wrap', time: '12:30 PM', emoji: '🌯', calories: 420 },
      { name: 'Vegetable Stir Fry', time: '6:30 PM', emoji: '🥦', calories: 380 },
    ],
    macros: { calories: 1150, protein: 42, carbs: 148, fat: 40 },
  },
  Wed: {
    meals: [
      { name: 'Avocado Toast', time: '7:30 AM', emoji: '🥑', calories: 380 },
      { name: 'Asian Salad Bowl', time: '12:30 PM', emoji: '🥗', calories: 390 },
      { name: 'Chickpea Curry', time: '6:30 PM', emoji: '🍛', calories: 420 },
    ],
    macros: { calories: 1190, protein: 48, carbs: 142, fat: 44 },
  },
  Thu: {
    meals: [
      { name: 'Protein Pancakes', time: '7:30 AM', emoji: '🥞', calories: 340 },
      { name: 'Grain Bowl', time: '12:30 PM', emoji: '🍚', calories: 410 },
      { name: 'Veggie Pasta', time: '6:30 PM', emoji: '🍝', calories: 390 },
    ],
    macros: { calories: 1140, protein: 44, carbs: 150, fat: 36 },
  },
  Fri: {
    meals: [
      { name: 'Fruit Parfait', time: '7:30 AM', emoji: '🫐', calories: 280 },
      { name: 'Veggie Wrap', time: '12:30 PM', emoji: '🌯', calories: 450 },
      { name: 'Tofu Stir Fry', time: '6:30 PM', emoji: '🥢', calories: 400 },
    ],
    macros: { calories: 1130, protein: 46, carbs: 138, fat: 42 },
  },
};

export const MealPlanScreen: React.FC<MealPlanScreenProps> = ({ className = '' }) => {
  const [selectedDay, setSelectedDay] = useState('Wed');
  const [animationKey, setAnimationKey] = useState(0);

  useEffect(() => {
    const dayInterval = setInterval(() => {
      const days = Object.keys(mealsData);
      setSelectedDay((prev) => {
        const currentIndex = days.indexOf(prev);
        return days[(currentIndex + 1) % days.length];
      });
    }, 4000);

    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
      setSelectedDay('Wed');
    }, 20000);

    return () => {
      clearInterval(dayInterval);
      clearInterval(resetInterval);
    };
  }, [animationKey]);

  const currentDayData = mealsData[selectedDay] || mealsData['Wed'];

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
        <div className="text-center">
          <p className="text-[11px] font-bold text-gray-800">Meal Plan</p>
          <p className="text-[7px] text-gray-400">Week of Jan 15</p>
        </div>
        <div className="w-5 h-5 bg-emerald-100 rounded-md flex items-center justify-center">
          <Leaf className="w-3 h-3 text-emerald-500" />
        </div>
      </div>

      {/* Day Selector */}
      <div className="flex gap-1 px-3 mb-2">
        {weekDays.map((day) => {
          const isSelected = day === selectedDay;
          return (
            <motion.button
              key={day}
              className={`flex-1 py-1 rounded-lg text-[8px] font-medium transition-all ${
                isSelected
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white text-gray-600'
              }`}
              whileTap={{ scale: 0.95 }}
            >
              {day}
            </motion.button>
          );
        })}
      </div>

      {/* Macros Summary */}
      <AnimatePresence mode="wait">
        <motion.div
          key={selectedDay}
          className="grid grid-cols-4 gap-1.5 px-3 mb-2"
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -5 }}
        >
          {[
            { label: 'Cal', value: currentDayData.macros.calories, color: 'text-orange-500', bg: 'bg-orange-50' },
            { label: 'Protein', value: `${currentDayData.macros.protein}g`, color: 'text-red-500', bg: 'bg-red-50' },
            { label: 'Carbs', value: `${currentDayData.macros.carbs}g`, color: 'text-blue-500', bg: 'bg-blue-50' },
            { label: 'Fat', value: `${currentDayData.macros.fat}g`, color: 'text-purple-500', bg: 'bg-purple-50' },
          ].map((macro) => (
            <div
              key={macro.label}
              className={`${macro.bg} rounded-lg p-1.5 text-center`}
            >
              <div className={`${macro.color} text-sm font-bold`}>{macro.value}</div>
              <p className="text-[6px] text-gray-500">{macro.label}</p>
            </div>
          ))}
        </motion.div>
      </AnimatePresence>

      {/* Meals List */}
      <div className="flex-1 px-3 overflow-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={selectedDay}
            className="space-y-1.5"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.08 } },
            }}
          >
            {currentDayData.meals.map((meal, i) => (
              <motion.div
                key={`${selectedDay}-${i}`}
                variants={{
                  hidden: { opacity: 0, x: -10 },
                  visible: { opacity: 1, x: 0 },
                }}
                className="bg-white rounded-xl p-2 flex items-center gap-2"
              >
                <div className="w-8 h-8 bg-gray-50 rounded-lg flex items-center justify-center text-base">
                  {meal.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[9px] font-semibold text-gray-800 truncate">{meal.name}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <div className="flex items-center gap-0.5 text-[7px] text-gray-400">
                      <Clock className="w-2 h-2" />
                      {meal.time}
                    </div>
                    <div className="flex items-center gap-0.5 text-[7px] text-orange-500">
                      <Flame className="w-2 h-2" />
                      {meal.calories}
                    </div>
                  </div>
                </div>
                <div className="w-5 h-5 bg-emerald-500 rounded-md flex items-center justify-center">
                  <span className="text-white text-[8px]">→</span>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </AnimatePresence>

        {/* Recipe Banner */}
        <motion.div
          className="mt-2 p-2 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-xl text-white"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <div className="flex items-center gap-2">
            <span className="text-base">🍽️</span>
            <div className="flex-1">
              <p className="text-[7px] opacity-80">Try something new</p>
              <p className="text-[9px] font-semibold">50+ plant-based recipes</p>
            </div>
            <span className="text-[10px]">→</span>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default MealPlanScreen;
