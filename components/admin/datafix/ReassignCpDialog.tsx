import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import type { Customer360Response } from "@/types/dataFix";
import { dataFixApi } from "@/services/dataFixApi";
import { useToast } from "@/contexts/ToastContext";
import FixModal, { fixBtn, inputCls } from "./FixModal";

const DIRECT = "__direct__";

interface Props {
  data: Customer360Response;
  onClose: () => void;
  onDone: () => void;
}

export default function ReassignCpDialog({ data, onClose, onDone }: Props) {
  const { success, error } = useToast();
  const appUser = data.appUser!;
  const [selected, setSelected] = useState<string>(appUser.assignedAp || DIRECT);
  const [moveIds, setMoveIds] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const targetCp = selected === DIRECT ? null : selected;
  const targetName = targetCp ? data.cpDirectory.find((c) => c.id === targetCp)?.name || targetCp : "Direct (no Care Partner)";
  const currentName = appUser.assignedApName || "Direct (none)";
  const isFreeProgram = ["syh", "eyh"].includes(
    String((appUser.programConfig as Record<string, unknown> | null)?.registeredProgramUuid || "")
  );
  const unchanged = (appUser.assignedAp || null) === targetCp;

  const activeBookings = useMemo(() => data.bookings.filter((b) => b.status !== "cancelled"), [data.bookings]);

  const toggleBooking = (id: string) => {
    setMoveIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const submit = async () => {
    if (!reason.trim()) {
      error("Reason required", "Explain why this Care Partner is being changed — it goes in the audit log.");
      return;
    }
    setSubmitting(true);
    try {
      const result = await dataFixApi.applyFix({
        op: "reassign-cp",
        idempotencyKey: crypto.randomUUID(), // fresh per attempt — a failed try can be retried
        payload: {
          userId: appUser.uid,
          associateDocId: targetCp,
          expectedCurrentAssignedAp: appUser.assignedAp || null,
          moveBookingIds: Array.from(moveIds),
          personEmails: data.identifiers.emails,
          leadRefs: data.leads.map((l) => ({ leadId: l.id, region: l.region })),
          reason: reason.trim(),
        },
      });
      success(
        "Care Partner reassigned",
        `${currentName} → ${targetName}. Bookings moved: ${result.movedBookings?.length || 0}.`
      );
      onDone();
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      if (status === 409) {
        error("Someone changed this user first", "The Care Partner changed since you opened this page. Refresh and retry.");
      } else {
        error("Reassign failed", err instanceof Error ? err.message : "Unknown error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FixModal
      title="Reassign Care Partner"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={fixBtn("ghost")} onClick={onClose}>Cancel</button>
          <button type="button" className={fixBtn("primary")} onClick={() => void submit()} disabled={submitting || unchanged}>
            {submitting ? "Applying…" : "Apply reassign"}
          </button>
        </>
      }
    >
      <div className="text-gray-600 dark:text-gray-300">
        <span className="font-medium text-brand-text dark:text-dark-text">{appUser.name || appUser.email}</span>
        {" — currently: "}
        <span className="font-medium">{currentName}</span>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">New Care Partner</label>
        <select className={inputCls} value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value={DIRECT}>Direct (no Care Partner)</option>
          {data.cpDirectory.map((cp) => (
            <option key={cp.id} value={cp.id}>
              {cp.name}{cp.status && cp.status !== "active" ? ` (${cp.status})` : ""}
            </option>
          ))}
        </select>
      </div>

      {activeBookings.length > 0 && (
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Also move these KYH bookings to the new CP? (unchecked = they stay with the camp's CP)
          </label>
          <div className="space-y-1 max-h-40 overflow-auto rounded-lg border border-gray-200 dark:border-dark-border p-2">
            {activeBookings.map((b) => (
              <label key={b.id} className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer">
                <input type="checkbox" checked={moveIds.has(b.id)} onChange={() => toggleBooking(b.id)} />
                <span>
                  {b.eventTypeName || "KYH booking"} · {b.startTime ? new Date(b.startTime).toLocaleDateString() : "—"} · CP:{" "}
                  {b.associateName || "Direct"}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Reason (required, audited)</label>
        <textarea className={inputCls} rows={2} value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Lead actually came through Maranatha's camp in March" />
      </div>

      {/* Cascade preview */}
      <div className="rounded-lg bg-gray-50 dark:bg-dark-bg p-3 text-xs text-gray-600 dark:text-gray-300 space-y-1">
        <div className="font-medium text-gray-700 dark:text-gray-200">This will change:</div>
        <div>• App user's Care Partner (chat + display): {currentName} → {targetName}</div>
        {targetCp ? (
          <div>• Referral linkage (referralTreeCpId + referral node) → {targetName}</div>
        ) : (
          <div>• Care Partner chat removed; referral linkage is KEPT (matches system behavior for "Direct")</div>
        )}
        <div>• Paid-user mirror + enrollment attribution snapshots → {targetName}</div>
        <div>• {moveIds.size} of {activeBookings.length} bookings move to the new CP</div>
        <div>• Past referral payout events are NOT changed (history)</div>
      </div>

      {isFreeProgram && targetCp && (
        <Warning>
          This user is on a FREE program (SYH/EYH). Assigning a CP gives them care-partner chat in the app,
          which free users normally don't get. The system may clear it again on their next program change.
        </Warning>
      )}
      {appUser.assignedApName?.toLowerCase().includes("ramon") && (
        <div className="text-[11px] text-gray-400">{data.defaultCpNote}</div>
      )}
    </FixModal>
  );
}

function Warning({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200">
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{children}</span>
    </div>
  );
}
