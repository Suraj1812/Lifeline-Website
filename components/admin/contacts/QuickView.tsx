import { useState } from "react";
import { X, Mail, MessageSquare, Phone } from "lucide-react";
import type { Lead } from "@/types/lead";
import { getStageConfig } from "@/types/lead";
import SendEmailModal from "@/components/admin/crm/SendEmailModal";
import BulkSMSModal from "@/components/admin/crm/BulkSMSModal";
import LogCallModal from "@/components/admin/crm/LogCallModal";

interface Props {
  lead: Lead | null;
  isOpen: boolean;
  onClose: () => void;
  onViewDetails: (id: string) => void;
  userId: string;
  userName: string;
}

function getInitials(lead: Lead): string {
  const f = (lead.firstName || "").trim();
  const l = (lead.lastName || "").trim();
  const initials = `${f.charAt(0)}${l.charAt(0)}`.toUpperCase();
  return initials || (lead.email || "?").charAt(0).toUpperCase();
}

function formatDate(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  return isNaN(d.getTime()) ? "—" : d.toLocaleString();
}

interface FieldRowProps {
  label: string;
  value: React.ReactNode;
}

function FieldRow({ label, value }: FieldRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-2.5 border-b border-[var(--on-border)] last:border-b-0">
      <span className="text-xs font-medium uppercase tracking-wide text-[var(--on-text-muted)]">
        {label}
      </span>
      <span className="text-sm text-[var(--on-text)] text-right break-words max-w-[60%]">
        {value}
      </span>
    </div>
  );
}

export default function QuickView({
  lead,
  isOpen,
  onClose,
  onViewDetails,
  userId,
  userName,
}: Props) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);

  if (!isOpen || !lead) return null;

  const fullName = `${lead.firstName || ""} ${lead.lastName || ""}`.trim() || "Unnamed Contact";
  const stageConfig = getStageConfig(lead.stage, lead.pipeline);

  const actionBtn =
    "flex items-center justify-center w-9 h-9 rounded-md bg-[var(--on-blue-soft)] text-[var(--on-blue)] hover:bg-[var(--on-blue)] hover:text-white transition-colors";

  return (
    <div className="on-crm">
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-lg shadow-2xl bg-[var(--on-surface)] border border-[var(--on-border)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start gap-3 p-4 border-b border-[var(--on-border)] bg-[var(--on-page-bg)]">
            <div className="flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-[var(--on-blue)] text-white text-base font-semibold">
              {getInitials(lead)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-[var(--on-text)] truncate">{fullName}</h2>
                <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-[var(--on-blue-soft)] text-[var(--on-blue)]">
                  {stageConfig.label}
                </span>
              </div>
              <p className="text-sm text-[var(--on-text-muted)] truncate">{lead.email || "—"}</p>
            </div>
            <button
              onClick={onClose}
              aria-label="Close"
              className="shrink-0 p-1.5 rounded-md text-[var(--on-text-muted)] hover:bg-[var(--on-row-hover)] hover:text-[var(--on-text)] transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Action row + View Details */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[var(--on-border)]">
            <div className="flex items-center gap-2">
              <button className={actionBtn} title="Send Email" onClick={() => setEmailOpen(true)}>
                <Mail size={16} />
              </button>
              <button className={actionBtn} title="Send SMS" onClick={() => setSmsOpen(true)}>
                <MessageSquare size={16} />
              </button>
              <button className={actionBtn} title="Log Call" onClick={() => setCallOpen(true)}>
                <Phone size={16} />
              </button>
            </div>
            <button
              onClick={() => onViewDetails(lead.id)}
              className="text-xs font-semibold uppercase tracking-wide text-[var(--on-blue)] hover:underline"
            >
              View Details
            </button>
          </div>

          {/* Contact Fields */}
          <div className="px-4 pt-3 pb-1">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--on-text-muted)] mb-1">
              Contact Fields
            </h3>
          </div>
          <div className="mx-4 mb-4 rounded-md border border-[var(--on-border)] bg-[var(--on-page-bg)] overflow-hidden">
            <FieldRow label="First Name" value={lead.firstName || "—"} />
            <FieldRow label="Last Name" value={lead.lastName || "—"} />
            <FieldRow label="Email" value={lead.email || "—"} />
            <FieldRow label="Phone" value={lead.phone || "—"} />
            <FieldRow label="Date Added" value={formatDate(lead.createdAt)} />
            <FieldRow label="Score" value={`${Math.round(lead.score ?? 0)}`} />
            <FieldRow label="Last Activity" value={formatDate(lead.lastContactedAt)} />
            <FieldRow label="Owner" value={lead.assignedToName || "—"} />
          </div>
        </div>
      </div>

      {/* Sub-modals */}
      <SendEmailModal
        isOpen={emailOpen}
        onClose={() => setEmailOpen(false)}
        onSuccess={() => setEmailOpen(false)}
        lead={lead}
        userId={userId}
        userName={userName}
      />
      <BulkSMSModal
        isOpen={smsOpen}
        onClose={() => setSmsOpen(false)}
        onSuccess={() => setSmsOpen(false)}
        leads={[lead]}
        userId={userId}
        userName={userName}
      />
      <LogCallModal
        isOpen={callOpen}
        onClose={() => setCallOpen(false)}
        onSuccess={() => setCallOpen(false)}
        lead={lead}
        userId={userId}
        userName={userName}
      />
    </div>
  );
}
