import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Send, Phone } from 'lucide-react';

interface ChatbotInputProps {
  onSend: (message: string) => void;
  /**
   * Optional callback request handler. When undefined (e.g. on /lp/* ad
   * landing pages per Rev 2 / C-1), the "Request Callback" button is hidden
   * so the Welly chat does NOT bypass the hardened /api/landing/lead path.
   */
  onRequestCallback?: () => void;
  disabled?: boolean;
  isLoading?: boolean;
}

const ChatbotInput: React.FC<ChatbotInputProps> = ({
  onSend,
  onRequestCallback,
  disabled = false,
  isLoading = false,
}) => {
  const [message, setMessage] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-focus on mount
  useEffect(() => {
    if (inputRef.current && !disabled) {
      inputRef.current.focus();
    }
  }, [disabled]);

  // Handle submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim() && !disabled && !isLoading) {
      onSend(message.trim());
      setMessage('');
      // Reset textarea height
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
      }
    }
  };

  // Handle key press (Enter to send, Shift+Enter for new line)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Auto-resize textarea
  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value);
    // Auto-resize
    if (inputRef.current) {
      inputRef.current.style.height = 'auto';
      inputRef.current.style.height = Math.min(inputRef.current.scrollHeight, 100) + 'px';
    }
  };

  return (
    <div className="border-t border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-3">
      {/* Quick action button — hidden on /lp/* (onRequestCallback undefined) */}
      {onRequestCallback && (
        <div className="flex items-center gap-2 mb-2">
          <button
            onClick={onRequestCallback}
            disabled={disabled || isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-brand-primary bg-brand-primary/10 dark:bg-brand-primary/20 rounded-full hover:bg-brand-primary/20 dark:hover:bg-brand-primary/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Phone className="w-3 h-3" />
            Request Callback
          </button>
        </div>
      )}

      {/* Input form */}
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <div className="flex-1 relative">
          <textarea
            ref={inputRef}
            value={message}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            disabled={disabled || isLoading}
            rows={1}
            className="
              w-full px-4 py-2.5 pr-10 rounded-xl
              border border-gray-200 dark:border-dark-border
              bg-gray-50 dark:bg-dark-bg
              text-brand-text dark:text-dark-text
              placeholder-gray-400 dark:placeholder-gray-500
              focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary
              disabled:opacity-50 disabled:cursor-not-allowed
              resize-none overflow-hidden
              text-sm
            "
            style={{ minHeight: '44px', maxHeight: '100px' }}
          />
        </div>

        {/* Send button */}
        <motion.button
          type="submit"
          disabled={!message.trim() || disabled || isLoading}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="
            w-11 h-11 rounded-xl
            bg-brand-primary text-white
            flex items-center justify-center
            disabled:opacity-50 disabled:cursor-not-allowed
            hover:bg-brand-primary-dark transition-colors
            flex-shrink-0
          "
        >
          {isLoading ? (
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
            />
          ) : (
            <Send className="w-5 h-5" />
          )}
        </motion.button>
      </form>

      {/* Hint text */}
      <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-2 text-center">
        Press Enter to send, Shift+Enter for new line
      </p>
    </div>
  );
};

export default ChatbotInput;
