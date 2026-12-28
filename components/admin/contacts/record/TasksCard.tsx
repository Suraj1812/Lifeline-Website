/**
 * Open tasks on this contact (hidden when there are none). Ticking one marks it done on the server, which logs it on
 * the timeline.
 */
import { useState } from "react";
import type { OverviewTask } from "@/types/contactRecord";
import { contactRecordApi } from "@/services/contactRecordApi";
import { useToast } from "@/contexts/ToastContext";
import { FOCUS, fmtDayTime } from "./format";

interface Props {
  leadId: string;
  tasks: OverviewTask[];
  onChanged: () => void;
}

export default function TasksCard({ leadId, tasks, onChanged }: Props) {
  const { error } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  if (tasks.length === 0) return null;
  const done = async (id: string) => {
    setBusy(id);
    try {
      await contactRecordApi.setTaskDone(leadId, id, true);
      onChanged();
    } catch (e: unknown) {
      error("Could not update the task", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-labelledby="tasks-h" className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4">
      <h2 id="tasks-h" className="text-sm font-semibold mb-2">Open tasks ({tasks.length})</h2>
      <ul className="space-y-2">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-2">
            <input
              type="checkbox"
              aria-label={`Mark "${t.title}" done`}
              disabled={busy === t.id}
              onChange={() => void done(t.id)}
              className={`mt-0.5 ${FOCUS}`}
            />
            <div className="min-w-0">
              <div className="text-sm break-words">{t.title}</div>
              <div className={`text-xs ${t.overdue ? "text-[var(--on-warning)] font-medium" : "text-[var(--on-text-muted)]"}`}>
                {t.dueAt ? `${t.overdue ? "Overdue · " : "Due "}${fmtDayTime(t.dueAt)}` : "No due date"}
                {t.assignedToName ? ` · for ${t.assignedToName}` : ""}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
