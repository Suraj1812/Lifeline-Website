/**
 * WhatsAppTemplateManager Component
 * Admin UI for managing WhatsApp message templates stored in Firestore
 */
import { useState, useEffect, useRef } from "react";
import {
  MessageCircle,
  Plus,
  Edit2,
  Trash2,
  X,
  Eye,
  RefreshCw,
  Search,
  CloudOff,
  Upload,
  CheckCircle,
  Send,
  AlertCircle,
} from "lucide-react";
import { firestoreWhatsAppTemplatesApi } from "@/services/firestoreWhatsAppTemplates";
import { uploadWhatsAppTemplateMedia, WA_TEMPLATE_MEDIA_RULES } from "@/services/firebaseStorage";
import { apiRequest } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import type {
  WhatsAppTemplate,
  WhatsAppTemplateCategory,
  WhatsAppTemplateStatus,
  WhatsAppHeaderFormat,
  WhatsAppTemplateButton,
  WhatsAppButtonType,
} from "@/types/whatsappTemplate";
import {
  WHATSAPP_TEMPLATE_CATEGORIES,
  WHATSAPP_MAX_BODY_LENGTH,
  WHATSAPP_MAX_BUTTONS,
  WHATSAPP_MAX_BUTTON_TEXT,
  WHATSAPP_HEADER_FORMATS,
  extractVariables,
  replaceVariables,
} from "@/types/whatsappTemplate";

// Sample data for preview
const SAMPLE_DATA: Record<string, string> = {
  firstName: "John",
  lastName: "Doe",
  email: "john@example.com",
  phone: "+1 555-123-4567",
  programName: "Transform Your Health",
};

// Quick-insert variable buttons
const VARIABLE_BUTTONS = [
  { label: "First Name", value: "{{firstName}}" },
  { label: "Last Name", value: "{{lastName}}" },
  { label: "Email", value: "{{email}}" },
  { label: "Phone", value: "{{phone}}" },
  { label: "Program", value: "{{programName}}" },
];

// Slug generator from display name
function toSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

