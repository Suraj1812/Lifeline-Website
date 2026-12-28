/**
 * ActivityTimeline Component
 * Displays chronological activity feed for a lead
 */
import { useState, useEffect } from "react";
import type { ElementType } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Mail,
  Phone,
  ArrowRightCircle,
  Tag,
  UserCheck,
  Info,
  FileText,
  Clock,
  ChevronDown,
} from "lucide-react";
import { firestoreLeadActivitiesApi } from "../../../services/firestoreLeadActivities";
import type { LeadActivity, LeadActivityType } from "../../../types/lead";

interface ActivityTimelineProps {
  leadId: string;
  maxItems?: number;
  onRefresh?: () => void;
}

// Activity type icons and colors
const ACTIVITY_STYLES: Record<
  LeadActivityType,
  { icon: ElementType; color: string; bgColor: string }
> = {
  note: {
    icon: FileText,
    color: "text-blue-600",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
  },
  email: {
    icon: Mail,
    color: "text-green-600",
    bgColor: "bg-green-100 dark:bg-green-900/30",
  },
  sms: {
    icon: MessageSquare,
    color: "text-purple-600",
    bgColor: "bg-purple-100 dark:bg-purple-900/30",
  },
  whatsapp: {
    icon: MessageSquare,
    color: "text-green-500",
    bgColor: "bg-green-100 dark:bg-green-900/30",
  },
  call: {
    icon: Phone,
    color: "text-amber-600",
    bgColor: "bg-amber-100 dark:bg-amber-900/30",
  },
  "stage-change": {
    icon: ArrowRightCircle,
    color: "text-indigo-600",
    bgColor: "bg-indigo-100 dark:bg-indigo-900/30",
  },
  "tag-added": {
    icon: Tag,
    color: "text-teal-600",
    bgColor: "bg-teal-100 dark:bg-teal-900/30",
  },
  "tag-removed": {
    icon: Tag,
    color: "text-red-600",
    bgColor: "bg-red-100 dark:bg-red-900/30",
  },
  assignment: {
    icon: UserCheck,
    color: "text-cyan-600",
    bgColor: "bg-cyan-100 dark:bg-cyan-900/30",
  },
  system: {
    icon: Info,
    color: "text-gray-600",
    bgColor: "bg-gray-100 dark:bg-gray-800",
  },
};

