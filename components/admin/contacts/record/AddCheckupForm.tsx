/**
 * "+ Add check-up": type, date, weight (lbs), BMI as typed, blood pressure, random glucose, energy 1–10, notes.
 * The server checks the ranges again and stores the readings encrypted; "entered by" is filled automatically.
 */
import { useRef, useState } from "react";
import { contactRecordApi, newRequestId, type CheckupReadings, type CheckupType } from "@/services/contactRecordApi";
import { useToast } from "@/contexts/ToastContext";
import { FOCUS } from "./format";

interface Props {
  leadId: string;
  onDone: () => void;
  onCancel: () => void;
}

const TYPES: Array<[CheckupType, string]> = [["first", "First"], ["start", "Start of program"], ["end", "End of program"], ["other", "Other"]];
const NUMS: Array<[keyof CheckupReadings, string, number, number, number]> = [
  ["weightLbs", "Weight (lbs)", 50, 700, 0.1],
  ["bmi", "BMI", 10, 80, 0.1],
  ["bpSys", "Blood pressure (top)", 60, 260, 1],
  ["bpDia", "Blood pressure (bottom)", 30, 160, 1],
  ["glucose", "Random glucose", 20, 600, 1],
  ["energy", "Energy (1–10)", 1, 10, 1],
];

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function AddCheckupForm({ leadId, onDone, onCancel }: Props) {
  const { success, error } = useToast();
  const [type, setType] = useState<CheckupType>("first");
  const [date, setDate] = useState(today());
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const requestId = useRef(newRequestId());

  const save = async () => {
    const readings: CheckupReadings = {};
    for (const [k] of NUMS) {
      const v = values[k];
      if (v !== undefined && v !== "") (readings as Record<string, number>)[k] = Number(v);
    }
    if (notes.trim()) readings.notes = notes.trim();
    setSaving(true);
    try {
      await contactRecordApi.addCheckup(leadId, { type, takenAt: date, readings, clientRequestId: requestId.current });
      success("Check-up saved");
      onDone();
    } catch (e: unknown) {
      error("Could not save the check-up", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const input = `mt-1 w-full rounded-md border border-[var(--on-border)] bg-transparent px-2 py-1.5 text-sm ${FOCUS}`;
  return (
    <form
      className="rounded-md border border-[var(--on-border)] p-3 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <label className="text-sm">Check-up
          <select value={type} onChange={(e) => setType(e.target.value as CheckupType)} className={input}>
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="text-sm">Date
          <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} required className={input} />
        </label>
        {NUMS.map(([k, label, min, max, step]) => (
          <label key={k} className="text-sm">{label}
            <input type="number" inputMode="decimal" min={min} max={max} step={step} value={values[k] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} className={input} />
          </label>
        ))}
      </div>
      <label className="block text-sm">Notes
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className={input} />
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className={`rounded-md bg-[var(--on-tab-active)] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60 ${FOCUS}`}>{saving ? "Saving…" : "Save check-up"}</button>
        <button type="button" onClick={onCancel} className={`rounded-md border border-[var(--on-border)] px-3 py-1.5 text-sm ${FOCUS}`}>Cancel</button>
      </div>
    </form>
  );
}
