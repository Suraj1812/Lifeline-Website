/**
 * Config forms for the "Send SMS" and "Notify staff" automation steps (Release 1).
 * Config shapes match the publish gate: send-sms {body: 1..480 chars};
 * notify-staff {recipients: {mode, list?, userIds?}, subject?, message}.
 */
import { useId } from "react";
import { useAssignees } from "@/hooks/useAssignees";
import { NOTIFY_STAFF_LISTS, SMS_MAX_CHARS } from "./nodeCatalog";
import { errorCls, hintCls, inputCls, labelCls } from "./drawerStyles";

interface ConfigProps {
  config: Record<string, unknown>;
  set: (patch: Record<string, unknown>) => void;
}

/** 160 → 1 text, 320 → 2 texts, 480 → 3 texts. */
function smsLimitFor(len: number): number {
  if (len <= 160) return 160;
  if (len <= 320) return 320;
  return SMS_MAX_CHARS;
}

export function SendSmsConfig({ config, set }: ConfigProps) {
  const bodyId = useId();
  const counterId = useId();
  const body = typeof config.body === "string" ? config.body : "";
  const len = body.length;
  const limit = smsLimitFor(len);
  return (
    <div className="space-y-2">
      <div>
        <label htmlFor={bodyId} className={labelCls}>Text message</label>
        <textarea
          id={bodyId}
          className={`${inputCls} min-h-[110px]`}
          value={body}
          maxLength={SMS_MAX_CHARS}
          aria-describedby={counterId}
          placeholder="Hi {{firstName}}, …"
          onChange={(e) => set({ body: e.target.value })}
        />
        <div id={counterId} className="flex justify-between text-[11px] text-[var(--on-text-muted)] mt-1">
          <span>{len} / {limit} characters{len > 160 ? ` (${limit / 160} texts)` : ""}</span>
          <span>Max {SMS_MAX_CHARS}</span>
        </div>
        {!body.trim() && <p className={errorCls}>Write the message.</p>}
      </div>
      <p className={hintCls}>
        Goes only to contacts whose Bulk SMS Status is Opt-In. &lsquo;Reply STOP to stop&rsquo; is added.
      </p>
    </div>
  );
}

type RecipientMode = "list" | "assigned" | "users";

interface Recipients { mode: RecipientMode; list?: string; userIds?: string[]; }

function readRecipients(v: unknown): Recipients {
  const r = (v && typeof v === "object" ? v : {}) as { mode?: unknown; list?: unknown; userIds?: unknown };
  const mode: RecipientMode = r.mode === "assigned" || r.mode === "users" ? r.mode : "list";
  return {
    mode,
    list: typeof r.list === "string" ? r.list : undefined,
    userIds: Array.isArray(r.userIds) ? r.userIds.filter((x): x is string => typeof x === "string") : undefined,
  };
}

export function NotifyStaffConfig({ config, set }: ConfigProps) {
  const modeId = useId();
  const listId = useId();
  const subjectId = useId();
  const messageId = useId();
  const team = useAssignees();
  const rec = readRecipients(config.recipients);
  const message = typeof config.message === "string" ? config.message : "";
  const userIds = rec.userIds ?? [];

  const setMode = (mode: RecipientMode) => {
    if (mode === "list") set({ recipients: { mode, list: rec.list || "enrollment-created" } });
    else if (mode === "users") set({ recipients: { mode, userIds } });
    else set({ recipients: { mode } });
  };
  const toggleUser = (uid: string, on: boolean) => {
    const next = on ? [...userIds.filter((x) => x !== uid), uid] : userIds.filter((x) => x !== uid);
    set({ recipients: { mode: "users", userIds: next } });
  };

  // Staff already picked but no longer admins still show, so they can be removed.
  const people = [...(team ?? [])];
  for (const uid of userIds) if (!people.some((p) => p.uid === uid)) people.push({ uid, label: "Former team member" });

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={modeId} className={labelCls}>Send to</label>
        <select id={modeId} className={inputCls} value={rec.mode} onChange={(e) => setMode(e.target.value as RecipientMode)}>
          <option value="list">A notification list</option>
          <option value="assigned">The assigned person</option>
          <option value="users">Specific staff</option>
        </select>
      </div>

      {rec.mode === "list" && (
        <div>
          <label htmlFor={listId} className={labelCls}>List</label>
          <select id={listId} className={inputCls} value={rec.list || "enrollment-created"}
            onChange={(e) => set({ recipients: { mode: "list", list: e.target.value } })}>
            {NOTIFY_STAFF_LISTS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <p className={hintCls}>The people on this list in Settings → Notifications.</p>
        </div>
      )}

      {rec.mode === "assigned" && (
        <p className={hintCls}>Goes to the staff member the contact is assigned to.</p>
      )}

      {rec.mode === "users" && (
        <fieldset>
          <legend className={labelCls}>Staff</legend>
          {team === undefined ? (
            <p className={hintCls}>Loading staff…</p>
          ) : people.length === 0 ? (
            <p className={hintCls}>No staff found.</p>
          ) : (
            <div className="max-h-44 overflow-y-auto border border-[var(--on-border)] rounded p-1.5 space-y-0.5">
              {people.map((p) => (
                <label key={p.uid} className="flex items-center gap-2 text-[13px] text-[var(--on-text)] px-1 py-0.5 rounded hover:bg-[var(--on-row-hover)]">
                  <input type="checkbox" checked={userIds.includes(p.uid)} onChange={(e) => toggleUser(p.uid, e.target.checked)} />
                  {p.label}
                </label>
              ))}
            </div>
          )}
          {userIds.length === 0 && <p className={errorCls}>Pick at least one person.</p>}
        </fieldset>
      )}

      <div>
        <label htmlFor={subjectId} className={labelCls}>Subject (optional)</label>
        <input id={subjectId} className={inputCls} value={typeof config.subject === "string" ? config.subject : ""}
          placeholder="New enrollment: {{firstName}} {{lastName}}"
          onChange={(e) => set({ subject: e.target.value })} />
      </div>
      <div>
        <label htmlFor={messageId} className={labelCls}>Message</label>
        <textarea id={messageId} className={`${inputCls} min-h-[100px]`} value={message}
          aria-required="true"
          onChange={(e) => set({ message: e.target.value })} />
        {!message.trim() && <p className={errorCls}>Write the message.</p>}
      </div>
    </div>
  );
}
