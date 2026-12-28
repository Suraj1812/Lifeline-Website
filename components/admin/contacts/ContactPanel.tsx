/**
 * The side panel that opens from a row's eye button: everything staff need to follow up with one person without
 * leaving the list — Status, Assigned to, the latest inquiry in full (program, where it came from, their words),
 * how to reach them, and a link to the full record. Replaces the old centred Quick View pop-up; every action it
 * had (email, text, log call, view details) is still here.
 *
 * A modal side sheet: focus stays inside while open, the page behind does not scroll, Esc closes (a menu or a
 * dialog opened from the panel closes first), and focus returns to the row's eye button.
 */
import { useEffect, useRef, useState } from "react";
import { ExternalLink, Mail, MessageSquare, Phone, PhoneCall, X } from "lucide-react";
import type { Lead } from "@/types/lead";
import { useAuth } from "@/contexts/AuthContext";
import SendEmailModal from "@/components/admin/crm/SendEmailModal";
import LogCallModal from "@/components/admin/crm/LogCallModal";
import SendTextDialog from "@/components/admin/contacts/record/SendTextDialog";
import StatusPicker, { type StatusOption } from "@/components/admin/contacts/columns/StatusPicker";
import AssigneePicker from "@/components/admin/contacts/AssigneePicker";
import { inquiryFor, type ProgramNames } from "@/services/contacts/inquiry";
import { fullName } from "@/services/contacts/columnValues";
import type { Assignee } from "@/services/contacts/leadWork";

interface Props {
  lead: Lead;
  programNames: ProgramNames;
  statusOptions: StatusOption[] | undefined;
  onStatusChange: (lead: Lead, next: string) => Promise<void>;
  onAssigneeChange: (lead: Lead, who: Assignee | null) => Promise<void>;
  onOpenRecord: (id: string) => void;
  onClose: () => void;
  userId: string;
  userName: string;
}

type Modal = "email" | "text" | "call" | null;

/** E.164-ish dial string for a tel: link (Dialpad picks it up when it is the computer's calling app). */
function telHref(phone?: string): string | undefined {
  const digits = String(phone ?? "").replace(/[^\d+]/g, "");
  if (digits.replace(/\D/g, "").length < 7) return undefined;
  return `tel:${digits.startsWith("+") ? digits : digits.length === 10 ? `+1${digits}` : `+${digits}`}`;
}

