import React from 'react';
import { motion } from 'framer-motion';

const ChatbotTypingIndicator: React.FC = () => {
  const dotVariants = {
    initial: { y: 0 },
    animate: { y: -6 },
  };

  const dotTransition = {
    duration: 0.4,
    repeat: Infinity,
    repeatType: 'reverse' as const,
    ease: 'easeInOut',
  };

  return (
    <div className="flex items-start gap-2 mb-3">
      {/* Bot avatar */}
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-primary to-brand-accent flex items-center justify-center flex-shrink-0">
        <span className="text-white text-xs font-bold">W</span>
      </div>

      {/* Typing bubble */}
      <div className="bg-gray-100 dark:bg-dark-bgSecondary rounded-2xl rounded-tl-sm px-4 py-3">
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((index) => (
            <motion.div
              key={index}
              className="w-2 h-2 rounded-full bg-brand-primary/60"
              variants={dotVariants}
              initial="initial"
              animate="animate"
              transition={{
                ...dotTransition,
                delay: index * 0.15,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ChatbotTypingIndicator;
