/**
 * LeadJourneyTimeline Component
 * Vertical timeline showing all journey events for a specific lead
 */
import { useState, useEffect } from "react";
import type { ElementType } from "react";
import {
  Mail,
  MailOpen,
  MailX,
  MousePointerClick,
  Eye,
  FileText,
  ShoppingCart,
  CreditCard,
  Package,
  GraduationCap,
  Calendar,
  LogIn,
  Globe,
  Link,
  Activity,
  Monitor,
  Smartphone,
  Tablet,
  ArrowRightLeft,
} from "lucide-react";
import {
  collection,
  query,
  where,
  orderBy,
  limit as firestoreLimit,
  getDocs,
} from "firebase/firestore";
import { db } from "@/services/firebase";
import { getRegionCollections } from "@/services/collectionNames";
import { getActiveRegion } from "@/services/api";
import type { JourneyEvent } from "@/types/journeyEvent";
import { hearAboutUsLabel } from "@/constants/hearAboutUs";

interface Props {
  leadId: string;
  userId?: string;
}

// Icon and color mapping per event type
const EVENT_STYLES: Record<
  string,
  { icon: ElementType; colorClass: string; borderColor: string }
> = {
  email_sent: {
    icon: Mail,
    colorClass: "text-blue-500",
    borderColor: "border-blue-500",
  },
  email_opened: {
    icon: MailOpen,
    colorClass: "text-green-500",
    borderColor: "border-green-500",
  },
  email_clicked: {
    icon: MousePointerClick,
    colorClass: "text-green-600",
    borderColor: "border-green-600",
  },
  email_bounced: {
    icon: MailX,
    colorClass: "text-red-500",
    borderColor: "border-red-500",
  },
  email_unsubscribed: {
    icon: MailX,
    colorClass: "text-red-400",
    borderColor: "border-red-400",
  },
  page_viewed: {
    icon: Eye,
    colorClass: "text-slate-500",
    borderColor: "border-slate-500",
  },
  form_submitted: {
    icon: FileText,
    colorClass: "text-purple-500",
    borderColor: "border-purple-500",
  },
  cart_added: {
    icon: ShoppingCart,
    colorClass: "text-amber-500",
    borderColor: "border-amber-500",
  },
  cart_removed: {
    icon: ShoppingCart,
    colorClass: "text-amber-400",
    borderColor: "border-amber-400",
  },
  checkout_started: {
    icon: CreditCard,
    colorClass: "text-blue-500",
    borderColor: "border-blue-500",
  },
  order_placed: {
    icon: Package,
    colorClass: "text-green-600",
    borderColor: "border-green-600",
  },
  program_enrolled: {
    icon: GraduationCap,
    colorClass: "text-green-500",
    borderColor: "border-green-500",
  },
  workshop_registered: {
    icon: Calendar,
    colorClass: "text-purple-500",
    borderColor: "border-purple-500",
  },
  user_signed_up: {
    icon: LogIn,
    colorClass: "text-blue-500",
    borderColor: "border-blue-500",
  },
  user_logged_in: {
    icon: LogIn,
    colorClass: "text-slate-500",
    borderColor: "border-slate-500",
  },
  app_login: {
    icon: LogIn,
    colorClass: "text-slate-500",
    borderColor: "border-slate-500",
  },
  app_session_start: {
    icon: Globe,
    colorClass: "text-slate-400",
    borderColor: "border-slate-400",
  },
  app_feature_used: {
    icon: Activity,
    colorClass: "text-slate-500",
    borderColor: "border-slate-500",
  },
  session_started: {
    icon: Globe,
    colorClass: "text-slate-500",
    borderColor: "border-slate-500",
  },
  identity_linked: {
    icon: Link,
    colorClass: "text-blue-500",
    borderColor: "border-blue-500",
  },
};

const DEFAULT_STYLE = {
  icon: Activity,
  colorClass: "text-gray-400",
  borderColor: "border-gray-400",
};