function when(v?: string): string {
  if (!v) return "—";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

const ACTION =
  "inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-[var(--on-border)] text-sm text-[var(--on-text)] hover:bg-[var(--on-row-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)] disabled:opacity-50 disabled:cursor-not-allowed";

export default function ContactPanel(p: Props) {
  const { lead } = p;
  const { hasPermission } = useAuth();
  const [modal, setModal] = useState<Modal>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<Modal>(null);
  modalRef.current = modal;

  const name = fullName(lead) || "(no name)";
  const inq = inquiryFor(lead, p.programNames);
  const tel = telHref(lead.phone);
  // Same rule as the contact page: a contact marked Deceased gets no email or text from here.
  const deceased = String(lead.customFields?.status ?? "").trim().toLowerCase() === "deceased";
  const sendBlocked = deceased ? "Marked deceased — sending is turned off." : undefined;
  const canText = hasPermission("email_templates.manage");
  const status = typeof lead.customFields?.status === "string" ? lead.customFields.status : undefined;

  // Focus in on open, back to the eye button on close; lock the page scroll while open.
  useEffect(() => {
    const opener = document.querySelector<HTMLElement>(`[data-peek-id="${lead.id}"]`);
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      const back = document.querySelector<HTMLElement>(`[data-peek-id="${lead.id}"]`) ?? opener;
      (back ?? document.querySelector<HTMLElement>("[data-contacts-heading]"))?.focus();
    };
    // Only on open/close of this contact's panel.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);

  // Esc closes the panel, unless a menu or dialog inside handled it first. Tab stays inside the sheet.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (modalRef.current) return;
      if (e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        p.onClose();
        return;
      }
      if (e.key === "Tab" && sheetRef.current) {
        const items = sheetRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    // On window (not document): it runs after the menus' own document-level Esc handlers, so an open menu
    // closes first and marks the event handled.
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [p]);

  return (
    <div className="on-crm" style={{ background: "transparent" }}>
      <div className="fixed inset-0 z-50 bg-black/30" aria-hidden="true" onClick={p.onClose} />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-panel-title"
        className="fixed inset-y-0 right-0 z-50 flex w-full sm:w-[440px] flex-col bg-[var(--on-surface)] text-[var(--on-text)] shadow-2xl border-l border-[var(--on-border)]"
      >
        <div className="flex items-start gap-3 px-5 pt-5 pb-4 border-b border-[var(--on-border)]">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[var(--on-text-muted)]">Contact details</p>
            <h2 id="contact-panel-title" className="mt-0.5 text-xl font-bold break-words">{name}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <StatusPicker
                size="md"
                value={status}
                options={p.statusOptions}
                onChange={(next) => p.onStatusChange(lead, next)}
                contactName={name}
              />
              <AssigneePicker lead={lead} myUid={p.userId} onChange={(who) => p.onAssigneeChange(lead, who)} />
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={p.onClose}
            aria-label="Close contact details"
            className="shrink-0 p-1.5 rounded-md text-[var(--on-text-muted)] hover:bg-[var(--on-row-hover)] hover:text-[var(--on-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--on-focus)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <section aria-labelledby="panel-inquiry">
            <h3 id="panel-inquiry" className="text-sm font-semibold mb-2">Latest inquiry</h3>
            {inq.program || inq.label || inq.text ? (
              <div className="rounded-lg bg-[var(--on-page-bg)] px-4 py-3">
                <p className="text-sm font-medium">{[inq.program, inq.label].filter(Boolean).join(" · ") || "Inquiry"}</p>
                {inq.at && <p className="text-xs text-[var(--on-text-muted)] mt-0.5">{when(inq.at)}</p>}
                {inq.text ? (
                  <p className="mt-2 text-sm whitespace-pre-wrap break-words">{inq.text}</p>
                ) : (
                  <p className="mt-2 text-sm text-[var(--on-text-muted)]">No message was written.</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-[var(--on-text-muted)]">No form or booking on record.</p>
            )}
          </section>

          <section aria-labelledby="panel-reach">
            <h3 id="panel-reach" className="text-sm font-semibold mb-2">Reach them</h3>
            <dl className="text-sm space-y-1.5 mb-3">
              <div className="flex gap-3"><dt className="w-14 text-[var(--on-text-muted)]">Phone</dt><dd className="break-all">{lead.phone || "—"}</dd></div>
              <div className="flex gap-3"><dt className="w-14 text-[var(--on-text-muted)]">Email</dt><dd className="break-all">{lead.email || "—"}</dd></div>
            </dl>
            <div className="flex flex-wrap gap-2">
              {tel ? (
                <a href={tel} className={ACTION}><Phone className="w-4 h-4" aria-hidden="true" /> Call</a>
              ) : (
                <button type="button" disabled title="No phone number" className={ACTION}><Phone className="w-4 h-4" aria-hidden="true" /> Call</button>
              )}
              <button type="button" className={ACTION} onClick={() => setModal("call")}>
                <PhoneCall className="w-4 h-4" aria-hidden="true" /> Log call
              </button>
              <button type="button" className={ACTION} disabled={!!sendBlocked || !lead.email} title={sendBlocked ?? (!lead.email ? "No email address" : undefined)} onClick={() => setModal("email")}>
                <Mail className="w-4 h-4" aria-hidden="true" /> Email
              </button>
              {canText && (
                <button type="button" className={ACTION} disabled={!!sendBlocked} title={sendBlocked} onClick={() => setModal("text")}>
                  <MessageSquare className="w-4 h-4" aria-hidden="true" /> Text
                </button>
              )}
            </div>
          </section>

          <section aria-labelledby="panel-more">
            <h3 id="panel-more" className="text-sm font-semibold mb-2">More</h3>
            <dl className="text-sm grid grid-cols-[7.5rem_1fr] gap-y-1.5">
              <dt className="text-[var(--on-text-muted)]">Added</dt><dd>{when(lead.createdAt)}</dd>
              <dt className="text-[var(--on-text-muted)]">Last activity</dt><dd>{when(lead.lastContactedAt)}</dd>
              <dt className="text-[var(--on-text-muted)]">Score</dt><dd>{Math.round(lead.score ?? 0)}</dd>
            </dl>
          </section>
        </div>

        <div className="px-5 py-4 border-t border-[var(--on-border)]">
          <button
            type="button"
            onClick={() => p.onOpenRecord(lead.id)}
            className="w-full inline-flex items-center justify-center gap-2 h-10 rounded-lg text-sm font-medium text-white bg-[var(--on-tab-active)] hover:bg-[var(--on-blue-strong)] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--on-focus)]"
          >
            Open full record <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <SendEmailModal isOpen={modal === "email"} onClose={() => setModal(null)} onSuccess={() => setModal(null)} lead={lead} userId={p.userId} userName={p.userName} />
      <LogCallModal isOpen={modal === "call"} onClose={() => setModal(null)} onSuccess={() => setModal(null)} lead={lead} userId={p.userId} userName={p.userName} />
      {modal === "text" && (
        <SendTextDialog leadId={lead.id} canChangeOptOut={hasPermission("leads.update")} onClose={() => setModal(null)} onSent={() => setModal(null)} />
      )}
    </div>
  );
}
