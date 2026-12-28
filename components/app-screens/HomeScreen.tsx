import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Menu, Home, Grid, Users, Circle } from 'lucide-react';

interface HomeScreenProps {
  className?: string;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ className = '' }) => {
  const [animationKey, setAnimationKey] = useState(0);

  useEffect(() => {
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
    }, 20000);
    return () => clearInterval(resetInterval);
  }, []);

  return (
    <motion.div key={animationKey} className={`w-full h-full bg-gray-50 flex flex-col ${className}`}>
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
        <Menu className="w-5 h-5 text-gray-500" />
        <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-sm">
          👤
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-4 pb-2 flex flex-col">
        {/* Our Experts */}
        <motion.div
          className="mb-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <h2 className="text-xs font-bold text-gray-800 mb-2">Our Experts</h2>
          <div className="flex gap-3">
            {[
              { name: 'Miguelina H...', role: 'Life Therapy', color: 'bg-yellow-100' },
              { name: 'Viveka M.', role: 'Counselling', color: 'bg-blue-100' },
            ].map((expert, i) => (
              <motion.div
                key={i}
                className="w-20"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.1 }}
              >
                <div className={`w-full h-16 ${expert.color} rounded-xl mb-1.5 flex items-center justify-center`}>
                  <span className="text-xl">👩‍⚕️</span>
                </div>
                <p className="text-[9px] font-semibold text-gray-800 truncate">{expert.name}</p>
                <p className="text-[8px] text-teal-600">{expert.role}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Wellness Tracker */}
        <motion.div
          className="flex-1"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="text-xs font-bold text-gray-800 mb-2">Wellness Tracker</h2>
          <div className="grid grid-cols-2 gap-2">
            {/* Rituals */}
            <motion.div
              className="bg-amber-50 rounded-xl p-3"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <div className="flex items-center gap-2 mb-1">
                <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
                  <div className="w-4 h-4 rounded-full border-2 border-rose-400 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 bg-rose-400 rounded-full" />
                  </div>
                </div>
                <span className="text-[10px] font-medium text-gray-700">0/4 done</span>
              </div>
              <p className="text-[9px] text-gray-500">Rituals</p>
            </motion.div>

            {/* Mood */}
            <motion.div
              className="bg-purple-50 rounded-xl p-3"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.35 }}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-lg">🐼</span>
                <span className="text-[10px] font-medium text-gray-700">1 logged</span>
              </div>
              <p className="text-[9px] text-gray-500">Mood</p>
            </motion.div>

            {/* Hydration */}
            <motion.div
              className="bg-cyan-50 rounded-xl p-3"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.4 }}
            >
              <div className="flex items-center gap-2 mb-1">
                <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
                  <span className="text-xs">💧</span>
                </div>
                <span className="text-[10px] font-medium text-gray-700">0/2000</span>
              </div>
              <p className="text-[9px] text-gray-500">Hydration</p>
            </motion.div>

            {/* pH Level */}
            <motion.div
              className="bg-emerald-50 rounded-xl p-3"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.45 }}
            >
              <div className="flex items-center gap-2 mb-1">
                <div className="w-6 h-6 bg-white rounded-full flex items-center justify-center">
                  <span className="text-xs">⚗️</span>
                </div>
                <span className="text-[10px] font-medium text-gray-700">pH: 7.0</span>
              </div>
              <p className="text-[9px] text-gray-500">pH Level</p>
            </motion.div>
          </div>
        </motion.div>
      </div>

      {/* Bottom Navigation */}
      <div className="flex items-center justify-around py-2 px-3 bg-white border-t border-gray-100">
        {[
          { icon: <Home className="w-5 h-5" />, label: 'Home', active: true },
          { icon: <Grid className="w-5 h-5" />, label: 'Program', active: false },
          { icon: <div className="w-6 h-6 bg-gradient-to-br from-rose-400 to-orange-400 rounded-full" />, label: 'Welly', active: false },
          { icon: <Users className="w-5 h-5" />, label: 'Community', active: false },
          { icon: <Circle className="w-5 h-5" />, label: 'Rituals', active: false },
        ].map((item, i) => (
          <div key={i} className="flex flex-col items-center">
            <div className={item.active ? 'text-teal-500' : 'text-gray-400'}>
              {item.icon}
            </div>
            <span className={`text-[8px] ${item.active ? 'text-teal-500' : 'text-gray-400'}`}>
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

export default HomeScreen;
