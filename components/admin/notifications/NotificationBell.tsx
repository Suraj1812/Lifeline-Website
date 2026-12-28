import React, { useState, useEffect, useRef } from "react";
import {
  Bell,
  ShoppingCart,
  GraduationCap,
  Package,
  CreditCard,
  UserPlus,
  Calendar,
  Check,
  CheckCheck,
  ExternalLink,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  subscribeToUnreadCount,
  subscribeToRecentNotifications,
  markAsRead,
  markAllAsRead,
  AdminNotification,
  AdminNotificationType,
} from "@/services/firestoreAdminNotifications";

// Icon map for notification types
const iconMap: Record<AdminNotificationType, React.ElementType> = {
  'order-created': ShoppingCart,
  'enrollment-created': GraduationCap,
  'enrollment-kit-blocked': Package,
  'program-batches-low': Calendar,
  'low-stock': Package,
  'checkout-abandoned': ShoppingCart,
  'subscription-issue': CreditCard,
  'new-user-signup': UserPlus,
};

// Color map for notification types
const colorMap: Record<AdminNotificationType, string> = {
  'order-created': 'text-green-500 bg-green-100 dark:bg-green-900/30',
  'enrollment-created': 'text-blue-500 bg-blue-100 dark:bg-blue-900/30',
  'enrollment-kit-blocked': 'text-red-500 bg-red-100 dark:bg-red-900/30',
  'program-batches-low': 'text-amber-500 bg-amber-100 dark:bg-amber-900/30',
  'low-stock': 'text-amber-500 bg-amber-100 dark:bg-amber-900/30',
  'checkout-abandoned': 'text-red-500 bg-red-100 dark:bg-red-900/30',
  'subscription-issue': 'text-orange-500 bg-orange-100 dark:bg-orange-900/30',
  'new-user-signup': 'text-purple-500 bg-purple-100 dark:bg-purple-900/30',
};

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return 'just now';
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;
  return date.toLocaleDateString();
}

export default function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Subscribe to unread count
  useEffect(() => {
    const unsubscribe = subscribeToUnreadCount(setUnreadCount);
    return () => unsubscribe();
  }, []);

  // Subscribe to recent notifications
  useEffect(() => {
    const unsubscribe = subscribeToRecentNotifications(10, setNotifications);
    return () => unsubscribe();
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleNotificationClick = async (notification: AdminNotification) => {
    // Mark as read
    if (!notification.read) {
      await markAsRead(notification.id);
    }

    // Navigate if link provided
    if (notification.link) {
      navigate(notification.link);
      setIsOpen(false);
    }
  };

  const handleMarkAllAsRead = async () => {
    setLoading(true);
    await markAllAsRead();
    setLoading(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[18px] h-[18px] flex items-center justify-center
                         bg-red-500 text-white text-xs font-medium rounded-full px-1">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-dark-bgSecondary
                       rounded-xl shadow-lg border border-gray-200 dark:border-dark-border z-50"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-dark-border">
              <h3 className="font-semibold text-gray-900 dark:text-white">Notifications</h3>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  disabled={loading}
                  className="flex items-center gap-1 text-sm text-brand-primary hover:underline disabled:opacity-50"
                >
                  <CheckCheck className="w-4 h-4" />
                  Mark all read
                </button>
              )}
            </div>

            {/* Notification List */}
            <div className="max-h-[400px] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>No notifications yet</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-dark-border">
                  {notifications.map((notification) => {
                    const Icon = iconMap[notification.type] || Bell;
                    const colorClass = colorMap[notification.type] || 'text-gray-500 bg-gray-100';

                    return (
                      <button
                        key={notification.id}
                        onClick={() => handleNotificationClick(notification)}
                        className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-gray-50
                                   dark:hover:bg-dark-bgTertiary transition-colors
                                   ${!notification.read ? 'bg-blue-50/50 dark:bg-blue-900/10' : ''}`}
                      >
                        {/* Icon */}
                        <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${colorClass}`}>
                          <Icon className="w-4 h-4" />
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <p className={`text-sm font-medium truncate ${
                              !notification.read
                                ? 'text-gray-900 dark:text-white'
                                : 'text-gray-700 dark:text-gray-300'
                            }`}>
                              {notification.title}
                            </p>
                            {!notification.read && (
                              <span className="flex-shrink-0 w-2 h-2 bg-blue-500 rounded-full mt-1.5" />
                            )}
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                            {notification.message}
                          </p>
                          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                            {formatTimeAgo(notification.createdAt)}
                          </p>
                        </div>

                        {/* Link indicator */}
                        {notification.link && (
                          <ExternalLink className="flex-shrink-0 w-4 h-4 text-gray-400 mt-1" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            {notifications.length > 0 && (
              <div className="px-4 py-3 border-t border-gray-200 dark:border-dark-border">
                <button
                  onClick={() => {
                    navigate('/admin/notifications');
                    setIsOpen(false);
                  }}
                  className="w-full text-center text-sm text-brand-primary hover:underline"
                >
                  View all notifications
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
