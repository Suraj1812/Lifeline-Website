import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Play, ChefHat, Sparkles, Activity, ExternalLink, AlertCircle, ArrowRight } from 'lucide-react';
import type { ChatMessage, ChatActionType } from './types';
import { PROGRAM_INFO } from './types';

interface ChatbotMessageProps {
  message: ChatMessage;
  onActionClick?: (action: { type: ChatActionType; payload: string }) => void;
}

const ChatbotMessage: React.FC<ChatbotMessageProps> = ({ message, onActionClick }) => {
  const isUser = message.role === 'user';
  const isError = message.isError;

  // Get icon for action type
  const getActionIcon = (type: ChatActionType) => {
    switch (type) {
      case 'VIDEO':
        return <Play className="w-4 h-4" />;
      case 'RECIPE':
        return <ChefHat className="w-4 h-4" />;
      case 'RITUAL':
        return <Sparkles className="w-4 h-4" />;
      case 'TRACKER':
      case 'FEATURE':
        return <Activity className="w-4 h-4" />;
      default:
        return <ExternalLink className="w-4 h-4" />;
    }
  };

  // Handle action button click
  const handleActionClick = () => {
    if (message.action && onActionClick) {
      onActionClick({ type: message.action.type, payload: message.action.payload });
    }
  };

  // Format inline text with bold markdown support
  const formatInlineText = (text: string): React.ReactNode => {
    // Split by **bold** patterns
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        // Remove ** and render as bold
        return (
          <strong key={i} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return part;
    });
  };

  // Format message text with basic markdown support
  const formatText = (text: string) => {
    // Convert bullet points
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      // Check if line starts with bullet point
      const bulletMatch = line.match(/^[•\-\*]\s*(.+)/);
      if (bulletMatch) {
        return (
          <div key={idx} className="flex items-start gap-2 ml-2">
            <span className="text-brand-primary mt-1">•</span>
            <span>{formatInlineText(bulletMatch[1])}</span>
          </div>
        );
      }
      // Regular line
      return line ? <p key={idx} className={idx > 0 ? 'mt-2' : ''}>{formatInlineText(line)}</p> : null;
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className={`flex items-start gap-2 mb-3 ${isUser ? 'flex-row-reverse' : ''}`}
    >
      {/* Avatar */}
      {!isUser && (
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-primary to-brand-accent flex items-center justify-center flex-shrink-0">
          <span className="text-white text-xs font-bold">W</span>
        </div>
      )}

      {/* Message content */}
      <div className={`flex flex-col max-w-[80%] ${isUser ? 'items-end' : 'items-start'}`}>
        {/* Message bubble */}
        <div
          className={`
            rounded-2xl px-4 py-2.5 text-sm
            ${isUser
              ? 'bg-brand-primary text-white rounded-tr-sm'
              : isError
                ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 rounded-tl-sm border border-red-200 dark:border-red-800'
                : 'bg-gray-100 dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text rounded-tl-sm'
            }
          `}
        >
          {isError && (
            <div className="flex items-center gap-2 mb-2 text-red-500">
              <AlertCircle className="w-4 h-4" />
              <span className="text-xs font-medium">Error</span>
            </div>
          )}
          <div className="leading-relaxed">{formatText(message.text)}</div>
        </div>

        {/* Action button */}
        {message.action && !isUser && (
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            onClick={handleActionClick}
            className="mt-2 flex items-center gap-2 px-3 py-2 bg-brand-primary/10 dark:bg-brand-primary/20 text-brand-primary rounded-lg text-xs font-medium hover:bg-brand-primary/20 dark:hover:bg-brand-primary/30 transition-colors"
          >
            {getActionIcon(message.action.type)}
            <span>{message.action.title}</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </motion.button>
        )}

        {/* Program CTA */}
        {message.recommendation && !isUser && PROGRAM_INFO[message.recommendation.slug] && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-2 w-full"
          >
            <Link
              to={`/programs/${message.recommendation.slug}/enroll`}
              className="group flex items-center gap-2 px-3 py-2.5 bg-gradient-to-r from-brand-primary/10 to-brand-accent/10 dark:from-brand-primary/20 dark:to-brand-accent/20 border border-brand-primary/20 hover:border-brand-primary/40 rounded-lg transition-all"
            >
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-brand-primary to-brand-accent flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-brand-text dark:text-dark-text truncate">
                  {message.recommendation.name}
                </p>
                <p className="text-[10px] text-brand-textLight dark:text-dark-textLight truncate">
                  {PROGRAM_INFO[message.recommendation.slug].tagline}
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-brand-primary group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
            </Link>
          </motion.div>
        )}

        {/* Timestamp */}
        <span className={`text-[10px] mt-1 ${isUser ? 'text-gray-400' : 'text-gray-400 dark:text-gray-500'}`}>
          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </motion.div>
  );
};

export default ChatbotMessage;
