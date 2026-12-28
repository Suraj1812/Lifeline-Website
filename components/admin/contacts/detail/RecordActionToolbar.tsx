/**
 * RecordActionToolbar
 * Ontraport-style horizontal action toolbar for the contact Detail view.
 * Only the actions we actually support: Email, SMS, Log phone call, Delete.
 */
import { useState, type ReactNode } from "react";
import { Mail, MessageSquare, Phone, Trash2, DollarSign } from "lucide-react";
import type { Lead } from "@/types/lead";
import SendEmailModal from "@/components/admin/crm/SendEmailModal";
import BulkSMSModal from "@/components/admin/crm/BulkSMSModal";
import LogCallModal from "@/components/admin/crm/LogCallModal";
import SendInvoiceBuilder from "@/components/admin/contacts/detail/purchases/SendInvoiceBuilder";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { invalidateContactsCache } from "@/contexts/ContactsDataContext";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  lead: Lead;
  userId: string;
  userName: string;
  onChanged: () => void;
  onDeleted: () => void;
}

interface ActionButtonProps {
  icon: ReactNode;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
}

function ActionButton({ icon, label, onClick, disabled }: ActionButtonProps) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      title={disabled ? "Coming soon" : label}
      className={`flex flex-col items-center justify-center gap-1 px-3 py-2 rounded-md text-[var(--on-text)] transition-colors ${
        disabled
          ? "opacity-60 cursor-default"
          : "hover:bg-[var(--on-row-hover)] cursor-pointer"
      }`}
    >
      <span className="text-[var(--on-text-muted)]">{icon}</span>
      <span className="text-[11px] font-medium whitespace-nowrap">{label}</span>
    </button>
  );
}

export default function RecordActionToolbar({
  lead,
  userId,
  userName,
  onChanged,
  onDeleted,
}: Props) {
  const { hasPermission } = useAuth();
  const canCharge = hasPermission("payments.charge");
  const [isEmailOpen, setIsEmailOpen] = useState(false);
  const [isSmsOpen, setIsSmsOpen] = useState(false);
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  const handleDelete = async () => {
    if (
      window.confirm(
        `Delete ${lead.firstName} ${lead.lastName}? This cannot be undone.`
      )
    ) {
      await firestoreLeadsApi.bulkDelete([lead.id]);
      // The list is a sibling route reading a module-level cache; without this the
      // deleted contact keeps showing until the TTL expires.
      invalidateContactsCache();
      onDeleted();
    }
  };

  return (
    <>
      <div className="flex items-center gap-1 px-3 py-1 bg-[var(--on-surface)] border-b border-[var(--on-border)]">
        <ActionButton
          icon={<Mail size={18} />}
          label="Email"
          onClick={() => setIsEmailOpen(true)}
        />
        <ActionButton
          icon={<MessageSquare size={18} />}
          label="SMS"
          onClick={() => setIsSmsOpen(true)}
        />
        <ActionButton
          icon={<Phone size={18} />}
          label="Log phone call"
          onClick={() => setIsCallOpen(true)}
        />
        <ActionButton
          icon={<DollarSign size={18} />}
          label="Invoice"
          onClick={canCharge ? () => setIsInvoiceOpen(true) : undefined}
          disabled={!canCharge}
        />
        <ActionButton
          icon={<Trash2 size={18} />}
          label="Delete"
          onClick={handleDelete}
        />
      </div>

      <SendEmailModal
        isOpen={isEmailOpen}
        onClose={() => setIsEmailOpen(false)}
        onSuccess={onChanged}
        lead={lead}
        userId={userId}
        userName={userName}
      />
      <BulkSMSModal
        isOpen={isSmsOpen}
        onClose={() => setIsSmsOpen(false)}
        onSuccess={onChanged}
        leads={[lead]}
        userId={userId}
        userName={userName}
      />
      <LogCallModal
        isOpen={isCallOpen}
        onClose={() => setIsCallOpen(false)}
        onSuccess={onChanged}
        lead={lead}
        userId={userId}
        userName={userName}
      />
      {isInvoiceOpen && (
        <SendInvoiceBuilder
          lead={lead}
          onClose={() => setIsInvoiceOpen(false)}
          onSubmitted={() => {
            setIsInvoiceOpen(false);
            onChanged();
          }}
        />
      )}
    </>
  );
}
