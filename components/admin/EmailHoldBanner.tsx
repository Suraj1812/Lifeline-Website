/**
 * EmailHoldBanner — persistent amber banner shown across all admin pages
 * when the email deliverability kill-switch is tripped. Subscribes to
 * lifeline_ops/email_sends_paused via onSnapshot for real-time updates.
 */
import { useEffect, useState } from "react";
import { PauseCircle } from "lucide-react";
import EmailHoldConfirmModal from "./EmailHoldConfirmModal";
import { subscribeToEmailHold, clearEmailHold, subscribeToBulkHold, clearBulkHold, type BulkHoldDoc } from "@/services/emailHoldService";
import type { EmailHoldDoc } from "@/types/emailHold";
import { useAuth } from "@/contexts/AuthContext";

function timeAgo(ts: EmailHoldDoc["firstTrippedAt"]): string {
  if (!ts) return "unknown";
  const ms = typeof ts === "string" ? Date.parse(ts) : ts.seconds * 1000;
  if (!Number.isFinite(ms)) return "unknown";
  const elapsedMin = Math.floor((Date.now() - ms) / 60000);
  if (elapsedMin < 1) return "just now";
  if (elapsedMin < 60) return `${elapsedMin}m ago`;
  const h = Math.floor(elapsedMin / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function EmailHoldBanner() {
  const [hold, setHold] = useState<EmailHoldDoc | null>(null);
  const [bulkHold, setBulkHold] = useState<BulkHoldDoc | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const { hasPermission } = useAuth();
  // Backend gates the clear-hold endpoint by email_templates.manage; mirror
  // that here so read-only admins see the banner but don't see a button
  // that would just return 403 when clicked.
  const canClear = hasPermission("email_templates.manage");

  const isStaging = (import.meta as ImportMeta & { env: Record<string, string> }).env.VITE_STAGING_MODE === "true";

  useEffect(() => {
    const unsub = subscribeToEmailHold(setHold);
    const unsubBulk = subscribeToBulkHold(isStaging, setBulkHold);
    return () => {
      unsub();
      unsubBulk();
    };
  }, [isStaging]);

  if (!hold?.paused && !bulkHold?.paused) return null;
  const modeLabel = hold?.holdMode === "manual" ? "Manual hold" : "Automatic safeguard";

  return (
    <>
      {bulkHold?.paused && (
        <div className="w-full bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700 border-b px-4 py-3">
          <div className="max-w-screen-2xl mx-auto flex items-center gap-3 flex-wrap">
            <PauseCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <div className="flex-1 min-w-0 text-sm">
              <div className="font-medium text-amber-900 dark:text-amber-200">
                {isStaging && "(STAGING) "}Bulk campaigns are paused
              </div>
              <div className="text-amber-800 dark:text-amber-300 mt-0.5">
                {bulkHold.reason || "No reason recorded"} · since {timeAgo(bulkHold.trippedAt ?? null)} · other emails still send
              </div>
            </div>
            {canClear && (
              <button
                onClick={() => setBulkModalOpen(true)}
                className="px-3 py-1.5 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md whitespace-nowrap"
              >
                Clear Hold
              </button>
            )}
          </div>
        </div>
      )}
      <EmailHoldConfirmModal
        isOpen={bulkModalOpen}
        title="Clear bulk campaign hold"
        description="Bulk campaigns will be able to send again. Paused campaigns stay paused until someone resumes them."
        confirmWord="CLEAR"
        submitLabel="Clear Hold"
        submitVariant="danger"
        onClose={() => setBulkModalOpen(false)}
        onSubmit={async (reason) => { await clearBulkHold(reason); }}
      />
      {hold?.paused && (
      <>
      <div className={`w-full ${isStaging ? "bg-orange-50 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700" : "bg-amber-50 dark:bg-amber-900/30 border-amber-300 dark:border-amber-700"} border-b px-4 py-3`}>
        <div className="max-w-screen-2xl mx-auto flex items-center gap-3 flex-wrap">
          <PauseCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0" />
          <div className="flex-1 min-w-0 text-sm">
            <div className="font-medium text-amber-900 dark:text-amber-200">
              {isStaging && "(STAGING) "}Email sending is paused
            </div>
            <div className="text-amber-800 dark:text-amber-300 mt-0.5">
              {hold.reason || "No reason recorded"} · tripped {timeAgo(hold.firstTrippedAt)} · {modeLabel}
            </div>
          </div>
          {canClear && (
            <button
              onClick={() => setModalOpen(true)}
              className="px-3 py-1.5 text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md whitespace-nowrap"
            >
              Clear Hold
            </button>
          )}
        </div>
      </div>
      <EmailHoldConfirmModal
        isOpen={modalOpen}
        title="Clear email sending hold"
        description="This will resume bulk email sending immediately. If the underlying bounce/complaint rate is still bad, the safeguard will trip again within 15 minutes."
        confirmWord="CLEAR"
        submitLabel="Clear Hold"
        submitVariant="danger"
        onClose={() => setModalOpen(false)}
        onSubmit={async (reason) => { await clearEmailHold(reason); }}
      />
      </>
      )}
    </>
  );
}
