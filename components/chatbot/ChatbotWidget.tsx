import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useChatLiftOverEnroll } from '@/hooks/useChatLiftOverEnroll';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle, X, Minimize2 } from 'lucide-react';
import ChatbotMessage from './ChatbotMessage';
import ChatbotInput from './ChatbotInput';
import ChatbotTypingIndicator from './ChatbotTypingIndicator';
import ChatbotCallbackForm from './ChatbotCallbackForm';
import {
  ChatMessage,
  ChatHistoryItem,
  ChatbotApiResponse,
  ChatbotReply,
  ChatActionType,
  CHATBOT_API_URL,
  SUPABASE_ANON_KEY,
  STORAGE_KEYS,
  WELCOME_MESSAGE,
  generateMessageId,
  buildPromptContext,
  parseRecommendation,
} from './types';
import { trackChatbotInteraction } from '@/services/analytics';
import { safeNavigationUrl } from '@/utils/safeNavigationUrl';

/**
 * Rev 2 / C-2: on /lp/* ad landing pages, Welly must NOT recommend other
 * programs (violates "no outbound" rule) and must NOT reveal pricing
 * (violates "trust first" rule). We strip $amounts and recommendation
 * cards client-side before rendering.
 */
function sanitizeForLandingPage(text: string): string {
  // Strip US dollar figures: "$600", "$1,250", "$1,250.00". Replace with a
  // neutral placeholder so sentence structure survives.
  return text.replace(/\$\s?\d[\d,]*(?:\.\d+)?/g, 'our team can share pricing');
}

