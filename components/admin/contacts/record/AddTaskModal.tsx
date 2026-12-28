/**
 * Add task (Aditya, 4 Nov 2026): what to do, due date/time, who it is for (any CRM staff member, default you).
 * Saved by the server (signed); the assignee gets a personal bell alert when it is someone else.
 */
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { getAllWebsiteAdmins } from "@/services/firestoreWebsiteAdmins";
import { contactRecordApi, newRequestId } from "@/services/contactRecordApi";
import { useToast } from "@/contexts/ToastContext";
import { FOCUS } from "./format";

interface Props {
  leadId: string;
  myUid: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function AddTaskModal({ leadId, myUid, onClose, onSaved }: Props) {
  const { success, error } = useToast();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [assignee, setAssignee] = useState(myUid);
  const [staff, setStaff] = useState<{ uid: string; label: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const requestId = useRef(newRequestId());
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    void getAllWebsiteAdmins().then((list) =>
      setStaff(list.map((a) => ({ uid: a.uid, label: a.uid === myUid ? "Me" : a.email.split("@")[0] || a.uid })).sort((x, y) => (x.uid === myUid ? -1 : y.uid === myUid ? 1 : x.label.localeCompare(y.label)))),
    );
  }, [myUid]);

  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await contactRecordApi.addTask(leadId, {
        title: title.trim(),
        ...(due ? { dueAt: new Date(due).toISOString() } : {}),
        ...(assignee ? { assignedTo: assignee } : {}),
        clientRequestId: requestId.current,
      });
      success("Task added");
      onSaved();
      onClose();
    } catch (e: unknown) {
      error("Could not add the task", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="addtask-h" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <form
        className="on-crm w-full max-w-md rounded-lg bg-[var(--on-surface)] p-5 space-y-3 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="flex items-center justify-between">
          <h2 id="addtask-h" className="text-base font-semibold">Add task</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={FOCUS}><X className="w-4 h-4" /></button>
        </div>
        <label className="block text-sm">
          What to do
          <input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required className={`mt-1 w-full rounded-md border border-[var(--on-border)] bg-transparent px-2 py-1.5 ${FOCUS}`} />
        </label>
        <label className="block text-sm">
          Due (optional)
          <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className={`mt-1 w-full rounded-md border border-[var(--on-border)] bg-transparent px-2 py-1.5 ${FOCUS}`} />
        </label>
        <label className="block text-sm">
          For
          <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={`mt-1 w-full rounded-md border border-[var(--on-border)] bg-transparent px-2 py-1.5 ${FOCUS}`}>
            {staff.length === 0 && <option value={myUid}>Me</option>}
            {staff.map((s) => <option key={s.uid} value={s.uid}>{s.label}</option>)}
          </select>
        </label>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className={`rounded-md border border-[var(--on-border)] px-3 py-1.5 text-sm ${FOCUS}`}>Cancel</button>
          <button type="submit" disabled={saving || !title.trim()} className={`rounded-md bg-[var(--on-tab-active)] px-3 py-1.5 text-sm font-medium text-white disabled:opacity-60 ${FOCUS}`}>
            {saving ? "Saving…" : "Add task"}
          </button>
        </div>
      </form>
    </div>
  );
}
