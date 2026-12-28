/**
 * Optional "Program" and "Dates" pickers for the Send Invoice builder. The ids go to the server
 * (programId = `programs` doc id, scheduleId = `program_schedules` doc id), which resolves the
 * name and dates shown on the invoice, its email and the pay page.
 */
import { useEffect, useId, useState } from "react";
import { firestoreSchedulesApi } from "@/services/firestoreSchedules";
import type { ProgramSchedule } from "@/types/programSchedule";
import { formatDateRange } from "@/utils/payPage";

export interface ProgramChoice {
  id: string;
  slug: string;
  name: string;
}

interface Props {
  programs: ProgramChoice[];
  programId: string;
  scheduleId: string;
  onChange: (next: { programId: string; scheduleId: string }) => void;
}

const inputCls =
  "w-full px-3 py-2 rounded border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)] text-sm focus:outline-none focus:border-[var(--on-blue)]";
const labelCls = "block text-xs font-medium text-[var(--on-text-muted)] mb-1";

export default function InvoiceProgramPicker({ programs, programId, scheduleId, onChange }: Props) {
  const programSelectId = useId();
  const datesSelectId = useId();
  const [schedules, setSchedules] = useState<ProgramSchedule[]>([]);
  const [isLoadingDates, setIsLoadingDates] = useState(false);

  const program = programs.find((p) => p.id === programId);
  // Schedules store the program's slug in `programId` (older ones the doc id), as the public pages read them.
  const scheduleKey = program ? program.slug || program.id : "";

  useEffect(() => {
    setSchedules([]);
    if (!scheduleKey) return;
    let cancelled = false;
    setIsLoadingDates(true);
    firestoreSchedulesApi
      .getUpcomingByProgram(scheduleKey, 5)
      .then((list) => {
        if (!cancelled) setSchedules(list);
      })
      .catch((e: unknown) => console.error("Failed to load program dates", e))
      .finally(() => {
        if (!cancelled) setIsLoadingDates(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scheduleKey]);

  return (
    <div className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded">
      <div className="px-4 py-3 border-b border-[var(--on-border)]">
        <h2 className="font-semibold text-sm text-[var(--on-text)] tracking-wide">PROGRAM (OPTIONAL)</h2>
      </div>
      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={programSelectId} className={labelCls}>
            Program
          </label>
          <select
            id={programSelectId}
            value={programId}
            onChange={(e) => onChange({ programId: e.target.value, scheduleId: "" })}
            className={inputCls}
          >
            <option value="">No program</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {programId && (
          <div>
            <label htmlFor={datesSelectId} className={labelCls}>
              Dates
            </label>
            <select
              id={datesSelectId}
              value={scheduleId}
              onChange={(e) => onChange({ programId, scheduleId: e.target.value })}
              disabled={isLoadingDates}
              className={inputCls}
            >
              <option value="">
                {isLoadingDates ? "Loading dates…" : schedules.length ? "No dates" : "No upcoming dates"}
              </option>
              {schedules.map((s) => (
                <option key={s.id} value={s.id}>
                  {formatDateRange(s.startDate, s.endDate) || s.startDate}
                  {s.location ? ` · ${s.location}` : ""}
                </option>
              ))}
            </select>
          </div>
        )}
        <p className="sm:col-span-2 text-xs text-[var(--on-text-muted)]">
          Shown on the invoice, its email and the pay page. Nothing else on the contact changes.
        </p>
      </div>
    </div>
  );
}
