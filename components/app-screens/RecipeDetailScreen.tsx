import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, Heart, Clock, Flame, Users, Check, Leaf, Zap, Apple } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface RecipeDetailScreenProps {
  className?: string;
}

const nutritionFacts = [
  { label: 'Calories', value: '450', unit: 'cal', color: 'bg-orange-100', textColor: 'text-orange-600' },
  { label: 'Protein', value: '15', unit: 'g', color: 'bg-red-100', textColor: 'text-red-600' },
  { label: 'Carbs', value: '62', unit: 'g', color: 'bg-blue-100', textColor: 'text-blue-600' },
  { label: 'Fat', value: '18', unit: 'g', color: 'bg-purple-100', textColor: 'text-purple-600' },
];

const healthBenefits = [
  { label: 'Boosts Energy', icon: Zap, color: 'text-yellow-500', bg: 'bg-yellow-50' },
  { label: 'High in Fiber', icon: Leaf, color: 'text-green-500', bg: 'bg-green-50' },
  { label: 'Antioxidant Rich', icon: Apple, color: 'text-red-500', bg: 'bg-red-50' },
];

const ingredients = [
  { name: 'Fresh spinach', amount: '2 cups', checked: true },
  { name: 'Ripe banana', amount: '1 medium', checked: true },
  { name: 'Almond milk', amount: '1 cup', checked: false },
  { name: 'Chia seeds', amount: '1 tbsp', checked: false },
  { name: 'Honey', amount: '1 tsp', checked: false },
  { name: 'Granola', amount: '1/4 cup', checked: false },
];

const instructions = [
  'Blend spinach, banana, and almond milk until smooth',
  'Pour into a bowl and add chia seeds',
  'Top with fresh berries and granola',
  'Drizzle honey on top and serve immediately',
];

