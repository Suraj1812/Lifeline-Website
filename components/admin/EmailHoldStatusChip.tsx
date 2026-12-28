/**
 * EmailHoldStatusChip — small "Sending active" pill shown when the
 * kill-switch is OFF. Provides the "Pause All Sends" entry point.
 * Hidden when the banner is visible (banner takes priority).
 */
import { useEffect, useState } from "react";
import { CheckCircle, ChevronDown, PauseCircle } from "lucide-react";
import EmailHoldConfirmModal from "./EmailHoldConfirmModal";
import { subscribeToEmailHold, setEmailManualHold } from "@/services/emailHoldService";
import type { EmailHoldDoc } from "@/types/emailHold";
import { useAuth } from "@/contexts/AuthContext";

export default function EmailHoldStatusChip() {
  const [hold, setHold] = useState<EmailHoldDoc | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const { hasPermission } = useAuth();
  const canPause = hasPermission("email_templates.manage");

  useEffect(() => {
    const unsub = subscribeToEmailHold(setHold);
    return () => unsub();
  }, []);

  // Hide when paused — banner is showing
  if (hold?.paused) return null;
  // Hide entirely for read-only admins — the chip's only purpose is to expose
  // the Pause All Sends action, which they can't perform anyway.
  if (!canPause) return null;

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium
            text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20
            hover:bg-green-100 dark:hover:bg-green-900/30"
        >
          <CheckCircle className="w-3.5 h-3.5" />
          Sending active
          <ChevronDown className="w-3 h-3" />
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 mt-1 w-56 bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg shadow-lg z-40">
              <button
                onClick={() => { setMenuOpen(false); setModalOpen(true); }}
                className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20"
              >
                <PauseCircle className="w-4 h-4" />
                Pause All Sends…
              </button>
            </div>
          </>
        )}
      </div>
      <EmailHoldConfirmModal
        isOpen={modalOpen}
        title="Pause all email sending"
        description="This will halt ALL bulk email sending across the account until you clear the hold. Use this when you suspect a problem and want to investigate. Transactional emails (order confirmations, password resets) are NOT affected by this hold."
        confirmWord="PAUSE"
        submitLabel="Pause All Sends"
        submitVariant="warn"
        onClose={() => setModalOpen(false)}
        onSubmit={async (reason) => { await setEmailManualHold(reason); }}
      />
    </>
  );
}
