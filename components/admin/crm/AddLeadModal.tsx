/**
 * AddLeadModal Component
 * Modal for manually adding new leads
 * Supports custom fields defined in CRM settings
 */
import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import { X, User, Mail, Phone, Tag, FileText, Settings, FolderOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { firestoreLeadsApi } from "../../../services/firestoreLeads";
import { firestoreCustomFieldsApi } from "../../../services/firestoreCustomFields";
import { firestoreLeadListsApi, listOriginTag } from "../../../services/firestoreLeadLists";
import { firestoreLeadTagsApi } from "../../../services/firestoreLeadTags";
import type { CreateLeadData, LeadSource, ContactType } from "../../../types/lead";
import { LEAD_SOURCES, createEmptyLead } from "../../../types/lead";
import type { CustomFieldDefinition } from "../../../types/customField";
import type { LeadList } from "../../../types/leadList";
import CustomFieldInput from "./CustomFieldInput";

interface AddLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userId: string;
}

export default function AddLeadModal({
  isOpen,
  onClose,
  onSuccess,
  userId,
}: AddLeadModalProps) {
  const [formData, setFormData] = useState<CreateLeadData>(createEmptyLead());
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>([]);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Warn before creating a second record for someone we already hold. Mirrors the new
  // CRM's ContactCreatePage — staff can still continue, because some duplicates are
  // deliberate; they just should not be silent.
  const [duplicate, setDuplicate] = useState<{ id: string; label: string } | null>(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [tagsInput, setTagsInput] = useState("");
  const [loadingFields, setLoadingFields] = useState(true);

  // List selection
  const [lists, setLists] = useState<LeadList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>("");

  // Load custom fields and lists when modal opens
  useEffect(() => {
    if (isOpen) {
      loadCustomFields();
      loadLists();
    }
  }, [isOpen]);

  const loadLists = async () => {
    try {
      const data = await firestoreLeadListsApi.list();
      setLists(data);
      // Auto-select default list if exists
      const defaultList = data.find((l) => l.isDefault);
      if (defaultList) {
        setSelectedListId(defaultList.id);
      }
    } catch (err) {
      console.error("Error loading lists:", err);
    }
  };

  const loadCustomFields = async () => {
    try {
      setLoadingFields(true);
      const fields = await firestoreCustomFieldsApi.listActive();
      setCustomFields(fields);
      // Initialize default values
      const defaults: Record<string, any> = {};
      fields.forEach((field) => {
        if (field.defaultValue !== undefined) {
          defaults[field.key] = field.defaultValue;
        }
      });
      setCustomFieldValues(defaults);
    } catch (err) {
      console.error("Failed to load custom fields:", err);
    } finally {
      setLoadingFields(false);
    }
  };

  const handleCustomFieldChange = (key: string, value: any) => {
    setCustomFieldValues((prev) => ({
      ...prev,
      [key]: value,
    }));
    // Clear error when field changes
    if (customFieldErrors[key]) {
      setCustomFieldErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[key];
        return newErrors;
      });
    }
  };

  const validateCustomFields = (): boolean => {
    const errors: Record<string, string> = {};

    for (const field of customFields) {
      if (field.required) {
        const value = customFieldValues[field.key];
        if (value === undefined || value === null || value === '' ||
            (Array.isArray(value) && value.length === 0)) {
          errors[field.key] = `${field.name} is required`;
        }
      }
    }

    setCustomFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!formData.firstName.trim()) {
      setError("First name is required");
      return;
    }
    if (!formData.email.trim()) {
      setError("Email is required");
      return;
    }

    // Validate custom fields
    if (!validateCustomFields()) {
      setError("Please fill in all required fields");
      return;
    }

    try {
      // Look for an existing contact before writing. Skipped once the admin has seen the
      // warning and chosen to continue anyway.
      if (!duplicate) {
        setCheckingDuplicate(true);
        try {
          const email = formData.email?.trim().toLowerCase();
          const phone = formData.phone?.trim();
          const existing =
            (email ? await firestoreLeadsApi.getByEmail(email) : null) ||
            (phone ? await firestoreLeadsApi.getByPhone(phone) : null);
          if (existing) {
            const name = [existing.firstName, existing.lastName].filter(Boolean).join(" ");
            setDuplicate({
              id: existing.id,
              label: `${name || "An existing contact"}${existing.email ? ` (${existing.email})` : ""}`,
            });
            setCheckingDuplicate(false);
            return;
          }
        } catch (e) {
          // A failed check must never block contact creation — worst case we allow a
          // duplicate, which is exactly the behaviour before this check existed.
          console.error("Duplicate check failed:", e);
        }
        setCheckingDuplicate(false);
      }

      setSaving(true);

      // Parse tags
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t);

      // Lists → Tags (Phase 7): dual-write the list as a `List: <name>` tag so the
      // new CRM's Groups can segment on it. listId is kept for the legacy CRM.
      const selectedList = lists.find((l) => l.id === selectedListId);
      const listTags = selectedList ? [listOriginTag(selectedList.name)] : [];
      if (selectedList) {
        firestoreLeadTagsApi
          .ensureExists(listOriginTag(selectedList.name), "status")
          .catch(() => {});
      }

      await firestoreLeadsApi.create({
        ...formData,
        tags: [...formData.tags, ...tags, ...listTags],
        listId: selectedListId || undefined,
        customFields: customFieldValues,
        createdBy: userId,
      });

      // Reset form
      setFormData(createEmptyLead());
      // Clear the warning too, or the next contact added in this session starts out
      // already "confirmed" and skips its own duplicate check.
      setDuplicate(null);
      setTagsInput("");
      setSelectedListId(lists.find((l) => l.isDefault)?.id || "");
      setCustomFieldValues({});
      setCustomFieldErrors({});
      onSuccess();
      onClose();
    } catch (err) {
      console.error("Failed to create lead:", err);
      setError("Failed to create lead. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border sticky top-0 bg-white dark:bg-dark-bgSecondary z-10">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Add New Lead
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
              {error}
            </div>
          )}

          {duplicate && (
            <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/20 text-sm">
              <p className="font-medium text-amber-900 dark:text-amber-200">
                This person may already be in the CRM
              </p>
              <p className="mt-1 text-amber-800 dark:text-amber-300">
                {duplicate.label} matches what you entered. Adding this will create a second
                record for the same person.
              </p>
              <p className="mt-2 text-amber-800 dark:text-amber-300">
                Press <span className="font-medium">Add Lead</span> again to create it anyway.
              </p>
            </div>
          )}

          {/* Name fields */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                First Name *
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={formData.firstName}
                  onChange={(e) =>
                    setFormData({ ...formData, firstName: e.target.value })
                  }
                  className="w-full pl-10 pr-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                  placeholder="John"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Last Name
              </label>
              <input
                type="text"
                value={formData.lastName}
                onChange={(e) =>
                  setFormData({ ...formData, lastName: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                placeholder="Doe"
              />
            </div>
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Email *
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="email"
                value={formData.email}
                onChange={(e) =>
                  {
                    // Re-check on the next submit: the warning belongs to the value
                    // that was checked, not to whatever is in the box now.
                    setDuplicate(null);
                    setFormData({ ...formData, email: e.target.value });
                  }
                }
                className="w-full pl-10 pr-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                placeholder="john@example.com"
              />
            </div>
          </div>

          {/* Phone - highlighted as important */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Phone Number
              <span className="ml-1 text-xs text-amber-600 dark:text-amber-400">
                (Required for app login)
              </span>
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="tel"
                value={formData.phone || ""}
                onChange={(e) =>
                  {
                    // Re-check on the next submit: the warning belongs to the value
                    // that was checked, not to whatever is in the box now.
                    setDuplicate(null);
                    setFormData({ ...formData, phone: e.target.value });
                  }
                }
                className="w-full pl-10 pr-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                placeholder="+1 (555) 123-4567"
              />
            </div>
          </div>

          {/* WhatsApp Opt-in */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="whatsappOptIn"
              checked={formData.whatsappOptIn || false}
              onChange={(e) =>
                setFormData({ ...formData, whatsappOptIn: e.target.checked })
              }
              className="w-4 h-4 rounded border-gray-300 text-green-500 focus:ring-green-500"
            />
            <label htmlFor="whatsappOptIn" className="text-sm text-gray-700 dark:text-gray-300">
              WhatsApp communication opt-in
              <span className="block text-xs text-gray-500 dark:text-gray-400">
                Lead has agreed to receive WhatsApp messages
              </span>
            </label>
          </div>

          {/* Source */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Lead Source
            </label>
            <select
              value={formData.source}
              onChange={(e) =>
                setFormData({ ...formData, source: e.target.value as LeadSource })
              }
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            >
              {LEAD_SOURCES.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.label}
                </option>
              ))}
            </select>
          </div>

          {/* List selection */}
          {lists.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4" />
                  Add to List
                </div>
              </label>
              <select
                value={selectedListId}
                onChange={(e) => setSelectedListId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              >
                <option value="">No list (unassigned)</option>
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name} {list.isDefault ? "(Default)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Contact Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Contact Type
            </label>
            <select
              value={formData.contactType || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  contactType: (e.target.value || undefined) as ContactType | undefined,
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            >
              <option value="">Select type...</option>
              <option value="individual">Individual</option>
              <option value="care-partner">Care Partner</option>
              <option value="partnership">Partnership</option>
              <option value="media">Media</option>
            </select>
          </div>

          {/* Program Interest */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Program Interest
            </label>
            <input
              type="text"
              value={formData.programInterest || ""}
              onChange={(e) =>
                setFormData({ ...formData, programInterest: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              placeholder="e.g., TYH, Residential, SYH"
            />
          </div>

          {/* Custom Fields Section */}
          {!loadingFields && customFields.length > 0 && (
            <div className="pt-4 border-t border-gray-200 dark:border-dark-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                  Additional Information
                </h3>
                <Link
                  to="/admin/crm/settings"
                  className="text-xs text-gray-500 hover:text-brand-primary flex items-center gap-1"
                >
                  <Settings className="w-3 h-3" />
                  Configure
                </Link>
              </div>
              <div className="space-y-4">
                {customFields.map((field) => (
                  <CustomFieldInput
                    key={field.id}
                    field={field}
                    value={customFieldValues[field.key]}
                    onChange={(value) => handleCustomFieldChange(field.key, value)}
                    error={customFieldErrors[field.key]}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Message/Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Notes
            </label>
            <div className="relative">
              <FileText className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <textarea
                value={formData.message || ""}
                onChange={(e) =>
                  setFormData({ ...formData, message: e.target.value })
                }
                rows={3}
                className="w-full pl-10 pr-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
                placeholder="Any initial notes about this lead..."
              />
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Tags
            </label>
            <div className="relative">
              <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full pl-10 pr-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                placeholder="hot-lead, vip (comma separated)"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || checkingDuplicate}
              className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg
                hover:bg-opacity-90 disabled:opacity-50 transition-colors"
            >
              {checkingDuplicate ? "Checking..." : saving ? "Adding..." : duplicate ? "Add Anyway" : "Add Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