export const RecipeDetailScreen: React.FC<RecipeDetailScreenProps> = ({ className = '' }) => {
  const [animationKey, setAnimationKey] = useState(0);
  const [checkedItems, setCheckedItems] = useState<Set<number>>(new Set([0, 1]));

  useEffect(() => {
    // Animate ingredient checks
    const checkInterval = setInterval(() => {
      setCheckedItems((prev) => {
        const next = new Set(prev);
        const unchecked = ingredients.map((_, i) => i).filter((i) => !next.has(i));
        if (unchecked.length > 0) {
          next.add(unchecked[0]);
        } else {
          return new Set([0, 1]);
        }
        return next;
      });
    }, 2500);

    // Reset animation periodically
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
      setCheckedItems(new Set([0, 1]));
    }, 18000);

    return () => {
      clearInterval(checkInterval);
      clearInterval(resetInterval);
    };
  }, [animationKey]);

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gray-50 flex flex-col ${className}`}>
      {/* Status Bar */}
      <div className="flex justify-between items-center px-4 pt-2 text-[10px] text-gray-500">
        <span>9:41</span>
        <div className="flex gap-1">
          <div className="w-1 h-2 bg-gray-500 rounded-sm" />
          <div className="w-1 h-2.5 bg-gray-500 rounded-sm" />
          <div className="w-1 h-3 bg-gray-400 rounded-sm" />
        </div>
      </div>

      {/* Hero Image Area */}
      <motion.div
        className="relative h-28 mx-4 mt-2 rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-400 to-teal-500"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        {/* Pattern overlay */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-2 left-4 w-8 h-8 rounded-full bg-white/30" />
          <div className="absolute top-8 right-8 w-4 h-4 rounded-full bg-white/20" />
          <div className="absolute bottom-4 left-1/3 w-6 h-6 rounded-full bg-white/25" />
        </div>

        {/* Content */}
        <div className="absolute inset-0 flex items-center justify-between px-4">
          <div>
            <motion.span
              className="text-[10px] bg-white/30 text-white px-2 py-0.5 rounded-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              Breakfast
            </motion.span>
            <motion.h2
              className="text-lg font-bold text-white mt-1"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              Green Smoothie Bowl
            </motion.h2>
            <motion.div
              className="flex items-center gap-3 mt-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
            >
              <div className="flex items-center gap-1 text-white/90 text-[9px]">
                <Clock className="w-3 h-3" />
                <span>10 min</span>
              </div>
              <div className="flex items-center gap-1 text-white/90 text-[9px]">
                <Users className="w-3 h-3" />
                <span>1 serving</span>
              </div>
            </motion.div>
          </div>
          <motion.div
            className="text-5xl"
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.3, type: 'spring' }}
          >
            🥗
          </motion.div>
        </div>

        {/* Back button */}
        <motion.div
          className="absolute top-2 left-2 w-7 h-7 bg-white/30 backdrop-blur rounded-full flex items-center justify-center"
          whileTap={{ scale: 0.95 }}
        >
          <ChevronLeft className="w-4 h-4 text-white" />
        </motion.div>

        {/* Heart button */}
        <motion.div
          className="absolute top-2 right-2 w-7 h-7 bg-white/30 backdrop-blur rounded-full flex items-center justify-center"
          whileTap={{ scale: 0.95 }}
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <Heart className="w-3.5 h-3.5 text-white fill-white" />
        </motion.div>
      </motion.div>

      {/* Content */}
      <div className="flex-1 px-4 py-3 overflow-auto">
        {/* Nutrition Facts */}
        <motion.div
          className="grid grid-cols-4 gap-2 mb-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          {nutritionFacts.map((fact, i) => (
            <motion.div
              key={fact.label}
              className={`${fact.color} rounded-xl p-2 text-center`}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.4 + i * 0.1 }}
            >
              <p className={`text-sm font-bold ${fact.textColor}`}>{fact.value}</p>
              <p className="text-[8px] text-gray-500">{fact.label}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Health Benefits */}
        <motion.div
          className="mb-3"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <p className="text-[10px] font-semibold text-gray-800 mb-2">Health Benefits</p>
          <div className="flex gap-2">
            {healthBenefits.map((benefit, i) => (
              <motion.div
                key={benefit.label}
                className={`${benefit.bg} px-2 py-1 rounded-full flex items-center gap-1`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 + i * 0.1 }}
              >
                <benefit.icon className={`w-3 h-3 ${benefit.color}`} />
                <span className="text-[8px] text-gray-600">{benefit.label}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Ingredients */}
        <motion.div
          className="bg-white rounded-2xl p-3 shadow-sm mb-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-gray-800">Ingredients</p>
            <span className="text-[9px] text-teal-500">
              {checkedItems.size}/{ingredients.length} ready
            </span>
          </div>
          <div className="space-y-1.5">
            {ingredients.map((item, i) => {
              const isChecked = checkedItems.has(i);
              return (
                <motion.div
                  key={i}
                  className="flex items-center gap-2"
                  initial={{ opacity: 0, x: -5 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.7 + i * 0.05 }}
                >
                  <motion.div
                    className={`w-4 h-4 rounded flex items-center justify-center ${
                      isChecked ? 'bg-teal-500' : 'border border-gray-300'
                    }`}
                    animate={isChecked ? { scale: [1.2, 1] } : {}}
                    transition={{ duration: 0.2 }}
                  >
                    {isChecked && <Check className="w-3 h-3 text-white" />}
                  </motion.div>
                  <span className={`flex-1 text-[10px] ${isChecked ? 'text-gray-400 line-through' : 'text-gray-700'}`}>
                    {item.name}
                  </span>
                  <span className="text-[9px] text-gray-400">{item.amount}</span>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Instructions */}
        <motion.div
          className="bg-white rounded-2xl p-3 shadow-sm"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <p className="text-xs font-bold text-gray-800 mb-2">Instructions</p>
          <div className="space-y-2">
            {instructions.map((step, i) => (
              <motion.div
                key={i}
                className="flex gap-2"
                initial={{ opacity: 0, x: -5 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.9 + i * 0.1 }}
              >
                <div className="w-5 h-5 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
                  <span className="text-[9px] font-bold text-teal-600">{i + 1}</span>
                </div>
                <p className="text-[9px] text-gray-600 pt-0.5">{step}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Start Cooking Button */}
        <motion.button
          className="w-full mt-3 py-2.5 bg-gradient-to-r from-teal-500 to-emerald-500 text-white rounded-xl font-semibold text-xs shadow-lg"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          Start Cooking
        </motion.button>
      </div>
    </motion.div>
  );
};

export default RecipeDetailScreen;
