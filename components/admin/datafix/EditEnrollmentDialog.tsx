import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { C360Enrollment, EditEnrollmentPayload } from "@/types/dataFix";
import { dataFixApi } from "@/services/dataFixApi";
import { useToast } from "@/contexts/ToastContext";
import FixModal, { fixBtn, inputCls, centsMoney } from "./FixModal";

const PROGRAM_SLUGS = ["kyh", "dyh", "tyh", "syh", "eyh"];
const STATUSES = ["active", "cancelled", "pending", "refunded"] as const;

interface Props {
  enrollment: C360Enrollment;
  pointedAtByLead: boolean; // lead.enrollmentId === this enrollment
  onClose: () => void;
  onDone: () => void;
}

export default function EditEnrollmentDialog({ enrollment, pointedAtByLead, onClose, onDone }: Props) {
  const { success, error } = useToast();
  const [programSlug, setProgramSlug] = useState(enrollment.programSlug);
  const [amount, setAmount] = useState(String(enrollment.amountPaid / 100));
  const [currency, setCurrency] = useState(enrollment.currency || "usd");
  const [status, setStatus] = useState(enrollment.status);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const newAmountCents = Math.round((parseFloat(amount) || 0) * 100);
  const changes: EditEnrollmentPayload["changes"] = {};
  if (programSlug !== enrollment.programSlug) changes.programSlug = programSlug;
  if (newAmountCents !== enrollment.amountPaid) changes.amountPaid = newAmountCents;
  if (currency !== enrollment.currency) changes.currency = currency;
  if (status !== enrollment.status) changes.status = status as (typeof STATUSES)[number];

  const touchesMoney = changes.amountPaid !== undefined || changes.currency !== undefined;
  const cancelling = changes.status === "cancelled";
  const hasChanges = Object.keys(changes).length > 0;
  const needsReason = enrollment.isOnlinePaid && touchesMoney;

  const submit = async () => {
    if (needsReason && !reason.trim()) {
      error("Reason required", "Editing the value of an online-paid enrollment requires a reason (audited).");
      return;
    }
    setSubmitting(true);
    try {
      await dataFixApi.applyFix({
        op: "edit-enrollment",
        idempotencyKey: crypto.randomUUID(),
        payload: { enrollmentId: enrollment.id, region: enrollment.region, changes, reason: reason.trim() },
      });
      success("Enrollment updated", "Log record corrected. App access was NOT changed.");
      onDone();
    } catch (err: unknown) {
      error("Edit failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FixModal
      title={`Edit enrollment — ${enrollment.programName || enrollment.programSlug.toUpperCase()}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={fixBtn("ghost")} onClick={onClose}>Cancel</button>
          <button type="button" className={fixBtn("primary")} onClick={() => void submit()} disabled={submitting || !hasChanges}>
            {submitting ? "Saving…" : "Save correction"}
          </button>
        </>
      }
    >
      <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-3 text-xs text-blue-800 dark:text-blue-200">
        This edits the <b>log record only</b> — the customer's live program access in the app is not touched.
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Program</label>
          <select className={inputCls} value={programSlug} onChange={(e) => setProgramSlug(e.target.value)}>
            {PROGRAM_SLUGS.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
            {!PROGRAM_SLUGS.includes(enrollment.programSlug) && (
              <option value={enrollment.programSlug}>{enrollment.programSlug}</option>
            )}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Status</label>
          <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            {!STATUSES.includes(enrollment.status as (typeof STATUSES)[number]) && (
              <option value={enrollment.status}>{enrollment.status}</option>
            )}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Amount ({currency === "inr" ? "₹ rupees" : "$ dollars"})
          </label>
          <input className={inputCls} type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">Currency</label>
          <select className={inputCls} value={currency} onChange={(e) => setCurrency(e.target.value)}>
            <option value="usd">USD</option>
            <option value="inr">INR</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">
          Reason {needsReason ? "(required — online payment)" : "(recommended, audited)"}
        </label>
        <textarea className={inputCls} rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Recorded under the wrong program at the camp counter" />
      </div>

      {enrollment.isOnlinePaid && touchesMoney && (
        <div className="flex gap-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            This enrollment was paid <b>online via {enrollment.paymentGateway || "Stripe/Razorpay"}</b>. You are editing the
            LOG only — the actual charge of {centsMoney(enrollment.currency, enrollment.amountPaid)} is <b>unchanged</b>.
            No refund or charge happens here.
          </span>
        </div>
      )}

      {hasChanges && (
        <div className="rounded-lg bg-gray-50 dark:bg-dark-bg p-3 text-xs text-gray-600 dark:text-gray-300 space-y-1">
          <div className="font-medium text-gray-700 dark:text-gray-200">This will change:</div>
          {changes.programSlug && <div>• Program log: {enrollment.programSlug.toUpperCase()} → {changes.programSlug.toUpperCase()}</div>}
          {changes.amountPaid !== undefined && (
            <div>• Value log: {centsMoney(enrollment.currency, enrollment.amountPaid)} → {centsMoney(currency, newAmountCents)}</div>
          )}
          {changes.status && <div>• Status: {enrollment.status} → {changes.status}</div>}
          {cancelling && pointedAtByLead && <div className="text-red-600 dark:text-red-400">• Lead revenue → 0 (this is the enrollment the lead's revenue points at)</div>}
          {!cancelling && changes.amountPaid !== undefined && pointedAtByLead && (
            <div>• Lead revenue → {centsMoney(currency, newAmountCents)} (lead points at this enrollment)</div>
          )}
          {changes.amountPaid !== undefined && !pointedAtByLead && (
            <div>• Lead revenue unchanged (lead points at a different/no enrollment)</div>
          )}
          <div>• App program access: NOT changed</div>
        </div>
      )}
    </FixModal>
  );
}
