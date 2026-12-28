import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { C360Lead, DeleteLeadBlastRadius } from "@/types/dataFix";
import { dataFixApi } from "@/services/dataFixApi";
import { useToast } from "@/contexts/ToastContext";
import FixModal, { fixBtn, inputCls, centsMoney } from "./FixModal";

interface Props {
  lead: C360Lead;
  onClose: () => void;
  onDone: () => void;
}

/**
 * Tiered delete:
 *  - clean lead → single confirm
 *  - cash/free history → warning confirm
 *  - online revenue → server returns 412 with the blast radius → second layer:
 *    "I still want to delete" → type DELETE → permanent delete + full cleanup.
 */
export default function DeleteLeadDialog({ lead, onClose, onDone }: Props) {
  const { success, error } = useToast();
  const [blast, setBlast] = useState<DeleteLeadBlastRadius | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (withConfirm: boolean) => {
    setSubmitting(true);
    try {
      const result = await dataFixApi.applyFix({
        op: "delete-lead",
        idempotencyKey: crypto.randomUUID(),
        payload: {
          leadId: lead.id,
          region: lead.region,
          ...(withConfirm ? { confirmText: confirmText.trim() } : {}),
        },
      });
      success(
        "Lead deleted",
        `Removed permanently. ${result.activitiesDeleted || 0} activities cleaned, ${result.listsDecremented?.length || 0} list counters updated.`
      );
      onDone();
    } catch (err: unknown) {
      const e = err as { status?: number; data?: { blastRadius?: DeleteLeadBlastRadius; error?: string } };
      if (e.status === 412 && e.data?.blastRadius) {
        // Layer 1 block: show what's linked, require explicit escalation.
        setBlast(e.data.blastRadius);
      } else {
        error("Delete failed", err instanceof Error ? err.message : "Unknown error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const hasLocalHistory = (lead.revenue || 0) > 0 || Boolean(lead.enrollmentId);

  return (
    <FixModal
      title="Delete lead"
      onClose={onClose}
      footer={
        blast ? (
          <>
            <button type="button" className={fixBtn("ghost")} onClick={onClose}>Keep lead</button>
            {!acknowledged ? (
              <button type="button" className={fixBtn("danger")} onClick={() => setAcknowledged(true)}>
                I still want to delete
              </button>
            ) : (
              <button
                type="button"
                className={fixBtn("danger")}
                disabled={submitting || confirmText.trim() !== "DELETE"}
                onClick={() => void submit(true)}
              >
                {submitting ? "Deleting…" : "Permanently delete"}
              </button>
            )}
          </>
        ) : (
          <>
            <button type="button" className={fixBtn("ghost")} onClick={onClose}>Keep lead</button>
            <button type="button" className={fixBtn("danger")} disabled={submitting} onClick={() => void submit(false)}>
              {submitting ? "Deleting…" : "Delete lead"}
            </button>
          </>
        )
      }
    >
      <div className="text-gray-600 dark:text-gray-300">
        <span className="font-medium text-brand-text dark:text-dark-text">{lead.name || lead.email || lead.id}</span>
        {lead.email && <span className="text-xs"> · {lead.email}</span>}
        <span className="text-[10px] ml-2 uppercase text-gray-400">{lead.region}</span>
      </div>

      {!blast && (
        <div className={`rounded-lg p-3 text-xs ${hasLocalHistory
          ? "bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200"
          : "bg-gray-50 dark:bg-dark-bg text-gray-600 dark:text-gray-300"}`}>
          {hasLocalHistory ? (
            <>This lead shows revenue ({lead.revenue} {lead.revenueCurrency?.toUpperCase()}) or a linked enrollment.
              Deleting removes the CRM record permanently — enrollments, bookings, and the app account are never deleted.</>
          ) : (
            <>Deletion is permanent. The lead's activities are cleaned up and list counters adjusted.
              Enrollments, bookings, and app accounts are never touched.</>
          )}
        </div>
      )}

      {blast && (
        <div className="space-y-3">
          <div className="flex gap-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold mb-1">This lead has ONLINE payment history:</div>
              {blast.enrollments.map((e) => (
                <div key={e.id}>• {e.programSlug.toUpperCase()} enrollment — {centsMoney("usd", e.amountPaid)}{e.online ? " (online)" : ""}</div>
              ))}
              {blast.bookingCount > 0 && <div>• {blast.bookingCount} KYH booking{blast.bookingCount === 1 ? "" : "s"}</div>}
              {blast.leadRevenue > 0 && <div>• Lead revenue on record: {blast.leadRevenue}</div>}
              <div className="mt-1">Those records stay — only the CRM lead (and its activities/list memberships) is deleted. This cannot be undone.</div>
            </div>
          </div>
          {acknowledged && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">Type DELETE to confirm</label>
              <input className={inputCls} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
            </div>
          )}
        </div>
      )}
    </FixModal>
  );
}
