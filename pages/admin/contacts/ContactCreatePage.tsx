import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { isNewCrmEnabled } from "@/services/featureFlags";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { invalidateContactsCache } from "@/contexts/ContactsDataContext";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { normalizePhoneToE164, isValidE164 } from "@/services/phoneUtils";
import { useContactLayout } from "@/services/contacts/useContactLayout";
import ContactsShell from "@/components/admin/contacts/chrome/ContactsShell";
import CollapsibleSection from "@/components/admin/contacts/detail/CollapsibleSection";
import FieldRenderer from "@/components/admin/contacts/detail/FieldRenderer";
import type { ResolvedField } from "@/types/contactLayout";
import type { CreateLeadData, Lead } from "@/types/lead";

/**
 * Ontraport-style "New Contact" create page: the same resolved section layout as
 * the detail view, but every editable field is blank + in edit mode. Nothing is
 * written until Create (no junk records). PII stored plaintext (matches the legacy
 * Add-Lead path; list/detail decrypt-on-read handle it).
 */
export default function ContactCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { success, error } = useToast();
  const { sections, loading } = useContactLayout();

  const [core, setCore] = useState<Record<string, unknown>>({});
  const [custom, setCustom] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  // An existing contact matching what was typed. We stop and show it rather than silently
  // creating a second record — 66 duplicate contacts already exist in production.
  const [duplicate, setDuplicate] = useState<Lead | null>(null);
  const [checking, setChecking] = useState(false);

  if (!isNewCrmEnabled()) return <Navigate to="/admin/crm/leads" replace />;

  const getField = (f: ResolvedField) => (f.source === "custom" ? custom[f.key] : core[f.key]);
  const setField = (f: ResolvedField, val: unknown) => {
    if (f.source === "custom") setCustom((p) => ({ ...p, [f.key]: val }));
    else setCore((p) => ({ ...p, [f.key]: val }));
  };

  const cancel = () => navigate("/admin/crm/contacts");

  const handleCreate = async () => {
    if (saving) return;
    const firstName = String(core.firstName ?? "").trim();
    const email = String(core.email ?? "").trim();
    const rawPhone = String(core.phone ?? "").trim();
    // Always store phone in E.164 — if the admin omits the country code, default to US (+1).
    // e.g. "9139129426" → "+19139129426"; "+91 89298 59887" → "+918929859887"; "+1…" passes through.
    const phone = rawPhone ? normalizePhoneToE164(rawPhone, "+1") : "";
    if (!firstName) return error("First name required", "Please enter a first name.");
    if (!email && !phone) return error("Email or phone required", "Add at least one so the contact is reachable.");
    if (rawPhone && !isValidE164(phone)) {
      return error("Check the phone number", `"${rawPhone}" doesn't look like a valid number. Include the country code (e.g. +1 for US).`);
    }

    // Look for an existing contact before writing. Skipped once the admin has seen the
    // warning and chosen to continue anyway — some duplicates are deliberate.
    if (!duplicate) {
      setChecking(true);
      try {
        const existing =
          (email ? await firestoreLeadsApi.getByEmail(email) : null) ||
          (phone ? await firestoreLeadsApi.getByPhone(phone) : null);
        if (existing) {
          setDuplicate(existing);
          setChecking(false);
          return;
        }
      } catch (e) {
        // A failed check must not block contact creation — worst case we allow a duplicate,
        // which is the behaviour before this check existed.
        console.error("Duplicate check failed:", e);
      }
      setChecking(false);
    }

    setSaving(true);
    try {
      const payload = {
        ...core,
        firstName,
        lastName: String(core.lastName ?? ""),
        email,
        phone: phone || undefined,
        source: (core.source as CreateLeadData["source"]) || "manual",
        stage: "new",
        customFields: custom,
        createdBy: user?.uid,
      } as unknown as CreateLeadData;

      const created = await firestoreLeadsApi.create(payload);
      invalidateContactsCache(); // list reloads fresh on next mount
      success("Contact created");
      navigate(`/admin/crm/contacts/${created.id}`);
    } catch (e) {
      error("Create failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ContactsShell>
      <div className="px-6 py-4">
        <button
          type="button"
          onClick={cancel}
          className="flex items-center gap-1.5 text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)] mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Contacts
        </button>

        {duplicate && (
          <div className="mb-4 rounded border border-amber-300 bg-amber-50 p-3">
            <div className="text-sm font-medium text-amber-900">
              This person may already be in the CRM
            </div>
            <p className="mt-1 text-[13px] text-amber-900">
              {[duplicate.firstName, duplicate.lastName].filter(Boolean).join(" ") || "An existing contact"}
              {duplicate.email ? ` (${duplicate.email})` : ""} matches what you entered. Opening
              the existing record keeps their history in one place; creating a second one splits it.
            </p>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(`/admin/crm/contacts/${duplicate.id}`)}
                className="px-3 py-1.5 text-sm rounded text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)]"
              >
                Open existing contact
              </button>
              <button
                type="button"
                onClick={() => void handleCreate()}
                disabled={saving}
                className="text-sm text-amber-900 underline hover:no-underline disabled:opacity-60"
              >
                Create a separate contact anyway
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-semibold text-[var(--on-blue)]">New Contact</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancel}
              className="px-3 py-1.5 text-sm rounded text-[var(--on-text-muted)] hover:bg-[var(--on-row-hover)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleCreate()}
              disabled={saving || checking}
              className="px-4 py-1.5 text-sm rounded text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] disabled:opacity-60"
            >
              {saving ? "Creating…" : "Create"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-[var(--on-text-muted)]">Loading…</div>
        ) : (
          <div className="max-w-5xl">
            {sections.map((section) => {
              const editable = section.fields.filter((f) => !f.readOnly);
              if (editable.length === 0) return null;
              return (
                <CollapsibleSection
                  key={section.id}
                  title={section.name}
                  columns={section.columns}
                  defaultOpen={!section.collapsedByDefault}
                >
                  {editable.map((field) => (
                    <FieldRenderer
                      key={field.key}
                      label={field.label}
                      value={getField(field)}
                      type={field.type}
                      options={field.options}
                      placeholder={field.placeholder}
                      editing
                      onChange={(v) => setField(field, v)}
                    />
                  ))}
                </CollapsibleSection>
              );
            })}
          </div>
        )}
      </div>
    </ContactsShell>
  );
}
