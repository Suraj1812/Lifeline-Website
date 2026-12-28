import { Fragment, Suspense, lazy, useCallback, useEffect, useState } from "react";
import { useParams, useNavigate, Navigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { isNewCrmEnabled } from "@/services/featureFlags";
import { useAuth } from "@/contexts/AuthContext";
import { decryptName } from "@/services/encryption";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import type { Lead } from "@/types/lead";
import ErrorBoundary from "@/components/ErrorBoundary";
import ContactsShell from "@/components/admin/contacts/chrome/ContactsShell";
import RecordActionToolbar from "@/components/admin/contacts/detail/RecordActionToolbar";
import DetailTabRail, { DETAIL_TABS } from "@/components/admin/contacts/detail/DetailTabRail";
import ContactInformationTab from "@/components/admin/contacts/detail/tabs/ContactInformationTab";
import NotesAndTasksTab from "@/components/admin/contacts/detail/tabs/NotesAndTasksTab";
import WhatsAppThread from "@/components/admin/crm/whatsapp/WhatsAppThread";
import { normalizePhoneToE164 } from "@/services/phoneIndex";
import ContactLogTab from "@/components/admin/contacts/detail/tabs/ContactLogTab";
import PurchasesTab from "@/components/admin/contacts/detail/tabs/PurchasesTab";
import AutomationsTab from "@/components/admin/contacts/detail/tabs/AutomationsTab";
import SystemInformationTab from "@/components/admin/contacts/detail/tabs/SystemInformationTab";
import { useRecordSwitch } from "@/components/admin/contacts/record/useContactRecord";

// Lazy — this tab pulls in the linked-records tables and is opened on demand, so it stays
// off the eager admin bundle.
const ContactRecordPage = lazy(() => import("@/components/admin/contacts/record/ContactRecordPage"));

const LinkedRecordsTab = lazy(
  () => import("@/components/admin/contacts/detail/tabs/LinkedRecordsTab")
);

/**
 * Ontraport-style single-contact detail page: record action toolbar + left tab
 * rail + active tab content, all inside the Contacts shell (full-bleed chrome).
 * Since the One Record release this is the fallback: it shows only when the off switch
 * lifeline_ops/contact_record.overviewDisabled is set, and is otherwise unchanged.
 */
function LegacyContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const userId = user?.uid ?? "";
  const userName = decryptName(userProfile?.name) || user?.email || "Admin";

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("contact-information");

  const loadLead = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await firestoreLeadsApi.get(id);
      setLead(data);
    } catch (e) {
      console.error("Failed to load contact:", e);
      setLead(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadLead();
  }, [loadLead]);

  // Apply the freshly-updated lead in place after an inline field save (update()
  // already returns the new doc) — avoids re-triggering the full-page loading
  // spinner, which unmounts the detail card and resets scroll to the top.
  const applyLead = useCallback((updated?: Lead) => {
    if (updated) setLead(updated);
    else void loadLead(); // defensive fallback; not hit on the field-edit path
  }, [loadLead]);

  if (!isNewCrmEnabled()) {
    return <Navigate to={`/admin/crm/leads/${id}`} replace />;
  }

  const backToList = () => navigate("/admin/crm/contacts");

  return (
    <ContactsShell>
      <div className="px-6 py-4">
        {/* Back link */}
        <button
          type="button"
          onClick={backToList}
          className="flex items-center gap-1.5 text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)] mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Contacts
        </button>

        {loading ? (
          <div className="py-16 text-center text-[var(--on-text-muted)]">Loading contact...</div>
        ) : !lead ? (
          <div className="py-16 text-center text-[var(--on-text-muted)]">Contact not found.</div>
        ) : (
          <div className="rounded-lg border border-[var(--on-border)] overflow-hidden bg-[var(--on-page-bg)]">
            {/* Record action toolbar */}
            <RecordActionToolbar
              lead={lead}
              userId={userId}
              userName={userName}
              onChanged={loadLead}
              onDeleted={backToList}
            />

            {/* Title */}
            <div className="px-5 py-3 bg-[var(--on-surface)] border-b border-[var(--on-border)]">
              <h1 className="text-xl font-semibold text-[var(--on-blue)]">
                {`${lead.firstName ?? ""} ${lead.lastName ?? ""}`.trim() || "(no name)"}
                {lead.email ? (
                  <span className="font-normal text-[var(--on-text-muted)]"> ({lead.email})</span>
                ) : null}
              </h1>
            </div>

            {/* Body: rail + tab content */}
            <div className="flex">
              <div className="shrink-0 border-r border-[var(--on-border)] bg-[var(--on-surface)]">
                <DetailTabRail active={activeTab} onSelect={setActiveTab} />
              </div>
              <div className="flex-1 min-w-0 p-5">
                {activeTab === "contact-information" && (
                  <ContactInformationTab lead={lead} onChanged={applyLead} />
                )}
                {activeTab === "linked-records" && (
                  /*
                    This tab has its own boundary because it is the one that renders raw
                    Firestore documents written by the mobile app, whose fields are not the
                    shapes their names suggest. On 2026-09-09 an `assessmentDomain` array
                    reached JSX, threw React #31, and — with no boundary here — unmounted the
                    tree all the way to Root.tsx's app-wide boundary, blanking the ENTIRE admin.

                    Three things this depends on, each easy to get wrong:
                      - the fallback must be a real node; ErrorBoundary tests truthiness, so
                        `null` falls through to its full-screen panel and we are back where we started
                      - the keyed Fragment — a boundary never resets itself (only its own retry
                        clears `hasError`), so without a changing key it would stay broken for every
                        contact opened afterwards until a full page reload. The key sits on a
                        Fragment rather than on ErrorBoundary itself only because @types/react
                        under React 19 rejects `key` on that class component's props
                      - it wraps the Suspense, not the other way round, so a failed lazy-chunk
                        load is caught too (componentDidCatch auto-reloads once per 60s on those)
                  */
                  <Fragment key={lead.id}>
                  <ErrorBoundary
                    fallback={
                      <div className="rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                        <div className="font-medium">Couldn&apos;t show this contact&apos;s linked records.</div>
                        <p className="text-[12px] mt-1">
                          The rest of this contact still works — switch tabs to carry on. Reload the
                          page to try this tab again.
                        </p>
                      </div>
                    }
                  >
                    <Suspense
                      fallback={
                        <div className="py-16 text-center text-[var(--on-text-muted)]">
                          Loading…
                        </div>
                      }
                    >
                      <LinkedRecordsTab lead={lead} />
                    </Suspense>
                  </ErrorBoundary>
                  </Fragment>
                )}
                {activeTab === "notes-tasks" && (
                  <NotesAndTasksTab lead={lead} userId={userId} userName={userName} />
                )}
                {activeTab === "whatsapp" && (
                  lead.phone ? (
                    <WhatsAppThread
                      conversationId={normalizePhoneToE164(lead.phone)}
                      leadId={id}
                      phone={lead.phone}
                    />
                  ) : (
                    <div className="py-16 text-center text-[var(--on-text-muted)]">
                      No phone number on this contact
                    </div>
                  )
                )}
                {activeTab === "purchases" && <PurchasesTab lead={lead} />}
                {activeTab === "automations" && <AutomationsTab lead={lead} />}
                {activeTab === "contact-log" && <ContactLogTab lead={lead} />}
                {activeTab === "system" && <SystemInformationTab lead={lead} />}
                {!DETAIL_TABS.find((t) => t.id === activeTab)?.enabled && (
                  <div className="py-16 text-center text-[var(--on-text-muted)]">
                    This section is coming soon.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ContactsShell>
  );
}

/** Skeleton shown until the off switch is known, so the old layout never flashes before the new one. */
function RecordSkeleton() {
  return (
    <ContactsShell>
      <div className="px-2 sm:px-6 py-4 space-y-3" aria-label="Loading contact">
        <div className="h-24 rounded-lg bg-[var(--on-row-hover)] animate-pulse motion-reduce:animate-none" />
        <div className="h-64 rounded-lg bg-[var(--on-row-hover)] animate-pulse motion-reduce:animate-none" />
      </div>
    </ContactsShell>
  );
}

/**
 * The contact page. The new record page (Overview, tabs in one row) shows for everyone with CRM access (Aditya,
 * 4 Nov 2026); setting lifeline_ops/contact_record.overviewDisabled = true brings back today's page within a minute.
 */
export default function ContactDetailPage() {
  const recordSwitch = useRecordSwitch();
  if (!isNewCrmEnabled()) return <LegacyContactDetailPage />;
  if (!recordSwitch.loaded) return <RecordSkeleton />;
  if (recordSwitch.overviewDisabled) return <LegacyContactDetailPage />;
  return (
    <Fragment>
      <ErrorBoundary
        fallback={
          <div className="m-6 rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            Couldn&apos;t show the new contact page. Reload to try again.
          </div>
        }
      >
        <Suspense fallback={<RecordSkeleton />}>
          <ContactRecordPage />
        </Suspense>
      </ErrorBoundary>
    </Fragment>
  );
}
