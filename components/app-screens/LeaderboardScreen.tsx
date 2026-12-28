import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Crown, Medal, Star, ChevronUp } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface LeaderboardScreenProps {
  className?: string;
}

const leaderboardData = [
  { rank: 1, name: 'Sarah M.', points: 2850, avatar: 'S', badge: 'gold' },
  { rank: 2, name: 'Mike R.', points: 2720, avatar: 'M', badge: 'silver' },
  { rank: 3, name: 'Elena K.', points: 2680, avatar: 'E', badge: 'bronze' },
  { rank: 4, name: 'James L.', points: 2540, avatar: 'J', badge: null },
  { rank: 5, name: 'Priya S.', points: 2480, avatar: 'P', badge: null },
  { rank: 6, name: 'You', points: 2320, avatar: 'Y', badge: null, isUser: true },
  { rank: 7, name: 'Carlos D.', points: 2180, avatar: 'C', badge: null },
];

const podiumColors = {
  gold: 'from-yellow-400 to-yellow-600',
  silver: 'from-gray-300 to-gray-500',
  bronze: 'from-orange-400 to-orange-600',
};

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({ className = '' }) => {
  const [animationKey, setAnimationKey] = useState(0);
  const [countedPoints, setCountedPoints] = useState<number[]>([0, 0, 0]);

  useEffect(() => {
    // Animate points counting
    const duration = 2000;
    const steps = 50;
    const interval = duration / steps;
    let step = 0;

    const countInterval = setInterval(() => {
      step++;
      setCountedPoints([
        Math.round((leaderboardData[0].points * step) / steps),
        Math.round((leaderboardData[1].points * step) / steps),
        Math.round((leaderboardData[2].points * step) / steps),
      ]);
      if (step >= steps) clearInterval(countInterval);
    }, interval);

    // Reset animation periodically
    const resetInterval = setInterval(() => {
      setAnimationKey((prev) => prev + 1);
      setCountedPoints([0, 0, 0]);
    }, 20000);

    return () => {
      clearInterval(countInterval);
      clearInterval(resetInterval);
    };
  }, [animationKey]);

  return (
    <motion.div
      key={animationKey}
      className={`w-full h-full bg-gradient-to-b from-gray-900 via-gray-800 to-gray-900 ${className}`}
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
      <div className="px-4 py-4">
        {/* Header */}
        <motion.div
          className="flex items-center justify-between mb-6"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div>
            <p className="font-bold text-white text-lg">Leaderboard</p>
            <p className="text-xs text-gray-400">This Week's Top Performers</p>
          </div>
          <motion.div
            className="w-10 h-10 bg-yellow-500/20 rounded-xl flex items-center justify-center"
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, delay: 1 }}
          >
            <Trophy className="w-5 h-5 text-yellow-500" />
          </motion.div>
        </motion.div>

        {/* Podium */}
        <motion.div
          className="flex items-end justify-center gap-2 mb-6 h-36"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          {/* 2nd Place */}
          <motion.div
            className="flex flex-col items-center"
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.5, ease: premiumEase }}
          >
            <motion.div
              className="w-14 h-14 rounded-full bg-gradient-to-br from-gray-300 to-gray-500 flex items-center justify-center text-white font-bold text-lg mb-2 border-2 border-gray-400"
              whileHover={{ scale: 1.1 }}
            >
              M
            </motion.div>
            <div className="w-20 h-20 bg-gradient-to-b from-gray-600 to-gray-700 rounded-t-lg flex flex-col items-center justify-center">
              <Medal className="w-5 h-5 text-gray-300" />
              <span className="text-lg font-bold text-white">2</span>
              <motion.span className="text-[10px] text-gray-300">
                {countedPoints[1]}
              </motion.span>
            </div>
          </motion.div>

          {/* 1st Place */}
          <motion.div
            className="flex flex-col items-center"
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.5, ease: premiumEase }}
          >
            <motion.div
              className="absolute -top-2"
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 1, type: 'spring' }}
            >
              <Crown className="w-6 h-6 text-yellow-400" />
            </motion.div>
            <motion.div
              className="w-16 h-16 rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 flex items-center justify-center text-white font-bold text-xl mb-2 border-2 border-yellow-300"
              animate={{
                boxShadow: [
                  '0 0 0 0 rgba(234, 179, 8, 0)',
                  '0 0 0 10px rgba(234, 179, 8, 0.3)',
                  '0 0 0 0 rgba(234, 179, 8, 0)',
                ],
              }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              S
            </motion.div>
            <div className="w-24 h-28 bg-gradient-to-b from-yellow-500 to-yellow-600 rounded-t-lg flex flex-col items-center justify-center">
              <Trophy className="w-6 h-6 text-yellow-200" />
              <span className="text-xl font-bold text-white">1</span>
              <motion.span className="text-xs text-yellow-100">
                {countedPoints[0]}
              </motion.span>
            </div>
          </motion.div>

          {/* 3rd Place */}
          <motion.div
            className="flex flex-col items-center"
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.7, duration: 0.5, ease: premiumEase }}
          >
            <motion.div
              className="w-14 h-14 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white font-bold text-lg mb-2 border-2 border-orange-300"
              whileHover={{ scale: 1.1 }}
            >
              E
            </motion.div>
            <div className="w-20 h-16 bg-gradient-to-b from-orange-600 to-orange-700 rounded-t-lg flex flex-col items-center justify-center">
              <Star className="w-5 h-5 text-orange-200" />
              <span className="text-lg font-bold text-white">3</span>
              <motion.span className="text-[10px] text-orange-200">
                {countedPoints[2]}
              </motion.span>
            </div>
          </motion.div>
        </motion.div>

        {/* Rankings List */}
        <motion.div
          className="space-y-2"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: { staggerChildren: 0.1, delayChildren: 1 },
            },
          }}
        >
          {leaderboardData.slice(3).map((user, i) => (
            <motion.div
              key={user.rank}
              variants={{
                hidden: { opacity: 0, x: -30 },
                visible: { opacity: 1, x: 0 },
              }}
              className={`flex items-center gap-3 p-3 rounded-xl ${
                user.isUser
                  ? 'bg-gradient-to-r from-teal-500/20 to-teal-600/20 border border-teal-500/30'
                  : 'bg-gray-800/50'
              }`}
            >
              <span className="text-sm font-bold text-gray-400 w-6 text-center">
                {user.rank}
              </span>
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold ${
                  user.isUser ? 'bg-teal-500' : 'bg-gray-600'
                }`}
              >
                {user.avatar}
              </div>
              <div className="flex-1">
                <p className={`font-medium text-sm ${user.isUser ? 'text-teal-400' : 'text-white'}`}>
                  {user.name}
                  {user.isUser && (
                    <span className="ml-2 text-[10px] bg-teal-500/30 px-2 py-0.5 rounded-full">
                      That's you!
                    </span>
                  )}
                </p>
                <p className="text-xs text-gray-400">{user.points.toLocaleString()} pts</p>
              </div>
              {user.isUser && (
                <motion.div
                  className="flex items-center gap-1 text-green-400 text-xs"
                  animate={{ y: [0, -3, 0] }}
                  transition={{ duration: 1, repeat: Infinity }}
                >
                  <ChevronUp className="w-4 h-4" />
                  <span>+3</span>
                </motion.div>
              )}
            </motion.div>
          ))}
        </motion.div>

        {/* Your Progress */}
        <motion.div
          className="mt-4 p-3 bg-gradient-to-r from-purple-500/20 to-pink-500/20 rounded-xl border border-purple-500/30"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.5 }}
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-purple-500/30 rounded-lg flex items-center justify-center">
              <Star className="w-4 h-4 text-purple-400" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-purple-300">530 pts to next rank</p>
              <div className="h-2 bg-gray-700 rounded-full mt-1 overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: '65%' }}
                  transition={{ duration: 1.5, delay: 1.8 }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default LeaderboardScreen;
