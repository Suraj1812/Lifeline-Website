/**
 * KYH · check-ups (Aditya, 4 Nov 2026): typed check-ups (one row each) with the change since the first one, the
 * readings that already exist (Ontraport evaluation, app) labelled by source, and "+ Add check-up".
 */
import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { contactRecordApi, type Checkup, type ExistingReading } from "@/services/contactRecordApi";
import { useToast } from "@/contexts/ToastContext";
import AddCheckupForm from "./AddCheckupForm";
import { FOCUS, fmtDay } from "./format";

interface Props {
  leadId: string;
  canEdit: boolean;
}

export const CHECKUP_LABEL: Record<Checkup["type"], string> = { first: "First", start: "Start of program", end: "End of program", other: "Other" };

function change(first: Checkup | undefined, last: Checkup | undefined): string {
  if (!first || !last || first.id === last.id) return "";
  const parts: string[] = [];
  const diff = (a?: number, b?: number) => (a !== undefined && b !== undefined ? Math.round((b - a) * 10) / 10 : undefined);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  const w = diff(first.readings.weightLbs, last.readings.weightLbs);
  if (w !== undefined) parts.push(`weight ${sign(w)} lbs`);
  const g = diff(first.readings.glucose, last.readings.glucose);
  if (g !== undefined) parts.push(`glucose ${sign(g)}`);
  const s = diff(first.readings.bpSys, last.readings.bpSys);
  const d = diff(first.readings.bpDia, last.readings.bpDia);
  if (s !== undefined && d !== undefined) parts.push(`blood pressure ${sign(s)} / ${sign(d)}`);
  return parts.length ? `Change since first check-up: ${parts.join(" · ")}` : "";
}

export default function CheckupsPanel({ leadId, canEdit }: Props) {
  const { error } = useToast();
  const [checkups, setCheckups] = useState<Checkup[] | null>(null);
  const [existing, setExisting] = useState<ExistingReading[]>([]);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const data = await contactRecordApi.checkups(leadId);
      setCheckups(data.checkups);
      setExisting(data.existing);
    } catch {
      setFailed(true);
    }
  }, [leadId]);
  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (id: string) => {
    if (!window.confirm("Remove this check-up? It will no longer show on the contact.")) return;
    try {
      await contactRecordApi.removeCheckup(leadId, id);
      void load();
    } catch (e: unknown) {
      error("Could not remove the check-up", e instanceof Error ? e.message : "Please try again.");
    }
  };

  const summary = checkups ? change(checkups[0], checkups[checkups.length - 1]) : "";
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">KYH · check-ups</h3>
        {canEdit && !adding && (
          <button type="button" onClick={() => setAdding(true)} className={`inline-flex items-center gap-1 text-sm text-[var(--on-blue-strong)] hover:underline ${FOCUS}`}>
            <Plus className="w-4 h-4" aria-hidden="true" /> Add check-up
          </button>
        )}
      </div>
      {adding && <AddCheckupForm leadId={leadId} onDone={() => { setAdding(false); void load(); }} onCancel={() => setAdding(false)} />}
      {failed && <p className="text-sm text-[var(--on-warning)]">Couldn&rsquo;t load check-ups. <button type="button" onClick={() => void load()} className="underline">Retry</button></p>}
      {checkups && checkups.length === 0 && !failed && <p className="text-sm text-[var(--on-text-muted)]">No check-ups typed in yet.</p>}
      {checkups && checkups.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-[var(--on-text-muted)]">
                {["Date", "Check-up", "Weight", "BMI", "Blood pressure", "Glucose", "Energy", "Notes", "Entered by", ""].map((h) => (
                  <th key={h} scope="col" className="py-1 pr-3 font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {checkups.map((c) => (
                <tr key={c.id} className="border-t border-[var(--on-border)]">
                  <td className="py-1.5 pr-3 whitespace-nowrap">{fmtDay(c.takenAt)}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap">{CHECKUP_LABEL[c.type]}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap">{c.readings.weightLbs !== undefined ? `${c.readings.weightLbs} lbs` : "—"}</td>
                  <td className="py-1.5 pr-3">{c.readings.bmi ?? "—"}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap">{c.readings.bpSys !== undefined ? `${c.readings.bpSys} / ${c.readings.bpDia}` : "—"}</td>
                  <td className="py-1.5 pr-3">{c.readings.glucose ?? "—"}</td>
                  <td className="py-1.5 pr-3">{c.readings.energy !== undefined ? `${c.readings.energy}/10` : "—"}</td>
                  <td className="py-1.5 pr-3 min-w-[10rem]">{c.readings.notes ?? ""}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap">{c.enteredByName}</td>
                  <td className="py-1.5">
                    {canEdit && (
                      <button type="button" onClick={() => void remove(c.id)} aria-label={`Remove the ${fmtDay(c.takenAt)} check-up`} className={`text-[var(--on-text-muted)] hover:text-[var(--on-danger)] ${FOCUS}`}>
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {summary && <p className="text-sm font-medium">{summary}</p>}
      {existing.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-[var(--on-text-muted)] mb-1">Readings already on file</h4>
          <ul className="text-sm space-y-0.5">
            {existing.map((r, i) => (
              <li key={i}>
                {r.label}: <span className="font-medium">{r.value}</span>
                <span className="text-xs text-[var(--on-text-muted)]"> · {r.source}{r.at ? `, ${fmtDay(r.at)}` : ", date unknown"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