// Group activities by date
function groupActivitiesByDate(activities: LeadActivity[]): Record<string, LeadActivity[]> {
  const grouped: Record<string, LeadActivity[]> = {};

  activities.forEach((activity) => {
    const date = new Date(activity.createdAt);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let dateKey: string;
    if (date.toDateString() === today.toDateString()) {
      dateKey = "Today";
    } else if (date.toDateString() === yesterday.toDateString()) {
      dateKey = "Yesterday";
    } else {
      dateKey = date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
      });
    }

    if (!grouped[dateKey]) {
      grouped[dateKey] = [];
    }
    grouped[dateKey].push(activity);
  });

  return grouped;
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export default function ActivityTimeline({
  leadId,
  maxItems,
  onRefresh,
}: ActivityTimelineProps) {
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    loadActivities();
  }, [leadId]);

  const loadActivities = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreLeadActivitiesApi.listForLead(leadId, maxItems);
      setActivities(data);
    } catch (err) {
      console.error("Error loading activities:", err);
      setError("Failed to load activities");
    } finally {
      setLoading(false);
    }
  };

  // Expose refresh function
  useEffect(() => {
    if (onRefresh) {
      loadActivities();
    }
  }, [onRefresh]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-red-600 dark:text-red-400">
        {error}
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500 dark:text-gray-400">
        <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p>No activity yet</p>
      </div>
    );
  }

  const groupedActivities = groupActivitiesByDate(activities);

  return (
    <div className="space-y-6">
      {Object.entries(groupedActivities).map(([date, dayActivities]) => (
        <div key={date}>
          <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3">
            {date}
          </h4>
          <div className="space-y-3">
            {dayActivities.map((activity) => {
              const style = ACTIVITY_STYLES[activity.type] || ACTIVITY_STYLES.system;
              const Icon = style.icon;
              const isExpanded = expandedId === activity.id;

              return (
                <div
                  key={activity.id}
                  className={`rounded-lg transition-colors cursor-pointer ${
                    isExpanded
                      ? "bg-gray-50 dark:bg-dark-bgTertiary"
                      : "hover:bg-gray-50 dark:hover:bg-dark-bgTertiary/50"
                  }`}
                  onClick={() => setExpandedId(isExpanded ? null : activity.id)}
                >
                  <div className="flex gap-3 p-2">
                    {/* Icon */}
                    <div
                      className={`
                        w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0
                        ${style.bgColor}
                      `}
                    >
                      <Icon className={`w-4 h-4 ${style.color}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {activity.title}
                        </p>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <span className="text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                            {formatTime(activity.createdAt)}
                          </span>
                          <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                        </div>
                      </div>

                      {!isExpanded && activity.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5 truncate">
                          {activity.description}
                        </p>
                      )}

                      {!isExpanded && (
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                          by {activity.createdByName}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Expanded Detail Panel */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="px-2 pb-3 ml-11 space-y-3 border-t border-gray-200 dark:border-dark-border pt-3">
                          {/* Full date & time */}
                          <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                            <span>
                              {new Date(activity.createdAt).toLocaleDateString("en-US", {
                                weekday: "long",
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              })} at {new Date(activity.createdAt).toLocaleTimeString("en-US", {
                                hour: "numeric",
                                minute: "2-digit",
                                second: "2-digit",
                                hour12: true,
                              })}
                            </span>
                          </div>

                          {/* Type badge */}
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${style.bgColor} ${style.color}`}>
                              <Icon className="w-3 h-3" />
                              {activity.type.replace("-", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                            </span>
                            <span className="text-xs text-gray-400 dark:text-gray-500">
                              by {activity.createdByName}
                            </span>
                          </div>

                          {/* Full description */}
                          {activity.description && (
                            <div>
                              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Details</p>
                              <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                                {activity.description}
                              </p>
                            </div>
                          )}

                          {/* Email details */}
                          {activity.type === "email" && activity.emailSubject && (
                            <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg p-3">
                              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Email</p>
                              <p className="text-sm font-medium text-gray-900 dark:text-white">
                                Subject: {activity.emailSubject}
                              </p>
                              {activity.emailBody && (
                                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 whitespace-pre-wrap">
                                  {activity.emailBody}
                                </p>
                              )}
                            </div>
                          )}

                          {/* SMS details */}
                          {activity.type === "sms" && activity.smsBody && (
                            <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg p-3">
                              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">SMS Message</p>
                              <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                                {activity.smsBody}
                              </p>
                            </div>
                          )}

                          {/* WhatsApp details */}
                          {activity.type === "whatsapp" && activity.whatsappBody && (
                            <div className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg p-3">
                              <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">WhatsApp Message</p>
                              <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                                {activity.whatsappBody}
                              </p>
                            </div>
                          )}

                          {/* Call details */}
                          {activity.type === "call" && (
                            <div className="flex gap-4 text-sm text-gray-600 dark:text-gray-400">
                              {activity.callDuration != null && (
                                <span>Duration: {activity.callDuration} min</span>
                              )}
                              {activity.callOutcome && (
                                <span>Outcome: {activity.callOutcome}</span>
                              )}
                            </div>
                          )}

                          {/* Stage change details */}
                          {activity.type === "stage-change" && (activity.fromStage || activity.toStage) && (
                            <div className="flex items-center gap-2 text-sm">
                              {activity.fromStage && (
                                <span className="px-2 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-gray-700 dark:text-gray-300 text-xs">
                                  {activity.fromStage}
                                </span>
                              )}
                              <ArrowRightCircle className="w-4 h-4 text-gray-400" />
                              {activity.toStage && (
                                <span className="px-2 py-0.5 bg-brand-primary/10 text-brand-primary rounded text-xs font-medium">
                                  {activity.toStage}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// Export a compact version for dashboard
export function ActivityTimelineCompact({
  activities,
}: {
  activities: LeadActivity[];
}) {
  return (
    <div className="space-y-2">
      {activities.map((activity) => {
        const style = ACTIVITY_STYLES[activity.type] || ACTIVITY_STYLES.system;
        const Icon = style.icon;

        return (
          <div key={activity.id} className="flex items-center gap-2 text-sm">
            <Icon className={`w-4 h-4 ${style.color}`} />
            <span className="text-gray-700 dark:text-gray-300 truncate">
              {activity.title}
            </span>
            <span className="text-xs text-gray-400 ml-auto">
              {formatTime(activity.createdAt)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
