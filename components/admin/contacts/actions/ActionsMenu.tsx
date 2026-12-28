import { useEffect, useRef, useState } from "react";
import {
  Zap,
  ChevronDown,
  Mail,
  MessageSquare,
  MessageCircle,
  Tag,
  GitBranch,
  Trash2,
  Download,
  PencilLine,
} from "lucide-react";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { LEAD_STAGES, type Lead, type LeadStage } from "@/types/lead";
import { toCSV, downloadCSV, isoDateTime } from "@/services/csvExport";
import { findField, type FieldDescriptor } from "@/services/groups/fieldRegistry";
import { resolveField } from "@/services/groups/evaluate";
import type { ColumnDef } from "@/types/columnLayout";
import { exportSpecial, headerLabel } from "@/services/contacts/columnValues";
import type { ProgramNames } from "@/services/contacts/inquiry";
import BulkEmailModal from "@/components/admin/crm/BulkEmailModal";
import BulkSMSModal from "@/components/admin/crm/BulkSMSModal";
import BulkWhatsAppModal from "@/components/admin/crm/BulkWhatsAppModal";
import BulkTagModal from "@/components/admin/crm/BulkTagModal";
import BulkEditFieldModal from "@/components/admin/contacts/actions/BulkEditFieldModal";

interface Props {
  selectedLeads: Lead[];
  count: number;
  userId: string;
  userName: string;
  columns: ColumnDef[];
  fields: FieldDescriptor[];
  onRefresh: () => void;
  onClearSelection: () => void;
  /** Program id/slug → name, for the Inquiry column in exports. */
  programNames: ProgramNames;
}

type ModalKind = "email" | "sms" | "whatsapp" | "tag" | "field" | null;

function exportValue(lead: Lead, fieldKey: string, fields: FieldDescriptor[], names: ProgramNames): string {
  const special = exportSpecial(lead, fieldKey, names);
  if (special !== null) return special;
  const field = findField(fields, fieldKey);
  const value = resolveField(lead, fieldKey);
  if (!field) return value == null ? "" : String(value);
  if (field.type === "date") return value ? isoDateTime(value as string) : "";
  if (field.type === "boolean") return value === true ? "Yes" : "No";
  if (field.type === "tags" || field.type === "multiselect") {
    return Array.isArray(value) ? (value as string[]).join("|") : "";
  }
  if (field.type === "select" && field.options) {
    return field.options.find((o) => o.value === String(value))?.label ?? (value == null ? "" : String(value));
  }
  return value == null ? "" : String(value);
}

