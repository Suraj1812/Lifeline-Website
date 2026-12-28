/**
 * AutomationSendsStatusChip — top-bar pill for the graph-automation send kill-switch.
 * Green "Automation sends on" (with Pause action) / amber "Automation sends paused" (with Resume).
 * Parallels EmailHoldStatusChip but is always visible so the paused state is obvious.
 * Reads live from lifeline_ops/automation_sends_paused; writes via the admin-SDK endpoints.
 */
import { useEffect, useState } from "react";
import { CheckCircle, ChevronDown, PauseCircle, PlayCircle, Workflow } from "lucide-react";
import EmailHoldConfirmModal from "./EmailHoldConfirmModal";
import {
  subscribeToAutomationSendsPaused,
  pauseAutomationSends,
  resumeAutomationSends,
  type AutomationSendsDoc,
} from "@/services/automationSendsService";
import { useAuth } from "@/contexts/AuthContext";

export default function AutomationSendsStatusChip() {
  const [state, setState] = useState<AutomationSendsDoc | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const { hasPermission } = useAuth();

  useEffect(() => {
    const unsub = subscribeToAutomationSendsPaused(setState);
    return () => unsub();
  }, []);

  // The chip's only purpose is the pause/resume action — hide for admins who can't manage automations.
  if (!hasPermission("automations.manage")) return null;

  const paused = state?.paused === true;

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          title={paused ? (state?.reason || "Automation sends are paused") : "Graph automations are sending normally"}
          className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium ${
            paused
              ? "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/30"
              : "text-green-700 dark:text-green-400 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30"
          }`}
        >
          <Workflow className="w-3.5 h-3.5" />
          {paused ? "Automation sends paused" : "Automation sends on"}
          <ChevronDown className="w-3 h-3" />
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 mt-1 w-60 bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg shadow-lg z-40">
              {paused ? (
                <button
                  onClick={() => { setMenuOpen(false); setResumeOpen(true); }}
                  className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20"
                >
                  <PlayCircle className="w-4 h-4" />
                  Resume automation sends…
                </button>
              ) : (
                <button
                  onClick={() => { setMenuOpen(false); setPauseOpen(true); }}
                  className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                >
                  <PauseCircle className="w-4 h-4" />
                  Pause automation sends…
                </button>
              )}
              <div className="px-3 py-2 text-[11px] text-gray-400 border-t border-gray-100 dark:border-dark-border flex items-center gap-1.5">
                <CheckCircle className="w-3 h-3" /> Contacts keep enrolling; only sends are held.
              </div>
            </div>
          </>
        )}
      </div>
      <EmailHoldConfirmModal
        isOpen={pauseOpen}
        title="Pause all automation sends"
        description="This halts every graph-automation send (emails, WhatsApp) across the account. Contacts keep enrolling and advancing — messages queue and go out once you resume. Use this if an automation is misbehaving. The old linear form automations and transactional emails are NOT affected."
        confirmWord="PAUSE"
        submitLabel="Pause automation sends"
        submitVariant="warn"
        onClose={() => setPauseOpen(false)}
        onSubmit={async (reason) => { await pauseAutomationSends(reason); }}
      />
      <EmailHoldConfirmModal
        isOpen={resumeOpen}
        title="Resume automation sends"
        description="This re-enables graph-automation sends. Any messages that queued while paused will begin sending (bounded by the per-minute volume breaker). Make sure the issue that led to the pause is resolved."
        confirmWord="RESUME"
        submitLabel="Resume sends"
        submitVariant="warn"
        onClose={() => setResumeOpen(false)}
        onSubmit={async (reason) => { await resumeAutomationSends(reason); }}
      />
    </>
  );
}
