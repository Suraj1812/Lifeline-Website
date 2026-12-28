import React, { useEffect, useMemo, useState } from "react";
import {
  Bell,
  ShoppingCart,
  GraduationCap,
  Package,
  CreditCard,
  UserPlus,
  Calendar,
  CheckCheck,
  ExternalLink,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  subscribeToRecentNotifications,
  markAsRead,
  markAllAsRead,
  AdminNotification,
  AdminNotificationType,
} from "@/services/firestoreAdminNotifications";

const PAGE_SIZE = 50;
// The newest notifications this page loads. Filters run in the browser on these, so no new database index is needed.
const LOAD_LIMIT = 500;

const TYPE_META: Record<AdminNotificationType, { label: string; Icon: React.ElementType; color: string }> = {
  "order-created": { label: "New order", Icon: ShoppingCart, color: "text-green-500 bg-green-100 dark:bg-green-900/30" },
  "enrollment-created": { label: "New enrollment", Icon: GraduationCap, color: "text-blue-500 bg-blue-100 dark:bg-blue-900/30" },
  "enrollment-kit-blocked": { label: "Kit blocked", Icon: Package, color: "text-red-500 bg-red-100 dark:bg-red-900/30" },
  "program-batches-low": { label: "Batches low", Icon: Calendar, color: "text-amber-500 bg-amber-100 dark:bg-amber-900/30" },
  "low-stock": { label: "Low stock", Icon: Package, color: "text-amber-500 bg-amber-100 dark:bg-amber-900/30" },
  "checkout-abandoned": { label: "Checkout abandoned", Icon: ShoppingCart, color: "text-red-500 bg-red-100 dark:bg-red-900/30" },
  "subscription-issue": { label: "Subscription issue", Icon: CreditCard, color: "text-orange-500 bg-orange-100 dark:bg-orange-900/30" },
  "new-user-signup": { label: "New sign-up", Icon: UserPlus, color: "text-purple-500 bg-purple-100 dark:bg-purple-900/30" },
};

type ReadFilter = "all" | "unread" | "read";

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<AdminNotification[] | null>(null);
  const [typeFilter, setTypeFilter] = useState<AdminNotificationType | "all">("all");
  const [readFilter, setReadFilter] = useState<ReadFilter>("all");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToRecentNotifications(LOAD_LIMIT, setItems);
    return () => unsubscribe();
  }, []);

  const filtered = useMemo(
    () =>
      (items ?? []).filter(
        (n) =>
          (typeFilter === "all" || n.type === typeFilter) &&
          (readFilter === "all" || (readFilter === "read" ? n.read : !n.read))
      ),
    [items, typeFilter, readFilter]
  );
  const unreadCount = (items ?? []).filter((n) => !n.read).length;
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  // Same click as the bell: mark it read, then go to its link.
  const open = async (n: AdminNotification) => {
    if (!n.read) await markAsRead(n.id);
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    setBusy(true);
    await markAllAsRead();
    setBusy(false);
  };

  const selectClass =
    "px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white";

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Notifications</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{unreadCount} unread</p>
        </div>
        <button
          type="button"
          onClick={markAll}
          disabled={busy || unreadCount === 0}
          className="flex items-center gap-2 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-dark-border
                     text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary disabled:opacity-50"
        >
          <CheckCheck className="w-4 h-4" />
          Mark all read
        </button>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <select
          aria-label="Filter by type"
          value={typeFilter}
          onChange={(e) => { setTypeFilter(e.target.value as AdminNotificationType | "all"); setPage(0); }}
          className={selectClass}
        >
          <option value="all">All types</option>
          {(Object.keys(TYPE_META) as AdminNotificationType[]).map((t) => (
            <option key={t} value={t}>{TYPE_META[t].label}</option>
          ))}
        </select>
        <select
          aria-label="Filter by read status"
          value={readFilter}
          onChange={(e) => { setReadFilter(e.target.value as ReadFilter); setPage(0); }}
          className={selectClass}
        >
          <option value="all">Read and unread</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </select>
      </div>

      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm border border-gray-200 dark:border-dark-border">
        {items === null ? (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">Loading...</div>
        ) : visible.length === 0 ? (
          <div className="p-8 text-center text-gray-500 dark:text-gray-400">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No notifications to show</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-dark-border">
            {visible.map((n) => {
              const meta = TYPE_META[n.type];
              const Icon = meta?.Icon ?? Bell;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors ${
                      !n.read ? "bg-blue-50/50 dark:bg-blue-900/10" : ""
                    }`}
                  >
                    <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${meta?.color ?? "text-gray-500 bg-gray-100 dark:bg-gray-800"}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm font-medium ${!n.read ? "text-gray-900 dark:text-white" : "text-gray-700 dark:text-gray-300"}`}>
                          {n.title}
                        </p>
                        {!n.read && <span className="flex-shrink-0 w-2 h-2 bg-blue-500 rounded-full mt-1.5" aria-label="Unread" />}
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400 break-words">{n.message}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        {meta?.label ?? n.type} · {formatWhen(n.createdAt)}
                      </p>
                    </div>
                    {n.link && <ExternalLink className="flex-shrink-0 w-4 h-4 text-gray-400 mt-1" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {pageCount > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm text-gray-600 dark:text-gray-400">
          <button
            type="button"
            onClick={() => setPage(safePage - 1)}
            disabled={safePage === 0}
            className="px-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border disabled:opacity-50"
          >
            Newer
          </button>
          <span>Page {safePage + 1} of {pageCount}</span>
          <button
            type="button"
            onClick={() => setPage(safePage + 1)}
            disabled={safePage >= pageCount - 1}
            className="px-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border disabled:opacity-50"
          >
            Older
          </button>
        </div>
      )}
    </div>
  );
}