export default function ActionsMenu({
  selectedLeads,
  count,
  userId,
  userName,
  columns,
  fields,
  onRefresh,
  onClearSelection,
  programNames,
}: Props) {
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState<ModalKind>(null);
  const [stageOpen, setStageOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [processing, setProcessing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setStageOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const ids = () => selectedLeads.map((l) => l.id);
  const closeMenu = () => {
    setOpen(false);
    setStageOpen(false);
    setConfirmDelete(false);
  };

  const handleStage = async (stage: LeadStage) => {
    if (count > 50 && !window.confirm(`Change the stage of ${count} contacts?`)) return;
    try {
      setProcessing(true);
      await firestoreLeadsApi.bulkUpdateStage(ids(), stage);
      onRefresh();
      onClearSelection();
    } catch (e) {
      console.error("Bulk stage change failed:", e);
    } finally {
      setProcessing(false);
      closeMenu();
    }
  };

  const handleDelete = async () => {
    try {
      setProcessing(true);
      await firestoreLeadsApi.bulkDelete(ids());
      onRefresh();
      onClearSelection();
    } catch (e) {
      console.error("Bulk delete failed:", e);
    } finally {
      setProcessing(false);
      closeMenu();
    }
  };

  const handleExport = () => {
    // Email and phone always go into the export, even when they are not shown as columns (the default list
    // no longer shows them), so an export is as useful as before.
    const keys = columns.map((c) => c.fieldKey);
    for (const k of ["email", "phone"]) if (!keys.includes(k)) keys.push(k);
    const headers = keys.map((k) => headerLabel(k, fields));
    const rows = selectedLeads.map((l) => keys.map((k) => exportValue(l, k, fields, programNames)));
    downloadCSV(`contacts-export-${new Date().toISOString().slice(0, 10)}.csv`, toCSV(headers, rows));
    closeMenu();
  };

  const itemCls =
    "flex items-center gap-2 w-full px-3 py-2 text-sm text-left hover:bg-[var(--on-row-hover)] disabled:opacity-40";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={count === 0 || processing}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded text-[var(--on-text-muted)] hover:bg-[var(--on-row-hover)] disabled:opacity-40"
        title={count === 0 ? "Select contacts first" : "Actions"}
      >
        <Zap className="w-4 h-4" /> Actions
        <ChevronDown className="w-3 h-3" />
      </button>

      {open && count > 0 && (
        <div className="absolute z-40 mt-1 w-56 rounded-md shadow-lg bg-[var(--on-surface)] border border-[var(--on-border)] text-[var(--on-text)]">
          <button type="button" className={itemCls} onClick={() => { setModal("email"); setOpen(false); }}>
            <Mail className="w-4 h-4" /> Send Email
          </button>
          <button type="button" className={itemCls} onClick={() => { setModal("sms"); setOpen(false); }}>
            <MessageSquare className="w-4 h-4" /> Send SMS
          </button>
          <button type="button" className={itemCls} onClick={() => { setModal("whatsapp"); setOpen(false); }}>
            <MessageCircle className="w-4 h-4" /> Send WhatsApp
          </button>
          <button type="button" className={itemCls} onClick={() => { setModal("tag"); setOpen(false); }}>
            <Tag className="w-4 h-4" /> Add / Remove Tags
          </button>
          <button type="button" className={itemCls} onClick={() => { setModal("field"); setOpen(false); }}>
            <PencilLine className="w-4 h-4" /> Edit a Field
          </button>

          {/* Change stage */}
          <button type="button" className={itemCls + " justify-between"} onClick={() => setStageOpen((s) => !s)}>
            <span className="flex items-center gap-2"><GitBranch className="w-4 h-4" /> Change Stage</span>
            <ChevronDown className="w-3 h-3" />
          </button>
          {stageOpen && (
            <div className="border-y border-[var(--on-border)] bg-[var(--on-page-bg)]">
              {LEAD_STAGES.map((s) => (
                <button key={s.id} type="button" disabled={processing} className={itemCls + " pl-8"} onClick={() => handleStage(s.id)}>
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <button type="button" className={itemCls} onClick={handleExport}>
            <Download className="w-4 h-4" /> Export CSV
          </button>

          {/* Delete */}
          {!confirmDelete ? (
            <button type="button" className={itemCls + " text-red-500"} onClick={() => setConfirmDelete(true)}>
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          ) : (
            <div className="px-3 py-2 border-t border-[var(--on-border)]">
              <p className="text-xs mb-2">Delete {count} contact{count > 1 ? "s" : ""}? This cannot be undone.</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmDelete(false)} className="flex-1 px-2 py-1 text-xs rounded border border-[var(--on-border)]">
                  Cancel
                </button>
                <button type="button" disabled={processing} onClick={handleDelete} className="flex-1 px-2 py-1 text-xs rounded bg-red-600 text-white disabled:opacity-50">
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reused bulk modals */}
      <BulkEmailModal isOpen={modal === "email"} onClose={() => setModal(null)} onSuccess={onRefresh} leads={selectedLeads} userId={userId} userName={userName} />
      <BulkSMSModal isOpen={modal === "sms"} onClose={() => setModal(null)} onSuccess={onRefresh} leads={selectedLeads} userId={userId} userName={userName} />
      <BulkWhatsAppModal isOpen={modal === "whatsapp"} onClose={() => setModal(null)} onSuccess={onRefresh} leads={selectedLeads} userId={userId} userName={userName} />
      <BulkTagModal isOpen={modal === "tag"} onClose={() => setModal(null)} onSuccess={onRefresh} leads={selectedLeads} userId={userId} userName={userName} />
      <BulkEditFieldModal isOpen={modal === "field"} onClose={() => setModal(null)} onSuccess={() => { onRefresh(); onClearSelection(); }} leads={selectedLeads} />
    </div>
  );
}
