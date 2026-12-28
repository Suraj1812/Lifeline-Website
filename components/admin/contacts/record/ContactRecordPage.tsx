/**
 * The new contact page (One Customer, One Record A3): header, tab row, Overview and today's tabs.
 * The contact record draws at once; the Overview fills in from the contactRecord function. Actions refresh in place,
 * never blanking the page. The tab lives in ?tab= (replace), so reload and links keep it.
 */
import { Fragment, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { decryptName } from "@/services/encryption";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { invalidateContactsCache, upsertContactInCache } from "@/contexts/ContactsDataContext";
import { useToast } from "@/contexts/ToastContext";
import { useStatusOptions } from "@/hooks/useStatusOptions";
import { setLeadAssignee, setLeadStatus, type Assignee } from "@/services/contacts/leadWork";
import StatusPicker from "@/components/admin/contacts/columns/StatusPicker";
import AssigneePicker from "@/components/admin/contacts/AssigneePicker";
import { normalizePhoneToE164 } from "@/services/phoneIndex";
import type { Lead } from "@/types/lead";
import ContactsShell from "@/components/admin/contacts/chrome/ContactsShell";
import ContactInformationTab from "@/components/admin/contacts/detail/tabs/ContactInformationTab";
import NotesAndTasksTab from "@/components/admin/contacts/detail/tabs/NotesAndTasksTab";
import WhatsAppThread from "@/components/admin/crm/whatsapp/WhatsAppThread";
import ContactLogTab from "@/components/admin/contacts/detail/tabs/ContactLogTab";
import PurchasesTab from "@/components/admin/contacts/detail/tabs/PurchasesTab";
import AutomationsTab from "@/components/admin/contacts/detail/tabs/AutomationsTab";
import SystemInformationTab from "@/components/admin/contacts/detail/tabs/SystemInformationTab";
import SendEmailModal from "@/components/admin/crm/SendEmailModal";
import AddNoteModal from "@/components/admin/crm/AddNoteModal";
import LogCallModal from "@/components/admin/crm/LogCallModal";
import SendInvoiceBuilder from "@/components/admin/contacts/detail/purchases/SendInvoiceBuilder";
import RecordHeader from "./RecordHeader";
import RecordTabs, { type RecordTab } from "./RecordTabs";
import OverviewTab from "./OverviewTab";
import AddTaskModal from "./AddTaskModal";
import CheckupsPanel from "./CheckupsPanel";
import ReportsPanel from "./ReportsPanel";
import SendTextDialog from "./SendTextDialog";
import RequestInfoDialog from "./RequestInfoDialog";
import ScheduleDialog from "./ScheduleDialog";
import Safe from "./Safe";
import { useContactOverview } from "./useContactRecord";

const LinkedRecordsTab = lazy(() => import("@/components/admin/contacts/detail/tabs/LinkedRecordsTab"));

// The first 4 show in the tab row; the rest sit under "More" (Dec 2026 simplification — nothing removed).
const TABS: RecordTab[] = [
  { id: "overview", label: "Overview" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "purchases", label: "Purchases" },
  { id: "details", label: "Details" },
  { id: "everything", label: "Everything" },
  { id: "notes", label: "Notes" },
  { id: "reports", label: "Reports" },
  { id: "automations", label: "Automations" },
  { id: "log", label: "Log" },
  { id: "system", label: "System" },
];
const VISIBLE_TABS = 4;

type Modal = "email" | "note" | "task" | "call" | "invoice" | "sms" | "request" | "schedule" | null;

interface BackState {
  from?: string;
  label?: string;
}

export default function ContactRecordPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { user, userProfile, hasPermission } = useAuth();
  const userId = user?.uid ?? "";
  const userName = decryptName(userProfile?.name) || user?.email || "Admin";

  const [lead, setLead] = useState<Lead | null>(null);
  const [leadState, setLeadState] = useState<"loading" | "ready" | "missing">("loading");
  const [editing, setEditing] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const { overview, error, loading, reload } = useContactOverview(id, true);

  const tabParam = params.get("tab") ?? "overview";
  const tab = TABS.some((t) => t.id === tabParam) ? tabParam : "overview";
  const selectTab = useCallback(
    (next: string) => {
      const p = new URLSearchParams(params);
      if (next === "overview") p.delete("tab");
      else p.set("tab", next);
      setParams(p, { replace: true, state: location.state });
    },
    [params, setParams, location.state],
  );

  // A late answer for the previous contact must never land on this one (quick switches from a banner or the bell).
  const currentId = useRef(id);
  currentId.current = id;
  const loadLead = useCallback(async () => {
    if (!id) return;
    try {
      const data = await firestoreLeadsApi.get(id);
      if (currentId.current !== id) return;
      setLead(data);
      setLeadState(data ? "ready" : "missing");
    } catch {
      if (currentId.current === id) setLeadState("missing");
    }
  }, [id]);

  // A new contact: start clean, scroll to the top and put focus on the name.
  useEffect(() => {
    setLead(null);
    setLeadState("loading");
    setEditing(false);
    void loadLead();
    window.scrollTo({ top: 0 });
  }, [loadLead]);
  useEffect(() => {
    if (leadState === "ready") document.querySelector<HTMLElement>("[data-record-title]")?.focus({ preventScroll: true });
  }, [leadState, id]);

  /** Refresh both halves in place after any action. */
  const refresh = useCallback(() => {
    void loadLead();
    void reload();
  }, [loadLead, reload]);

  const back = (location.state ?? {}) as BackState;
  const onBack = () => (back.from ? navigate(-1) : navigate("/admin/crm/contacts"));

  const deleteContact = async () => {
    if (!lead) return;
    if (!window.confirm(`Delete ${lead.firstName ?? ""} ${lead.lastName ?? ""}? This cannot be undone.`)) return;
    await firestoreLeadsApi.bulkDelete([lead.id]);
    invalidateContactsCache();
    navigate("/admin/crm/contacts");
  };

  const sendBlocked = overview?.isDeceased ? "Marked deceased — sending is turned off." : undefined;

  // Status and Assigned from the header: save, show the saved contact, keep the list's cache in step.
  const statusOptions = useStatusOptions();
  const { error: toastError } = useToast();
  const saveStatus = async (next: string) => {
    if (!lead) return;
    try {
      const saved = await setLeadStatus(lead, next, { uid: userId, name: userName });
      setLead(saved);
      upsertContactInCache(saved);
      void reload();
    } catch (e: unknown) {
      toastError("Couldn't save the status", e instanceof Error ? e.message : "Please try again.");
      throw e;
    }
  };
  const saveAssignee = async (who: Assignee | null) => {
    if (!lead) return;
    try {
      const saved = await setLeadAssignee(lead, who, { uid: userId, name: userName });
      setLead(saved);
      upsertContactInCache(saved);
    } catch (e: unknown) {
      toastError("Couldn't save who it is assigned to", e instanceof Error ? e.message : "Please try again.");
      throw e;
    }
  };

  const panel = useMemo(() => {
    if (!lead) return null;
    switch (tab) {
      case "details": return <ContactInformationTab lead={lead} onChanged={(u) => (u ? setLead(u) : void loadLead())} />;
      case "everything":
        return (
          <Safe name="the linked records" resetKey={lead.id}>
            <Suspense fallback={<div className="py-16 text-center text-[var(--on-text-muted)]">Loading…</div>}>
              <LinkedRecordsTab lead={lead} />
            </Suspense>
          </Safe>
        );
      case "notes": return <NotesAndTasksTab lead={lead} userId={userId} userName={userName} />;
      case "whatsapp":
        return lead.phone ? (
          <WhatsAppThread conversationId={normalizePhoneToE164(lead.phone)} leadId={lead.id} phone={lead.phone} className="max-w-3xl" />
        ) : (
          <div className="py-16 text-center text-[var(--on-text-muted)]">No phone number on this contact</div>
        );
      case "purchases": return <PurchasesTab lead={lead} />;
      case "reports": return <ReportsPanel leadId={lead.id} />;
      case "automations": return <AutomationsTab lead={lead} />;
      case "log": return <ContactLogTab lead={lead} />;
      case "system": return <SystemInformationTab lead={lead} />;
      default:
        return (
          <OverviewTab
            lead={lead}
            overview={overview}
            loading={loading}
            error={error}
            reload={reload}
            onLeadChanged={(u) => {
              setLead(u);
              void reload();
            }}
            editing={editing}
            setEditing={setEditing}
            onOpenMessages={() => selectTab("whatsapp")}
            tileExtra={{ kyh: <CheckupsPanel leadId={lead.id} canEdit={hasPermission("leads.update")} /> }}
            {...(hasPermission("email_templates.manage") ? { onRequestInfo: () => setModal("request") } : {})}
            {...(sendBlocked ? { requestDisabledReason: sendBlocked } : {})}
          />
        );
    }
  }, [lead, tab, overview, loading, error, reload, editing, userId, userName, loadLead, selectTab, hasPermission, sendBlocked]);

  if (leadState === "missing") {
    return (
      <ContactsShell>
        <div className="py-16 text-center text-[var(--on-text-muted)]">Contact not found.</div>
      </ContactsShell>
    );
  }

  return (
    <ContactsShell>
      <div className="px-2 sm:px-6 py-4">
        {!lead ? (
          <div className="space-y-3" aria-label="Loading contact">
            <div className="h-24 rounded-lg bg-[var(--on-row-hover)] animate-pulse motion-reduce:animate-none" />
            <div className="h-64 rounded-lg bg-[var(--on-row-hover)] animate-pulse motion-reduce:animate-none" />
          </div>
        ) : (
          <Fragment>
            <div className="rounded-lg border border-[var(--on-border)] overflow-hidden bg-[var(--on-page-bg)]">
              <RecordHeader
                lead={lead}
                overview={overview}
                backLabel={back.label ?? "Back to Contacts"}
                onBack={onBack}
                actions={{
                  onEdit: () => {
                    selectTab("overview");
                    setEditing(true);
                  },
                  onEmail: () => setModal("email"),
                  ...(sendBlocked ? { emailDisabledReason: sendBlocked } : {}),
                  ...(hasPermission("email_templates.manage") ? { onSms: () => setModal("sms") } : {}),
                  ...(sendBlocked ? { smsDisabledReason: sendBlocked } : {}),
                  onAddNote: () => setModal("note"),
                  onAddTask: () => setModal("task"),
                  ...(hasPermission("email_templates.manage") ? { onSchedule: () => setModal("schedule") } : {}),
                  ...(sendBlocked ? { scheduleDisabledReason: sendBlocked } : {}),
                  ...(hasPermission("payments.charge") ? { onInvoice: () => setModal("invoice") } : {}),
                  onLogCall: () => setModal("call"),
                  onDelete: () => void deleteContact(),
                }}
                pickers={
                  <>
                    <StatusPicker
                      size="md"
                      value={typeof lead.customFields?.status === "string" ? lead.customFields.status : undefined}
                      options={statusOptions}
                      onChange={saveStatus}
                      contactName={`${lead.firstName ?? ""} ${lead.lastName ?? ""}`.trim() || "this contact"}
                    />
                    <AssigneePicker lead={lead} myUid={userId} onChange={saveAssignee} />
                  </>
                }
              />
              <RecordTabs tabs={TABS} active={tab} onSelect={selectTab} maxVisible={VISIBLE_TABS} />
              <div role="tabpanel" id={`panel-${tab}`} aria-label={TABS.find((t) => t.id === tab)?.label} className="p-3 sm:p-5">
                {panel}
              </div>
            </div>
            <SendEmailModal isOpen={modal === "email"} onClose={() => setModal(null)} onSuccess={refresh} lead={lead} userId={userId} userName={userName} />
            <AddNoteModal isOpen={modal === "note"} onClose={() => setModal(null)} onSuccess={refresh} leadId={lead.id} userId={userId} userName={userName} />
            <LogCallModal isOpen={modal === "call"} onClose={() => setModal(null)} onSuccess={refresh} lead={lead} userId={userId} userName={userName} />
            {modal === "sms" && <SendTextDialog leadId={lead.id} canChangeOptOut={hasPermission("leads.update")} onClose={() => setModal(null)} onSent={refresh} />}
            {modal === "request" && overview && <RequestInfoDialog leadId={lead.id} missing={overview.missing} onClose={() => setModal(null)} onSent={refresh} />}
            {modal === "schedule" && <ScheduleDialog leadId={lead.id} onClose={() => setModal(null)} onSent={refresh} />}
            {modal === "task" && <AddTaskModal leadId={lead.id} myUid={userId} onClose={() => setModal(null)} onSaved={refresh} />}
            {modal === "invoice" && (
              <SendInvoiceBuilder
                lead={lead}
                onClose={() => setModal(null)}
                onSubmitted={() => {
                  setModal(null);
                  refresh();
                }}
              />
            )}
          </Fragment>
        )}
      </div>
    </ContactsShell>
  );
}
