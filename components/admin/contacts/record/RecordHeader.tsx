/**
 * Contact page header (Abe's design, simplified Dec 2026): name, client ID, "Client since", the top 2 chips + "+N"
 * (urgent first), the Status and Assigned pickers, three main buttons (Call · Email · Text), and every other action
 * under "⋯": Edit, Add note, Add task, Schedule, Invoice, Log call, Delete. Nothing was removed; items keep their
 * "why it is off" reasons (e.g. deceased) inside the menu.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, CalendarPlus, FileText, ListTodo, Mail, MessageSquare, MoreHorizontal, NotebookPen, Pencil, Phone, PhoneCall, Trash2 } from "lucide-react";
import type { Lead } from "@/types/lead";
import type { ContactOverview } from "@/types/contactRecord";
import { FOCUS, TONE_CLASS, fmtDay } from "./format";

export interface HeaderActions {
  onEdit: () => void;
  onEmail: () => void;
  emailDisabledReason?: string;
  onSms?: () => void;
  smsDisabledReason?: string;
  onAddNote: () => void;
  onAddTask: () => void;
  onSchedule?: () => void;
  scheduleDisabledReason?: string;
  onInvoice?: () => void;
  onLogCall: () => void;
  onDelete: () => void;
}

interface Props {
  lead: Lead;
  overview: ContactOverview | null;
  backLabel: string;
  onBack: () => void;
  actions: HeaderActions;
  /** Status + Assigned pickers, shown under the name. */
  pickers?: ReactNode;
}

function Btn({ icon, label, onClick, disabledReason, href }: { icon: ReactNode; label: string; onClick?: () => void; disabledReason?: string; href?: string }) {
  const cls = `inline-flex items-center gap-1.5 rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] px-3 h-9 text-sm hover:bg-[var(--on-row-hover)] disabled:opacity-50 disabled:cursor-not-allowed ${FOCUS}`;
  if (href) return <a href={href} className={cls}>{icon}{label}</a>;
  return (
    <button type="button" onClick={onClick} disabled={!onClick || !!disabledReason} title={disabledReason} className={cls}>
      {icon}
      {label}
    </button>
  );
}

/** E.164-ish dial string for a tel: link (Dialpad picks it up when it is the computer's calling app). */
function telHref(phone?: string): string | undefined {
  const digits = String(phone ?? "").replace(/[^\d+]/g, "");
  if (digits.replace(/\D/g, "").length < 7) return undefined;
  return `tel:${digits.startsWith("+") ? digits : digits.length === 10 ? `+1${digits}` : `+${digits}`}`;
}

interface MenuItem {
  label: string;
  icon: ReactNode;
  on?: () => void;
  reason?: string;
  danger?: boolean;
}

/** The "⋯" menu: Esc and click-outside close it, arrow keys move, disabled items say why. */
function MoreMenu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]:not([aria-disabled=true])")?.focus();
    const onDown = (e: MouseEvent) => { if (!wrapRef.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); setOpen(false); btnRef.current?.focus(); }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const list = Array.from(menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []);
    const i = list.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : e.key === "ArrowDown" ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
    list[next]?.focus();
  };

  return (
    <div className="relative" ref={wrapRef}>
      <button
        ref={btnRef}
        type="button"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center justify-center rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] h-9 w-9 hover:bg-[var(--on-row-hover)] ${FOCUS}`}
      >
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>
      {open && (
        <div ref={menuRef} role="menu" onKeyDown={onMenuKey} className="absolute right-0 z-20 mt-1 w-60 rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] py-1 shadow-xl">
          {items.map((m) => {
            const off = !m.on || !!m.reason;
            return (
              <button
                key={m.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-disabled={off}
                onClick={() => {
                  if (off) return;
                  setOpen(false);
                  m.on?.();
                }}
                className={`flex w-full items-start gap-2.5 px-3 py-2 text-left text-sm hover:bg-[var(--on-row-hover)] focus:bg-[var(--on-row-hover)] focus:outline-none ${off ? "opacity-50 cursor-not-allowed" : ""} ${m.danger ? "text-[var(--on-danger)]" : ""}`}
              >
                <span className="mt-0.5 shrink-0 text-[var(--on-text-muted)]">{m.icon}</span>
                <span>
                  {m.label}
                  {m.reason && <span className="block text-xs text-[var(--on-text-muted)]">{m.reason}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function RecordHeader({ lead, overview, backLabel, onBack, actions, pickers }: Props) {
  const name = `${lead.firstName ?? ""} ${lead.lastName ?? ""}`.trim() || "(no name)";
  const chips = overview?.chips ?? [];
  const extra = chips.length - 2;
  const tel = telHref(lead.phone);
  const sub = [
    overview?.clientId ? `Client ID ${overview.clientId}` : "",
    overview?.customerSince ? `Client since ${fmtDay(overview.customerSince)}` : "",
    lead.email ?? "",
  ].filter(Boolean);
  const icon = (n: ReactNode) => n;

  return (
    <div className="bg-[var(--on-surface)] border-b border-[var(--on-border)] px-4 sm:px-5 py-4 space-y-2">
      <button type="button" onClick={onBack} className={`inline-flex items-center gap-1.5 text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)] ${FOCUS}`}>
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> {backLabel}
      </button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 tabIndex={-1} className="text-2xl font-bold text-[var(--on-text)] break-words outline-none" data-record-title>
            {name}
          </h1>
          {sub.length > 0 && <p className="text-sm text-[var(--on-text-muted)] break-words">{sub.join(" · ")}</p>}
          {(pickers || chips.length > 0) && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {pickers}
              {chips.slice(0, 2).map((c, i) => (
                <span key={i} className={`rounded px-1.5 py-0.5 text-xs font-medium ${TONE_CLASS[c.tone]}`}>{c.text}</span>
              ))}
              {extra > 0 && (
                <span className="text-xs text-[var(--on-text-muted)]" title={chips.slice(2).map((c) => c.text).join(" · ")}>+{extra}</span>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tel ? (
            <Btn icon={<Phone className="w-4 h-4" aria-hidden="true" />} label="Call" href={tel} />
          ) : (
            <Btn icon={<Phone className="w-4 h-4" aria-hidden="true" />} label="Call" disabledReason="No phone number" />
          )}
          <Btn icon={<Mail className="w-4 h-4" aria-hidden="true" />} label="Email" onClick={actions.onEmail} disabledReason={actions.emailDisabledReason} />
          <Btn icon={<MessageSquare className="w-4 h-4" aria-hidden="true" />} label="Text" onClick={actions.onSms} disabledReason={actions.smsDisabledReason} />
          <MoreMenu
            items={[
              { label: "Edit", icon: icon(<Pencil className="w-4 h-4" />), on: actions.onEdit },
              { label: "Add note", icon: icon(<NotebookPen className="w-4 h-4" />), on: actions.onAddNote },
              { label: "Add task", icon: icon(<ListTodo className="w-4 h-4" />), on: actions.onAddTask },
              { label: "Schedule", icon: icon(<CalendarPlus className="w-4 h-4" />), on: actions.onSchedule, reason: actions.scheduleDisabledReason },
              { label: "Invoice", icon: icon(<FileText className="w-4 h-4" />), on: actions.onInvoice },
              { label: "Log call", icon: icon(<PhoneCall className="w-4 h-4" />), on: actions.onLogCall },
              { label: "Delete contact", icon: icon(<Trash2 className="w-4 h-4" />), on: actions.onDelete, danger: true },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