// Status badge styling
function getStatusBadge(status: WhatsAppTemplateStatus) {
  switch (status) {
    case "APPROVED":
      return { bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-700 dark:text-green-400", label: "Approved" };
    case "PENDING":
      return { bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-700 dark:text-yellow-400", label: "Pending" };
    case "REJECTED":
      return { bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-700 dark:text-red-400", label: "Rejected" };
    case "PAUSED":
      return { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-700 dark:text-orange-400", label: "Paused" };
    case "DISABLED":
      return { bg: "bg-gray-100 dark:bg-gray-900/30", text: "text-gray-700 dark:text-gray-400", label: "Disabled" };
    case "local_draft":
    default:
      return { bg: "bg-gray-100 dark:bg-gray-800", text: "text-gray-600 dark:text-gray-400", label: "Draft" };
  }
}

// Category badge styling
function getCategoryBadge(category: WhatsAppTemplateCategory) {
  switch (category) {
    case "UTILITY":
      return { bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-700 dark:text-blue-400" };
    case "MARKETING":
      return { bg: "bg-purple-100 dark:bg-purple-900/30", text: "text-purple-700 dark:text-purple-400" };
    case "AUTHENTICATION":
      return { bg: "bg-amber-100 dark:bg-amber-900/30", text: "text-amber-700 dark:text-amber-400" };
  }
}

interface TemplateFormState {
  displayName: string;
  name: string;
  category: WhatsAppTemplateCategory;
  language: string;
  bodyText: string;
  headerFormat: WhatsAppHeaderFormat;
  headerText: string;
  headerMediaUrl: string;
  footerText: string;
  buttons: WhatsAppTemplateButton[];
}

const INITIAL_FORM: TemplateFormState = {
  displayName: "",
  name: "",
  category: "UTILITY",
  language: "en_US",
  bodyText: "",
  headerFormat: "TEXT",
  headerText: "",
  headerMediaUrl: "",
  footerText: "",
  buttons: [],
};

export default function WhatsAppTemplateManager() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WhatsAppTemplate | null>(null);
  const [form, setForm] = useState<TemplateFormState>(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [connStatus, setConnStatus] = useState<{ templateSyncReady: boolean; phoneNumberId: string | null } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncAllResult, setSyncAllResult] = useState<{
    templatesUpdated: number;
    byMetaCategory?: Record<string, number>;
    mismatches?: Array<{ name: string; requested: string | null; meta: string }>;
    health?: { available?: boolean; qualityRating?: string; messagingLimitTier?: string | null; displayPhoneNumber?: string | null; error?: string };
  } | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const { success: toastOk, error: toastErr } = useToast();
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const autoRefreshedRef = useRef(false);

  // Submit a single template to Meta for review (the direct path — no bulk sync needed).
  const submitOne = async (id: string) => {
    if (submittingId) return;
    setSubmittingId(id);
    try {
      await apiRequest(`/whatsapp/templates/${id}/submit`, { method: "POST", requireAuth: true });
      toastOk("Submitted for approval", "Meta usually reviews within a few hours — status updates here automatically.");
      await loadTemplates();
    } catch (e) {
      toastErr("Couldn't submit", e instanceof Error ? e.message : undefined);
    } finally {
      setSubmittingId(null);
    }
  };

  // Re-check one template's review status with Meta.
  const refreshOne = async (id: string) => {
    if (refreshingId) return;
    setRefreshingId(id);
    try {
      const r = await apiRequest<{ status?: string }>(`/whatsapp/templates/${id}/refresh-status`, { method: "POST", requireAuth: true });
      toastOk(`Status: ${r.status || "unchanged"}`);
      await loadTemplates();
    } catch (e) {
      toastErr("Couldn't refresh status", e instanceof Error ? e.message : undefined);
    } finally {
      setRefreshingId(null);
    }
  };

  // Upload a chosen header-media file to Storage → fill headerMediaUrl with its download URL.
  const handleMediaFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    if (form.headerFormat === "TEXT") return;
    setUploadingMedia(true);
    setUploadPct(0);
    setError(null);
    try {
      const url = await uploadWhatsAppTemplateMedia(file, form.headerFormat, (p) => setUploadPct(Math.round(p.progress)));
      setForm((prev) => ({ ...prev, headerMediaUrl: url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingMedia(false);
    }
  };

  // Load templates
  useEffect(() => {
    loadTemplates();
  }, []);

  // Probe whether the WhatsApp Business API is connected (drives the Sync button).
  useEffect(() => {
    apiRequest<{ templateSyncReady: boolean; phoneNumberId: string | null }>("/whatsapp/connection-status", { requireAuth: true })
      .then(setConnStatus)
      .catch(() => setConnStatus({ templateSyncReady: false, phoneNumberId: null }));
  }, []);

  // Auto-refresh any PENDING templates from Meta once on load, so approvals appear on their own.
  useEffect(() => {
    if (autoRefreshedRef.current || loading || !connStatus?.templateSyncReady) return;
    const pending = templates.filter((t) => t.status === "PENDING");
    if (pending.length === 0) return;
    autoRefreshedRef.current = true;
    void (async () => {
      await Promise.all(
        pending.map((t) => apiRequest(`/whatsapp/templates/${t.id}/refresh-status`, { method: "POST", requireAuth: true }).catch(() => undefined)),
      );
      await loadTemplates();
    })();
  }, [templates, connStatus?.templateSyncReady, loading]);

  // Push all not-yet-submitted local templates to Meta for review.
  const handleSyncMeta = async () => {
    if (syncing || !connStatus?.templateSyncReady) return;
    const pending = templates.filter((t) => t.status === "local_draft" || t.status === "REJECTED");
    if (pending.length === 0) { setError("No local drafts to sync — all templates are already submitted."); return; }
    setSyncing(true);
    setError(null);
    let ok = 0;
    const fails: string[] = [];
    for (const t of pending) {
      try {
        await apiRequest(`/whatsapp/templates/${t.id}/submit`, { method: "POST", requireAuth: true });
        ok++;
      } catch (e) {
        fails.push(`${t.displayName}: ${e instanceof Error ? e.message : "failed"}`);
      }
    }
    await loadTemplates();
    setSyncing(false);
    if (fails.length) setError(`Synced ${ok}/${pending.length}. Issues — ${fails.join("; ")}`);
  };

  // Ground-truth sync: pull Meta's EFFECTIVE category for every template + the sender number's
  // quality rating / messaging tier. Reveals whether a "utility" template is actually MARKETING at
  // Meta (US-blocked) vs a quality/tier problem — replacing belief with Meta's own answer.
  const handleSyncAll = async () => {
    if (syncingAll || !connStatus?.templateSyncReady) return;
    setSyncingAll(true);
    setError(null);
    try {
      const r = await apiRequest<{
        templatesUpdated: number;
        byMetaCategory?: Record<string, number>;
        mismatches?: Array<{ name: string; requested: string | null; meta: string }>;
        health?: { available?: boolean; qualityRating?: string; messagingLimitTier?: string | null; displayPhoneNumber?: string | null; error?: string };
      }>("/whatsapp/templates/sync-all", { method: "POST", requireAuth: true });
      setSyncAllResult(r);
      await loadTemplates();
      toastOk("Synced from Meta", `${r.templatesUpdated} templates updated${r.mismatches?.length ? ` · ${r.mismatches.length} category mismatch(es)` : ""}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sync from Meta failed");
    } finally {
      setSyncingAll(false);
    }
  };

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const data = await firestoreWhatsAppTemplatesApi.list();
      setTemplates(data);
    } catch (err) {
      console.error("Error loading WhatsApp templates:", err);
    } finally {
      setLoading(false);
    }
  };

  // Filter templates by search
  const filteredTemplates = templates.filter((t) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.displayName.toLowerCase().includes(q) ||
      t.name.toLowerCase().includes(q) ||
      t.bodyText.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  });

  // Open create form
  const handleCreate = () => {
    setEditingTemplate(null);
    setForm(INITIAL_FORM);
    setShowForm(true);
    setShowPreview(false);
    setError(null);
  };

  // Open edit form
  const handleEdit = (template: WhatsAppTemplate) => {
    setEditingTemplate(template);
    setForm({
      displayName: template.displayName,
      name: template.name,
      category: template.category,
      language: template.language,
      bodyText: template.bodyText,
      headerFormat: template.headerFormat || "TEXT",
      headerText: template.headerText || "",
      headerMediaUrl: template.headerMediaUrl || "",
      footerText: template.footerText || "",
      buttons: template.buttons ? template.buttons.map((b) => ({ ...b })) : [],
    });
    setShowForm(true);
    setShowPreview(false);
    setError(null);
  };

  // Close form
  const handleCloseForm = () => {
    setShowForm(false);
    setEditingTemplate(null);
    setForm(INITIAL_FORM);
    setError(null);
  };

  // Auto-generate slug from display name
  const handleDisplayNameChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      displayName: value,
      // Only auto-generate slug if creating new or name hasn't been manually edited
      name: editingTemplate ? prev.name : toSlug(value),
    }));
  };

  // Insert variable at cursor position in bodyText
  const insertVariable = (variable: string) => {
    const textarea = bodyTextareaRef.current;
    if (!textarea) {
      setForm((prev) => ({ ...prev, bodyText: prev.bodyText + variable }));
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = form.bodyText;
    const newText = text.substring(0, start) + variable + text.substring(end);
    setForm((prev) => ({ ...prev, bodyText: newText }));

    // Restore focus and cursor position after React re-render
    requestAnimationFrame(() => {
      textarea.focus();
      const newPos = start + variable.length;
      textarea.setSelectionRange(newPos, newPos);
    });
  };

  // Save template (create or update)
  const handleSave = async (submitAfter = false) => {
    setError(null);

    if (!form.displayName.trim()) {
      setError("Display name is required");
      return;
    }
    if (!form.name.trim()) {
      setError("Template name (slug) is required");
      return;
    }
    if (!form.bodyText.trim()) {
      setError("Body text is required");
      return;
    }
    if (form.bodyText.length > WHATSAPP_MAX_BODY_LENGTH) {
      setError(`Body text exceeds ${WHATSAPP_MAX_BODY_LENGTH} character limit`);
      return;
    }
    if (form.headerFormat !== "TEXT" && !form.headerMediaUrl.trim()) {
      setError("A sample media URL is required for an image/video/document header");
      return;
    }
    for (const b of form.buttons) {
      if (!b.text.trim()) { setError("Every button needs a label"); return; }
      if (b.text.length > WHATSAPP_MAX_BUTTON_TEXT) { setError(`Button labels are max ${WHATSAPP_MAX_BUTTON_TEXT} characters`); return; }
      if (b.type === "url" && !b.url?.trim()) { setError("A URL button needs a URL"); return; }
      if (b.type === "phone_number" && !b.phoneNumber?.trim()) { setError("A call button needs a phone number"); return; }
    }

    // Header + buttons shared by create/update. Media header ignores headerText and vice-versa.
    const cleanButtons: WhatsAppTemplateButton[] = form.buttons.map((b) => ({
      type: b.type,
      text: b.text.trim(),
      ...(b.type === "url" ? { url: b.url?.trim() } : {}),
      ...(b.type === "phone_number" ? { phoneNumber: b.phoneNumber?.trim() } : {}),
    }));
    const content = {
      headerFormat: form.headerFormat,
      headerText: form.headerFormat === "TEXT" ? (form.headerText || undefined) : undefined,
      headerMediaUrl: form.headerFormat !== "TEXT" ? (form.headerMediaUrl.trim() || undefined) : undefined,
      footerText: form.footerText || undefined,
      buttons: cleanButtons,
    };

    try {
      setSaving(true);

      let savedId: string | null = editingTemplate?.id ?? null;
      if (editingTemplate) {
        // Editing a template that was already sent to Meta invalidates its approval — reset it to
        // draft so the status can't falsely read "Approved" for changed content. Re-submitting
        // (below) sends the new content to Meta and moves it back to Pending.
        const wasSubmitted = editingTemplate.status !== "local_draft";
        await firestoreWhatsAppTemplatesApi.update(editingTemplate.id, {
          displayName: form.displayName,
          name: form.name,
          category: form.category,
          language: form.language,
          bodyText: form.bodyText,
          variables: extractVariables(form.bodyText),
          ...content,
          ...(wasSubmitted ? { status: "local_draft" } : {}),
        });
      } else {
        const created = await firestoreWhatsAppTemplatesApi.create({
          displayName: form.displayName,
          name: form.name,
          category: form.category,
          language: form.language,
          bodyText: form.bodyText,
          ...content,
          status: "local_draft",
          variables: extractVariables(form.bodyText),
          isActive: true,
          createdBy: user?.uid || "",
          createdByName: user?.displayName || "Unknown",
        });
        savedId = created.id;
      }

      if (submitAfter && savedId) {
        try {
          await apiRequest(`/whatsapp/templates/${savedId}/submit`, { method: "POST", requireAuth: true });
          toastOk("Submitted for approval", "Meta usually reviews within a few hours — status updates on this page automatically.");
        } catch (e) {
          toastErr("Saved as draft, but couldn't submit", e instanceof Error ? e.message : undefined);
        }
      }

      await loadTemplates();
      handleCloseForm();
    } catch (err) {
      console.error("Error saving WhatsApp template:", err);
      setError("Failed to save template. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // Delete template
  const handleDelete = async (id: string) => {
    try {
      await firestoreWhatsAppTemplatesApi.delete(id);
      setDeleteConfirm(null);
      await loadTemplates();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to delete template";
      setError(message);
      setDeleteConfirm(null);
    }
  };

  // Render preview text
  const previewBody = replaceVariables(form.bodyText, SAMPLE_DATA);
  const previewHeader = form.headerText ? replaceVariables(form.headerText, SAMPLE_DATA) : "";
  const previewFooter = form.footerText ? replaceVariables(form.footerText, SAMPLE_DATA) : "";
  const bodyCharCount = form.bodyText.length;
  const isNearLimit = bodyCharCount > WHATSAPP_MAX_BODY_LENGTH * 0.9;
  const isOverLimit = bodyCharCount > WHATSAPP_MAX_BODY_LENGTH;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
            <MessageCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              WhatsApp Templates
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Reusable messages for WhatsApp —{" "}
              <a href="/admin/crm/whatsapp-flows" className="text-green-600 dark:text-green-400 hover:underline">use them to start a Flow →</a>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Sync with Meta — enabled when the WhatsApp Business API is connected */}
          <div className="relative group">
            <button
              onClick={handleSyncMeta}
              disabled={!connStatus?.templateSyncReady || syncing}
              className={`px-3 py-2 border rounded-lg flex items-center gap-2 text-sm ${
                connStatus?.templateSyncReady
                  ? "border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20"
                  : "border-gray-200 dark:border-dark-border text-gray-400 dark:text-gray-500 cursor-not-allowed"
              }`}
            >
              {connStatus?.templateSyncReady ? (
                <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
              ) : (
                <CloudOff className="w-4 h-4" />
              )}
              {syncing ? "Syncing…" : "Sync with Meta"}
            </button>
            {!connStatus?.templateSyncReady && (
              <div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-gray-900 dark:bg-gray-700 text-white text-xs rounded-lg
                opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-10">
                {connStatus === null ? "Checking WhatsApp connection…" : "WhatsApp Business API not connected"}
              </div>
            )}
          </div>
          {/* Ground-truth: pull Meta's effective category for every template + sender quality/tier. */}
          <button
            onClick={handleSyncAll}
            disabled={!connStatus?.templateSyncReady || syncingAll}
            title="Pull Meta's EFFECTIVE category for every template + this number's quality rating & messaging tier"
            className={`px-3 py-2 border rounded-lg flex items-center gap-2 text-sm ${
              connStatus?.templateSyncReady
                ? "border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
                : "border-gray-200 dark:border-dark-border text-gray-400 dark:text-gray-500 cursor-not-allowed"
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${syncingAll ? "animate-spin" : ""}`} />
            {syncingAll ? "Checking…" : "Categories & health"}
          </button>
          <button
            onClick={handleCreate}
            className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors
              flex items-center gap-2 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            New Template
          </button>
        </div>
      </div>

      {/* Meta ground-truth readout — appears after "Categories & health". */}
      {syncAllResult && (
        <div className="p-3 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-900/10 text-xs text-gray-700 dark:text-gray-300 space-y-1">
          <div className="font-medium text-gray-900 dark:text-white">Meta ground-truth (just synced)</div>
          {syncAllResult.health?.available ? (
            <div>
              Sender {syncAllResult.health.displayPhoneNumber || ""} · quality{" "}
              <span className="font-medium">{syncAllResult.health.qualityRating || "?"}</span> · tier{" "}
              <span className="font-medium">{syncAllResult.health.messagingLimitTier || "?"}</span>
            </div>
          ) : (
            <div className="text-gray-500">Sender health unavailable{syncAllResult.health?.error ? ` — ${syncAllResult.health.error}` : ""}</div>
          )}
          <div>
            Effective categories:{" "}
            {Object.entries(syncAllResult.byMetaCategory || {}).map(([k, v]) => `${v}× ${k}`).join(" · ") || "—"}
          </div>
          {!!syncAllResult.mismatches?.length && (
            <div className="text-amber-700 dark:text-amber-400">
              {syncAllResult.mismatches.length} template(s) Meta re-classified:{" "}
              {syncAllResult.mismatches.map((m) => `${m.name} (${m.requested}→${m.meta})`).join(", ")}
            </div>
          )}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search templates..."
          className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
            bg-white dark:bg-dark-bg text-gray-900 dark:text-white
            focus:outline-none focus:ring-2 focus:ring-green-500/50 text-sm"
        />
      </div>

      {/* Error banner */}
      {error && !showForm && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Template list */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-5 h-5 text-gray-400 animate-spin" />
          <span className="ml-2 text-gray-500 dark:text-gray-400">Loading templates...</span>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <MessageCircle className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p className="text-gray-500 dark:text-gray-400 mb-1">
            {searchQuery ? "No templates match your search" : "No WhatsApp templates yet"}
          </p>
          {!searchQuery && (
            <button
              onClick={handleCreate}
              className="text-green-500 hover:text-green-600 text-sm font-medium mt-2"
            >
              Create your first template
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 dark:border-dark-border">
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Template
                </th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Category
                </th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Usage
                </th>
                <th className="text-right px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
              {filteredTemplates.map((template) => {
                const statusBadge = getStatusBadge(template.status);
                const catBadge = getCategoryBadge(template.category);
                const catConfig = WHATSAPP_TEMPLATE_CATEGORIES.find((c) => c.id === template.category);
                return (
                  <tr key={template.id} className="hover:bg-gray-50 dark:hover:bg-dark-bg/50 transition-colors">
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white text-sm">
                          {template.displayName}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                          {template.bodyText.substring(0, 80)}{template.bodyText.length > 80 ? "..." : ""}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${catBadge.bg} ${catBadge.text}`}>
                        {catConfig?.label || template.category}
                      </span>
                      {/* Meta's EFFECTIVE category (from Sync with Meta) is what actually governs delivery —
                          it can differ from what we requested. Surface the divergence explicitly. */}
                      {template.metaCategory && template.metaCategory !== template.category && (
                        <span
                          className="block mt-1 text-[11px] text-amber-600 dark:text-amber-400"
                          title={`You submitted this as ${template.category}, but Meta classifies it as ${template.metaCategory}. Meta's category is the one that governs delivery. Sync with Meta to refresh.`}
                        >
                          Meta says: {template.metaCategory}
                        </span>
                      )}
                      {((template.metaCategory || template.category) === "MARKETING") && (
                        <span
                          className="block mt-1 text-[11px] text-red-600 dark:text-red-400"
                          title="Meta has paused MARKETING-category template delivery to US (+1) numbers since Apr 2025. Sends to US silently fail with error 131049. Reword this to genuine Utility (transactional) framing and re-submit so Meta approves it as Utility."
                        >
                          Won't deliver to US (Meta 131049)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${statusBadge.bg} ${statusBadge.text}`}
                        title={template.status === "REJECTED" && template.rejectionReason ? `Rejected: ${template.rejectionReason}` : undefined}
                      >
                        {statusBadge.label}
                        {template.status === "REJECTED" && <AlertCircle className="w-3 h-3" />}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        {template.usageCount} {template.usageCount === 1 ? "use" : "uses"}
                        {template.lastUsedAt && (
                          <span className="text-xs text-gray-400 dark:text-gray-500 block">
                            Last: {new Date(template.lastUsedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleEdit(template)}
                          className="p-1.5 text-gray-400 hover:text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20 rounded transition-colors"
                          title="Edit template"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        {(template.status === "local_draft" || template.status === "REJECTED") && connStatus?.templateSyncReady && (
                          <button
                            onClick={() => submitOne(template.id)}
                            disabled={submittingId === template.id}
                            className="p-1.5 text-gray-400 hover:text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20 rounded transition-colors disabled:opacity-50"
                            title={template.status === "REJECTED" ? "Fix and resubmit for approval" : "Submit for approval"}
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        )}
                        {template.status === "PENDING" && (
                          <button
                            onClick={() => refreshOne(template.id)}
                            disabled={refreshingId === template.id}
                            className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition-colors disabled:opacity-50"
                            title="Check approval status"
                          >
                            <RefreshCw className={`w-4 h-4 ${refreshingId === template.id ? "animate-spin" : ""}`} />
                          </button>
                        )}
                        {template.status === "local_draft" && (
                          <>
                            {deleteConfirm === template.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleDelete(template.id)}
                                  className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => setDeleteConfirm(null)}
                                  className="px-2 py-1 text-xs border border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-400 rounded hover:bg-gray-50 dark:hover:bg-dark-bg"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setDeleteConfirm(template.id)}
                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors"
                                title="Delete template"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            {/* Modal header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border sticky top-0 bg-white dark:bg-dark-bgSecondary z-10">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-green-500" />
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {editingTemplate ? "Edit Template" : "New WhatsApp Template"}
                </h3>
              </div>
              <button
                onClick={handleCloseForm}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form body */}
            <div className="p-4 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
                  {error}
                </div>
              )}

              {/* Display Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={form.displayName}
                  onChange={(e) => handleDisplayNameChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-green-500/50 text-sm"
                  placeholder="e.g., Welcome Message"
                />
              </div>

              {/* Name (slug) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Template Name (slug)
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-gray-50 dark:bg-dark-bg text-gray-600 dark:text-gray-400 text-sm font-mono"
                  placeholder="e.g., welcome_message"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Used as the template identifier for Meta API
                </p>
              </div>

              {/* Category */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value as WhatsAppTemplateCategory }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-green-500/50 text-sm"
                >
                  {WHATSAPP_TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label} - {cat.description}
                    </option>
                  ))}
                </select>
              </div>

              {/* Header (optional) — text or media (image/video/document) per Meta guidelines */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Header <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <div className="flex gap-1.5 mb-2">
                  {WHATSAPP_HEADER_FORMATS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, headerFormat: f.id }))}
                      className={`px-3 py-1 rounded-md text-xs font-medium border ${
                        form.headerFormat === f.id
                          ? "bg-green-50 dark:bg-green-900/20 border-green-500 text-green-700 dark:text-green-400"
                          : "border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-dark-bg"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {form.headerFormat === "TEXT" ? (
                  <input
                    type="text"
                    value={form.headerText}
                    onChange={(e) => setForm((prev) => ({ ...prev, headerText: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500/50 text-sm"
                    placeholder="e.g., Lifeline Wellness"
                  />
                ) : (
                  <>
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        ref={mediaInputRef}
                        type="file"
                        accept={WA_TEMPLATE_MEDIA_RULES[form.headerFormat as "IMAGE" | "VIDEO" | "DOCUMENT"].accept}
                        className="hidden"
                        onChange={handleMediaFile}
                      />
                      <button
                        type="button"
                        onClick={() => mediaInputRef.current?.click()}
                        disabled={uploadingMedia}
                        className="px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg flex items-center gap-2 disabled:opacity-50"
                      >
                        <Upload className="w-4 h-4" />
                        {uploadingMedia ? `Uploading… ${uploadPct}%` : "Upload file"}
                      </button>
                      {form.headerMediaUrl && !uploadingMedia && (
                        <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5" /> uploaded
                          <button
                            type="button"
                            onClick={() => setForm((prev) => ({ ...prev, headerMediaUrl: "" }))}
                            className="text-gray-400 hover:text-red-500 ml-1"
                            title="Remove"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}
                    </div>
                    {form.headerFormat === "IMAGE" && form.headerMediaUrl && !uploadingMedia && (
                      <img
                        src={form.headerMediaUrl}
                        alt="header sample"
                        className="mt-2 h-20 rounded border border-gray-200 dark:border-dark-border object-cover"
                      />
                    )}
                    <input
                      type="url"
                      value={form.headerMediaUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, headerMediaUrl: e.target.value }))}
                      className="w-full mt-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500/50 text-sm"
                      placeholder={`…or paste a ${form.headerFormat.toLowerCase()} URL`}
                    />
                    <p className="text-[11px] text-gray-400 mt-1">
                      Upload a sample {form.headerFormat.toLowerCase()} ({WA_TEMPLATE_MEDIA_RULES[form.headerFormat as "IMAGE" | "VIDEO" | "DOCUMENT"].label}, ≤{WA_TEMPLATE_MEDIA_RULES[form.headerFormat as "IMAGE" | "VIDEO" | "DOCUMENT"].maxMB}MB) — required for Meta approval; each send can supply its own media.
                    </p>
                  </>
                )}
              </div>

              {/* Body Text */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Body Text
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPreview(!showPreview)}
                    className="flex items-center gap-1 text-xs text-green-500 hover:text-green-600"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {showPreview ? "Hide Preview" : "Preview"}
                  </button>
                </div>

                {/* Variable insertion buttons */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {VARIABLE_BUTTONS.map((v) => (
                    <button
                      key={v.value}
                      type="button"
                      onClick={() => insertVariable(v.value)}
                      className="px-2 py-1 text-xs rounded border border-green-200 dark:border-green-800
                        bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400
                        hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors"
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                {showPreview ? (
                  <div className="rounded-lg border border-gray-200 dark:border-dark-border overflow-hidden">
                    {/* WhatsApp-style preview */}
                    <div className="bg-[#e5ddd5] dark:bg-[#0b141a] p-4 min-h-[200px]">
                      <div className="max-w-[85%] bg-white dark:bg-[#202c33] rounded-lg p-3 shadow-sm">
                        {previewHeader && (
                          <p className="font-semibold text-gray-900 dark:text-white text-sm mb-1">
                            {previewHeader}
                          </p>
                        )}
                        <p className="text-gray-800 dark:text-gray-200 text-sm whitespace-pre-wrap">
                          {previewBody || "Start typing your message..."}
                        </p>
                        {previewFooter && (
                          <p className="text-gray-500 dark:text-gray-400 text-xs mt-2">
                            {previewFooter}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="px-3 py-2 bg-gray-50 dark:bg-dark-bg text-xs text-gray-500 dark:text-gray-400">
                      Preview with sample data: {Object.entries(SAMPLE_DATA).map(([k, v]) => `${k}="${v}"`).join(", ")}
                    </div>
                  </div>
                ) : (
                  <textarea
                    ref={bodyTextareaRef}
                    value={form.bodyText}
                    onChange={(e) => setForm((prev) => ({ ...prev, bodyText: e.target.value }))}
                    rows={8}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                      bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                      focus:outline-none focus:ring-2 focus:ring-green-500/50 resize-none text-sm"
                    placeholder="Type your template message here. Use {{firstName}}, {{programName}} etc. for variables."
                  />
                )}

                {/* Character counter */}
                <div className="flex items-center justify-between mt-1">
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Variables detected: {extractVariables(form.bodyText).join(", ") || "none"}
                  </p>
                  <p className={`text-xs font-medium ${
                    isOverLimit
                      ? "text-red-500"
                      : isNearLimit
                        ? "text-amber-500"
                        : "text-gray-500 dark:text-gray-400"
                  }`}>
                    {bodyCharCount} / {WHATSAPP_MAX_BODY_LENGTH}
                  </p>
                </div>
              </div>

              {/* Footer (optional) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Footer <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={form.footerText}
                  onChange={(e) => setForm((prev) => ({ ...prev, footerText: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-green-500/50 text-sm"
                  placeholder="e.g., Reply STOP to unsubscribe"
                />
              </div>

              {/* Buttons (optional) — quick-reply + call-to-action, per Meta guidelines */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Buttons <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <div className="space-y-2">
                  {form.buttons.map((btn, i) => (
                    <div key={i} className="flex items-start gap-2 p-2 rounded-lg border border-gray-200 dark:border-dark-border">
                      <select
                        value={btn.type}
                        onChange={(e) => setForm((prev) => ({ ...prev, buttons: prev.buttons.map((b, j) => (j === i ? { ...b, type: e.target.value as WhatsAppButtonType } : b)) }))}
                        className="px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-xs"
                      >
                        <option value="quick_reply">Quick reply</option>
                        <option value="url">URL</option>
                        <option value="phone_number">Call</option>
                      </select>
                      <div className="flex-1 space-y-1">
                        <input
                          type="text"
                          value={btn.text}
                          maxLength={WHATSAPP_MAX_BUTTON_TEXT}
                          onChange={(e) => setForm((prev) => ({ ...prev, buttons: prev.buttons.map((b, j) => (j === i ? { ...b, text: e.target.value } : b)) }))}
                          className="w-full px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-xs"
                          placeholder="Button label"
                        />
                        {btn.type === "url" && (
                          <input
                            type="url"
                            value={btn.url || ""}
                            onChange={(e) => setForm((prev) => ({ ...prev, buttons: prev.buttons.map((b, j) => (j === i ? { ...b, url: e.target.value } : b)) }))}
                            className="w-full px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-xs"
                            placeholder="https://…"
                          />
                        )}
                        {btn.type === "phone_number" && (
                          <input
                            type="tel"
                            value={btn.phoneNumber || ""}
                            onChange={(e) => setForm((prev) => ({ ...prev, buttons: prev.buttons.map((b, j) => (j === i ? { ...b, phoneNumber: e.target.value } : b)) }))}
                            className="w-full px-2 py-1.5 rounded border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-xs"
                            placeholder="+15551234567"
                          />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, buttons: prev.buttons.filter((_, j) => j !== i) }))}
                        className="text-gray-400 hover:text-red-500 p-1"
                        title="Remove button"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                {form.buttons.length < WHATSAPP_MAX_BUTTONS && (
                  <div className="flex gap-2 mt-2">
                    {(
                      [
                        ["quick_reply", "+ Quick reply"],
                        ["url", "+ URL"],
                        ["phone_number", "+ Call"],
                      ] as [WhatsAppButtonType, string][]
                    ).map(([t, label]) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, buttons: [...prev.buttons, { type: t, text: "" }] }))}
                        className="px-2.5 py-1 rounded-md text-xs font-medium border border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-dark-bg"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {form.buttons.length > 0 && (
                  <p className="text-[11px] text-gray-400 mt-1">
                    Quick-reply buttons route back into flows; URL/Call open on tap. Max {WHATSAPP_MAX_BUTTONS}.
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCloseForm}
                  className="px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                    text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors text-sm"
                >
                  Cancel
                </button>
                {editingTemplate ? (
                  connStatus?.templateSyncReady ? (
                    <>
                      <button
                        onClick={() => handleSave(false)}
                        disabled={saving}
                        className="px-4 py-2 border border-green-500 text-green-600 dark:text-green-400 rounded-lg hover:bg-green-50 dark:hover:bg-green-900/20 disabled:opacity-50 transition-colors text-sm font-medium"
                      >
                        Save as draft
                      </button>
                      <button
                        onClick={() => handleSave(true)}
                        disabled={saving}
                        className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
                      >
                        <Send className="w-4 h-4" /> {saving ? "Submitting…" : "Update & submit for approval"}
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleSave(false)}
                      disabled={saving}
                      className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors text-sm font-medium"
                    >
                      {saving ? "Saving…" : "Update Template"}
                    </button>
                  )
                ) : connStatus?.templateSyncReady ? (
                  <>
                    <button
                      onClick={() => handleSave(false)}
                      disabled={saving}
                      className="px-4 py-2 border border-green-500 text-green-600 dark:text-green-400 rounded-lg hover:bg-green-50 dark:hover:bg-green-900/20 disabled:opacity-50 transition-colors text-sm font-medium"
                    >
                      Save as draft
                    </button>
                    <button
                      onClick={() => handleSave(true)}
                      disabled={saving}
                      className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 text-sm font-medium"
                    >
                      <Send className="w-4 h-4" /> {saving ? "Submitting…" : "Create & submit for approval"}
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => handleSave(false)}
                    disabled={saving}
                    className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors text-sm font-medium"
                  >
                    {saving ? "Saving…" : "Create Template"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