/** Convert snake_case event type to readable text */
function formatEventType(eventType: string): string {
  return eventType
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Relative time string ("2 hours ago", "3 days ago", etc.) */
function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 60) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay === 1) return "yesterday";
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMonth = Math.floor(diffDay / 30);
  if (diffMonth < 12) return `${diffMonth}mo ago`;
  return `${Math.floor(diffMonth / 12)}y ago`;
}

/** Full absolute date string for hover tooltip */
function absoluteTime(dateStr: string): string {
  return new Date(dateStr).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

/** Hours between two timestamps */
function hoursBetween(a: string, b: string): number {
  return Math.abs(new Date(a).getTime() - new Date(b).getTime()) / (1000 * 60 * 60);
}

/** Contextual detail line based on event type */
function getEventDetail(event: JourneyEvent): string | null {
  switch (event.eventType) {
    case "email_sent":
    case "email_opened":
    case "email_clicked":
    case "email_bounced":
    case "email_unsubscribed":
      return event.emailSubject ? `Subject: ${event.emailSubject}` : null;
    case "page_viewed":
      return event.pagePath || event.pageUrl || null;
    case "cart_added":
    case "cart_removed": {
      const meta = event.metadata as Record<string, unknown> | undefined;
      if (meta?.productName) return `${meta.productName}`;
      return null;
    }
    case "checkout_started": {
      const meta = event.metadata as Record<string, unknown> | undefined;
      if (meta?.total) return `Total: $${Number(meta.total).toFixed(2)}`;
      return null;
    }
    case "order_placed": {
      const meta = event.metadata as Record<string, unknown> | undefined;
      if (meta?.orderTotal) return `Order total: $${Number(meta.orderTotal).toFixed(2)}`;
      if (meta?.total) return `Order total: $${Number(meta.total).toFixed(2)}`;
      return null;
    }
    case "program_enrolled": {
      const meta = event.metadata as Record<string, unknown> | undefined;
      if (meta?.programTitle) return `${meta.programTitle}`;
      return null;
    }
    case "workshop_registered": {
      const meta = event.metadata as Record<string, unknown> | undefined;
      const title = meta?.workshopTitle as string;
      const via = meta?.hearAboutUs as string;
      if (title && via) return `${title} (via ${hearAboutUsLabel(via)})`;
      if (title) return title;
      return null;
    }
    case "scroll_depth_reached": {
      const meta = event.metadata as Record<string, unknown> | undefined;
      const page = event.pagePath || event.pageUrl;
      return page ? `${page} — Scrolled ${meta?.percent}%` : `Scrolled ${meta?.percent}%`;
    }
    case "form_submitted": {
      const meta = event.metadata as Record<string, unknown> | undefined;
      if (meta?.formName) return `Form: ${meta.formName}`;
      const formId = meta?.formId as string;
      if (formId) return `Form: ${formId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}`;
      return null;
    }
    default:
      return null;
  }
}

/** Source badge color mapping */
function sourceBadgeClass(source: string): string {
  switch (source) {
    case "website":
      return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300";
    case "email":
      return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300";
    case "app":
      return "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300";
    case "webhook":
      return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300";
    default:
      return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
  }
}

/** Device icon based on source and deviceType */
function getDeviceIcon(event: JourneyEvent): { icon: ElementType; label: string } {
  // App events always show smartphone
  if (event.source === "app") {
    return { icon: Smartphone, label: "Mobile App" };
  }
  switch (event.deviceType) {
    case "mobile":
      return { icon: Smartphone, label: "Mobile" };
    case "tablet":
      return { icon: Tablet, label: "Tablet" };
    default:
      return { icon: Monitor, label: "Desktop" };
  }
}

/** Check if source/device changed between consecutive events */
function isPlatformSwitch(current: JourneyEvent, previous: JourneyEvent): boolean {
  if (current.source === "app" && previous.source !== "app") return true;
  if (current.source !== "app" && previous.source === "app") return true;
  if (current.source === previous.source && current.deviceType !== previous.deviceType) return true;
  return false;
}

export default function LeadJourneyTimeline({ leadId, userId }: Props) {
  const [events, setEvents] = useState<JourneyEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leadId) return;

    let cancelled = false;

    const parseDoc = (doc: { id: string; data: () => Record<string, unknown> }): JourneyEvent => {
      const data = doc.data();
      return {
        ...data,
        id: doc.id,
        timestamp:
          (data.timestamp as { toDate?: () => Date })?.toDate?.()?.toISOString() ||
          (data.timestamp as string),
        createdAt:
          (data.createdAt as { toDate?: () => Date })?.toDate?.()?.toISOString() ||
          (data.createdAt as string),
      } as JourneyEvent;
    };

    const loadEvents = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const regionCollections = getRegionCollections(getActiveRegion());
        const ref = collection(db!, regionCollections.journeyEvents);

        // Primary query by leadId
        const leadQuery = query(
          ref,
          where("leadId", "==", leadId),
          orderBy("timestamp", "desc"),
          firestoreLimit(200)
        );

        const leadSnapshot = await getDocs(leadQuery);
        if (cancelled) return;

        const leadEvents = leadSnapshot.docs.map(parseDoc);

        // Discover userId from events if not provided via prop
        const resolvedUserId = userId || leadEvents.find((e) => e.userId)?.userId;

        // If we have a userId, fetch app events that may not have leadId yet
        if (resolvedUserId) {
          const userQuery = query(
            ref,
            where("userId", "==", resolvedUserId),
            orderBy("timestamp", "desc"),
            firestoreLimit(200)
          );

          const userSnapshot = await getDocs(userQuery);
          if (cancelled) return;

          const userEvents = userSnapshot.docs.map(parseDoc);

          // Merge and deduplicate
          const seenIds = new Set(leadEvents.map((e) => e.id));
          for (const event of userEvents) {
            if (!seenIds.has(event.id)) {
              seenIds.add(event.id);
              leadEvents.push(event);
            }
          }

          // Re-sort after merge
          leadEvents.sort(
            (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          );
        }

        setEvents(leadEvents);
      } catch (err: unknown) {
        if (cancelled) return;
        console.error("Error loading journey events:", err);
        setError("Failed to load journey events");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadEvents();
    return () => {
      cancelled = true;
    };
  }, [leadId, userId]);

  // --- Loading skeleton ---
  if (isLoading) {
    return (
      <div className="relative pl-8">
        {/* Timeline line */}
        <div className="absolute left-[15px] top-2 bottom-2 w-0.5 bg-gray-200 dark:bg-dark-border" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="relative flex items-start gap-3 mb-6">
            <div className="absolute left-0 w-8 h-8 rounded-full bg-gray-200 dark:bg-dark-border animate-pulse" />
            <div className="ml-11 flex-1 space-y-2">
              <div className="h-4 w-32 bg-gray-200 dark:bg-dark-border rounded animate-pulse" />
              <div className="h-3 w-24 bg-gray-100 dark:bg-dark-border/60 rounded animate-pulse" />
              <div className="h-3 w-48 bg-gray-100 dark:bg-dark-border/60 rounded animate-pulse" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // --- Error state ---
  if (error) {
    return (
      <div className="text-center py-8 text-red-600 dark:text-red-400">
        {error}
      </div>
    );
  }

  // --- Empty state ---
  if (events.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500 dark:text-gray-400">
        <Activity className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p>No journey data yet</p>
      </div>
    );
  }

  // Check if lead has app activity
  const hasAppActivity = events.some((e) => e.source === "app");

  // --- Build timeline with gap separators and platform switch indicators ---
  const timelineItems: Array<
    | { type: "event"; event: JourneyEvent }
    | { type: "gap"; days: number; key: string }
    | { type: "platform_switch"; from: string; to: string; key: string }
  > = [];

  events.forEach((event, idx) => {
    if (idx > 0) {
      const prev = events[idx - 1];
      const gap = hoursBetween(prev.timestamp, event.timestamp);

      // Insert gap separator when > 24 hours between consecutive events
      if (gap >= 24) {
        const days = Math.round(gap / 24);
        timelineItems.push({
          type: "gap",
          days,
          key: `gap-${idx}`,
        });
      }

      // Insert platform switch indicator
      if (isPlatformSwitch(event, prev)) {
        const fromDevice = getDeviceIcon(prev);
        const toDevice = getDeviceIcon(event);
        timelineItems.push({
          type: "platform_switch",
          from: fromDevice.label,
          to: toDevice.label,
          key: `switch-${idx}`,
        });
      }
    }
    timelineItems.push({ type: "event", event });
  });

  return (
    <div className="relative pl-8">
      {/* "Also active on mobile app" badge */}
      {hasAppActivity && (
        <div className="flex items-center gap-2 mb-4 -ml-8 px-3 py-2 rounded-md bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800/40">
          <Smartphone className="w-4 h-4 text-purple-500 flex-shrink-0" />
          <span className="text-xs font-medium text-purple-700 dark:text-purple-300">
            Also active on mobile app
          </span>
        </div>
      )}

      {/* Vertical timeline line */}
      <div className="absolute left-[15px] top-4 bottom-4 w-0.5 bg-gray-200 dark:bg-dark-border" />

      {timelineItems.map((item) => {
        // --- Gap separator ---
        if (item.type === "gap") {
          return (
            <div
              key={item.key}
              className="relative flex items-center my-4"
            >
              <div className="absolute left-[7px] w-[17px] border-t border-dashed border-gray-300 dark:border-dark-border" />
              <span className="ml-11 text-xs text-gray-400 dark:text-gray-500 italic">
                {item.days} {item.days === 1 ? "day" : "days"} later
              </span>
            </div>
          );
        }

        // --- Platform switch indicator ---
        if (item.type === "platform_switch") {
          return (
            <div
              key={item.key}
              className="relative flex items-center my-3"
            >
              <div className="absolute left-[7px] w-[17px] border-t border-dashed border-purple-300 dark:border-purple-700" />
              <div className="ml-11 flex items-center gap-1.5">
                <ArrowRightLeft className="w-3 h-3 text-purple-400" />
                <span className="text-[11px] text-purple-500 dark:text-purple-400 italic">
                  Switched from {item.from} to {item.to}
                </span>
              </div>
            </div>
          );
        }

        // --- Event card ---
        const { event } = item;
        const style = EVENT_STYLES[event.eventType] || DEFAULT_STYLE;
        const Icon = style.icon;
        const detail = getEventDetail(event);
        const hasUtm = event.utmSource || event.utmCampaign;
        const device = getDeviceIcon(event);
        const DeviceIcon = device.icon;

        return (
          <div key={event.id} className="relative flex items-start gap-3 mb-5">
            {/* Icon circle on the timeline line */}
            <div
              className={`
                absolute left-0 w-8 h-8 rounded-full flex items-center justify-center
                bg-white dark:bg-dark-bgSecondary border-2 ${style.borderColor}
                z-10
              `}
            >
              <Icon className={`w-4 h-4 ${style.colorClass}`} />
            </div>

            {/* Content */}
            <div className="ml-11 flex-1 min-w-0">
              {/* Event type + timestamp + device */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {formatEventType(event.eventType)}
                </span>
                <span
                  className="text-xs text-gray-400 dark:text-gray-500"
                  title={absoluteTime(event.timestamp)}
                >
                  {relativeTime(event.timestamp)}
                </span>
                <DeviceIcon
                  className="w-3 h-3 text-gray-300 dark:text-gray-600"
                  title={device.label}
                />
                {event.isBot && (
                  <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400">
                    Bot
                  </span>
                )}
              </div>

              {/* Contextual detail */}
              {detail && (
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5 truncate">
                  {detail}
                </p>
              )}

              {/* Source badge + UTM tags */}
              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                {event.source && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${sourceBadgeClass(
                      event.source
                    )}`}
                  >
                    {event.source}
                  </span>
                )}
                {hasUtm && (
                  <>
                    {event.utmSource && (
                      <span className="px-1.5 py-0.5 text-[10px] rounded bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                        {event.utmSource}
                      </span>
                    )}
                    {event.utmCampaign && (
                      <span className="px-1.5 py-0.5 text-[10px] rounded bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                        {event.utmCampaign}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