const ChatbotWidget: React.FC = () => {
  // State
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [isLoading, setIsLoading] = useState(false);
  const [showCallbackForm, setShowCallbackForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasUnread, setHasUnread] = useState(false);

  // Rev 2 / C-1 + C-2: detect /lp/* to scope Welly behavior.
  const location = useLocation();
  const isLandingPage = location.pathname.startsWith('/lp/');
  // Phones, program pages: the button moves up while it would cover the price box's Enroll button.
  const fabLift = useChatLiftOverEnroll(location.pathname, isOpen);

  // Refs
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const lastMessageRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Load chat history from localStorage on mount
  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem(STORAGE_KEYS.CHAT_HISTORY);
      const wasMinimized = localStorage.getItem(STORAGE_KEYS.CHAT_MINIMIZED);

      if (savedHistory) {
        const parsed = JSON.parse(savedHistory);
        // Convert timestamp strings back to Date objects
        const restoredMessages = parsed.map((msg: ChatMessage & { timestamp: string }) => ({
          ...msg,
          timestamp: new Date(msg.timestamp),
        }));
        if (restoredMessages.length > 0) {
          setMessages(restoredMessages);
        }
      }

      if (wasMinimized === 'true') {
        setIsMinimized(true);
      }
    } catch (err) {
      console.error('Failed to restore chat history:', err);
    }
  }, []);

  // Save chat history to localStorage when messages change
  useEffect(() => {
    if (messages.length > 1) {
      // Only save if we have more than the welcome message
      try {
        localStorage.setItem(STORAGE_KEYS.CHAT_HISTORY, JSON.stringify(messages));
      } catch (err) {
        console.error('Failed to save chat history:', err);
      }
    }
  }, [messages]);

  // Save minimized state
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CHAT_MINIMIZED, String(isMinimized));
  }, [isMinimized]);

  // Auto-scroll to show the latest message from its top
  useEffect(() => {
    if (lastMessageRef.current && messagesContainerRef.current && isOpen && !isMinimized) {
      // Scroll to show the top of the last message
      const container = messagesContainerRef.current;
      const lastMessage = lastMessageRef.current;
      const containerRect = container.getBoundingClientRect();
      const messageRect = lastMessage.getBoundingClientRect();

      // Calculate scroll position to show top of last message with some padding
      const scrollTop = lastMessage.offsetTop - 16; // 16px padding from top
      container.scrollTo({ top: scrollTop, behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen, isMinimized]);

  // Clear unread when opening chat
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setHasUnread(false);
    }
  }, [isOpen, isMinimized]);

  // Build history for API request
  const buildHistoryForApi = useCallback((): ChatHistoryItem[] => {
    return messages
      .filter((msg) => msg.id !== 'welcome') // Exclude welcome message
      .slice(-10) // Last 10 messages for context
      .map((msg) => ({
        role: msg.role,
        text: msg.text,
      }));
  }, [messages]);

  // Send message to API
  const sendMessage = useCallback(
    async (userMessage: string) => {
      // Add user message to chat
      const userMsg: ChatMessage = {
        id: generateMessageId(),
        role: 'user',
        text: userMessage,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      setError(null);

      // Cancel any pending request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      try {
        // Prepend the page-aware context (LP-scoped when on /lp/*, otherwise
        // the default site-wide prospect context).
        const contextualQuestion = buildPromptContext(location.pathname) + userMessage;

        // The Supabase edge function intermittently returns 503 (cold start /
        // upstream LLM timeout). Retry transient 5xx + network failures so a
        // single hiccup doesn't surface as a "trouble connecting" error.
        const signal = abortControllerRef.current.signal;
        const MAX_ATTEMPTS = 3;
        let response: Response | null = null;
        for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
          try {
            response = await fetch(CHATBOT_API_URL, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'apikey': SUPABASE_ANON_KEY,
              },
              body: JSON.stringify({
                user_question: contextualQuestion,
                history: buildHistoryForApi(),
              }),
              signal,
            });
            // Success or a non-transient error → stop. Only 5xx is retried.
            if (response.ok || response.status < 500 || attempt === MAX_ATTEMPTS) break;
          } catch (fetchErr) {
            // User cancelled → bubble up; otherwise retry unless it's the last try.
            if (fetchErr instanceof Error && fetchErr.name === 'AbortError') throw fetchErr;
            if (attempt === MAX_ATTEMPTS) throw fetchErr;
          }
          // Backoff (600ms, 1200ms), abort-aware.
          await new Promise((r) => setTimeout(r, attempt * 600));
          if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
        }

        if (!response || !response.ok) {
          throw new Error(`API error: ${response ? response.status : 'no response'}`);
        }

        const data: ChatbotApiResponse = await response.json();

        // Parse the reply JSON string
        let parsedReply: ChatbotReply;
        try {
          parsedReply = JSON.parse(data.reply);
        } catch {
          // If parsing fails, treat reply as plain text
          parsedReply = { text: data.reply };
        }

        // Parse recommendation from response
        const { cleanText, recommendation } = parseRecommendation(parsedReply.text);

        // Rev 2 / C-2: on /lp/*, strip pricing + suppress program recommendations.
        const displayText = isLandingPage ? sanitizeForLandingPage(cleanText) : cleanText;
        const displayRecommendation = isLandingPage ? null : recommendation;

        // Add bot response to chat
        const botMsg: ChatMessage = {
          id: generateMessageId(),
          role: 'assistant',
          text: displayText,
          timestamp: new Date(),
          action: parsedReply.action || null,
          recommendation: displayRecommendation,
        };
        setMessages((prev) => [...prev, botMsg]);

        // Track message sent
        trackChatbotInteraction('message_sent', messages.length + 2); // +2 for user msg + bot response

        // Set unread if chat is closed/minimized
        if (!isOpen || isMinimized) {
          setHasUnread(true);
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return; // Request was cancelled, don't show error
        }

        console.error('Chatbot API error:', err);

        // Add error message
        const errorMsg: ChatMessage = {
          id: generateMessageId(),
          role: 'assistant',
          text: "I'm sorry, I'm having trouble connecting right now. Please try again or request a callback to speak with our team.",
          timestamp: new Date(),
          isError: true,
        };
        setMessages((prev) => [...prev, errorMsg]);
        setError('Connection failed');
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    },
    [buildHistoryForApi, isOpen, isMinimized]
  );

  // Handle action button clicks
  const handleActionClick = useCallback(
    (action: { type: ChatActionType; payload: string }) => {
      // The payload is written by the language model: follow it only to https or a path on this site.
      const url = safeNavigationUrl(action.payload);
      switch (action.type) {
        case 'VIDEO':
          // Open video URL in new tab
          if (url) window.open(url, '_blank', 'noopener,noreferrer');
          break;
        case 'RECIPE':
        case 'RITUAL':
          // For now, just show that the content is available
          // In the future, this could open a modal or navigate to a page
          console.log(`${action.type} content:`, action.payload);
          break;
        case 'TRACKER':
        case 'FEATURE':
          // Navigate to app or relevant feature
          if (!url) break;
          if (url.startsWith('/')) {
            // An internal route
            window.location.href = url;
          } else {
            window.open(url, '_blank', 'noopener,noreferrer');
          }
          break;
        default:
          console.log('Unknown action type:', action.type);
      }
    },
    []
  );

  // Handle callback form success
  const handleCallbackSuccess = useCallback(() => {
    trackChatbotInteraction('callback_requested', messages.length);
    setShowCallbackForm(false);
    // Add a confirmation message
    const confirmMsg: ChatMessage = {
      id: generateMessageId(),
      role: 'assistant',
      text: "Great! I've submitted your callback request. Our wellness team will reach out to you shortly. Is there anything else I can help you with in the meantime?",
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, confirmMsg]);
  }, [messages.length]);

  // Toggle chat open/close
  const toggleChat = useCallback(() => {
    if (isMinimized) {
      trackChatbotInteraction('open', messages.length);
      setIsMinimized(false);
    } else {
      if (!isOpen) {
        trackChatbotInteraction('open', messages.length);
      } else {
        trackChatbotInteraction('close', messages.length);
      }
      setIsOpen((prev) => !prev);
    }
  }, [isMinimized, isOpen, messages.length]);

  // Minimize chat
  const minimizeChat = useCallback(() => {
    trackChatbotInteraction('minimize', messages.length);
    setIsMinimized(true);
  }, [messages.length]);

  // Close chat completely
  const closeChat = useCallback(() => {
    trackChatbotInteraction('close', messages.length);
    setIsOpen(false);
    setIsMinimized(false);
    setShowCallbackForm(false);
  }, [messages.length]);

  return (
    <>
      {/* FAB Button */}
      <motion.button
        onClick={toggleChat}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-brand-primary to-brand-accent shadow-lg flex items-center justify-center text-white hover:shadow-xl transition-shadow"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1, y: -fabLift }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        aria-label={isOpen ? 'Close chat' : 'Open chat with Welly'}
      >
        <AnimatePresence mode="wait">
          {isOpen && !isMinimized ? (
            <motion.div
              key="close"
              initial={{ rotate: -90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: 90, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <X className="w-6 h-6" />
            </motion.div>
          ) : (
            <motion.div
              key="chat"
              initial={{ rotate: 90, opacity: 0 }}
              animate={{ rotate: 0, opacity: 1 }}
              exit={{ rotate: -90, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <MessageCircle className="w-6 h-6" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Unread indicator */}
        {hasUnread && (!isOpen || isMinimized) && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center"
          >
            <span className="text-[10px] text-white font-bold">!</span>
          </motion.div>
        )}
      </motion.button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && !isMinimized && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[380px] h-[520px] bg-white dark:bg-dark-bg rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 dark:border-dark-border"
            style={{ maxHeight: 'calc(100vh - 120px)' }}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border bg-gradient-to-r from-brand-primary to-brand-accent">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <span className="text-white text-lg font-bold">W</span>
                </div>
                <div>
                  <h3 className="font-semibold text-white">Welly</h3>
                  <p className="text-xs text-white/80">Wellness Assistant</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={minimizeChat}
                  className="p-2 rounded-lg hover:bg-white/20 transition-colors"
                  aria-label="Minimize chat"
                >
                  <Minimize2 className="w-5 h-5 text-white" />
                </button>
                <button
                  onClick={closeChat}
                  className="p-2 rounded-lg hover:bg-white/20 transition-colors"
                  aria-label="Close chat"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Messages area */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 relative">
              {/* Callback form overlay */}
              <ChatbotCallbackForm
                isOpen={showCallbackForm}
                onClose={() => setShowCallbackForm(false)}
                onSuccess={handleCallbackSuccess}
                chatHistory={messages}
              />

              {/* Messages */}
              {messages.map((message, index) => {
                const isLastMessage = index === messages.length - 1;
                // Only assign ref to last message when not loading (typing indicator gets it when loading)
                const shouldHaveRef = isLastMessage && !isLoading;
                return (
                  <div
                    key={message.id}
                    ref={shouldHaveRef ? lastMessageRef : null}
                  >
                    <ChatbotMessage
                      message={message}
                      onActionClick={handleActionClick}
                    />
                  </div>
                );
              })}

              {/* Typing indicator */}
              {isLoading && (
                <div ref={lastMessageRef}>
                  <ChatbotTypingIndicator />
                </div>
              )}
            </div>

            {/* Input area */}
            <ChatbotInput
              onSend={sendMessage}
              onRequestCallback={isLandingPage ? undefined : () => setShowCallbackForm(true)}
              disabled={showCallbackForm}
              isLoading={isLoading}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimized indicator */}
      <AnimatePresence>
        {isOpen && isMinimized && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="fixed bottom-24 right-6 z-50 bg-white dark:bg-dark-bg rounded-xl shadow-lg p-3 border border-gray-200 dark:border-dark-border cursor-pointer"
            onClick={() => setIsMinimized(false)}
          >
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-primary to-brand-accent flex items-center justify-center">
                <span className="text-white text-sm font-bold">W</span>
              </div>
              <div>
                <p className="text-sm font-medium text-brand-text dark:text-dark-text">
                  Welly
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Click to expand
                </p>
              </div>
              {hasUnread && (
                <div className="w-2 h-2 bg-red-500 rounded-full" />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ChatbotWidget;
