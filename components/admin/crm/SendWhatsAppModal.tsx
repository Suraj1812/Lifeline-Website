/**
 * SendWhatsAppModal Component
 * Modal for sending WhatsApp messages to leads
 * Opens WhatsApp Web/App with pre-filled message
 * Loads templates from Firestore (Phase 0 — no API integration yet)
 */
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { X, MessageSquare, Send, ExternalLink, AlertCircle, CheckCircle, Settings, RefreshCw } from "lucide-react";
import { firestoreLeadActivitiesApi } from "@/services/firestoreLeadActivities";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { firestoreWhatsAppTemplatesApi } from "@/services/firestoreWhatsAppTemplates";
import { sendWhatsApp } from "@/services/whatsappService";
import { replaceVariables } from "@/types/whatsappTemplate";
import type { WhatsAppTemplate } from "@/types/whatsappTemplate";
import type { Lead } from "@/types/lead";

interface SendWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  lead: Lead;
  userId: string;
  userName: string;
}

// Fallback hardcoded templates — used only when no Firestore templates exist
const FALLBACK_TEMPLATES = [
  {
    id: "welcome",
    name: "Welcome Message",
    message: `Hi {{firstName}}!

Thank you for your interest in Lifeline. We're excited to help you on your wellness journey.

I'm here to answer any questions you might have about our programs. When would be a good time for a quick call?

Best regards,
Lifeline Team`,
  },
  {
    id: "follow-up",
    name: "Follow-up",
    message: `Hi {{firstName}},

Just following up on our previous conversation. I wanted to check if you had any questions about our programs.

Let me know if there's anything I can help with!

Best,
Lifeline Team`,
  },
  {
    id: "consultation-reminder",
    name: "Consultation Reminder",
    message: `Hi {{firstName}}!

This is a friendly reminder about your upcoming consultation with Lifeline.

Looking forward to speaking with you!

Lifeline Team`,
  },
];

export default function SendWhatsAppModal({
  isOpen,
  onClose,
  onSuccess,
  lead,
  userId,
  userName,
}: SendWhatsAppModalProps) {
  const [firestoreTemplates, setFirestoreTemplates] = useState<WhatsAppTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [hasFirestoreTemplates, setHasFirestoreTemplates] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState("custom");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load Firestore templates on mount
  useEffect(() => {
    if (isOpen) {
      loadTemplates();
    }
  }, [isOpen]);

  const loadTemplates = async () => {
    try {
      setLoadingTemplates(true);
      const templates = await firestoreWhatsAppTemplatesApi.listActive();
      setFirestoreTemplates(templates);
      setHasFirestoreTemplates(templates.length > 0);
    } catch (err) {
      console.error("Error loading WhatsApp templates:", err);
      setHasFirestoreTemplates(false);
    } finally {
      setLoadingTemplates(false);
    }
  };

  // Template variable values from the lead
  const variableValues: Record<string, string> = {
    firstName: lead.firstName || "there",
    lastName: lead.lastName || "",
    email: lead.email,
    phone: lead.phone || "",
    programName: lead.programInterest || "our program",
  };

  // Format phone number for WhatsApp (remove spaces, dashes, parentheses)
  const formatPhoneForWhatsApp = (phone: string): string => {
    // Remove all non-numeric characters except +
    let cleaned = phone.replace(/[^\d+]/g, "");
    // If starts with +, keep it; otherwise assume it needs country code
    if (!cleaned.startsWith("+")) {
      // Assume US number if no country code
      if (cleaned.length === 10) {
        cleaned = "+1" + cleaned;
      }
    }
    return cleaned;
  };

  // Replace template variables using lead data
  const processTemplate = (text: string) => {
    return replaceVariables(text, variableValues);
  };

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplate(templateId);

    if (templateId === "custom") {
      setMessage("");
      return;
    }

    if (hasFirestoreTemplates) {
      // Use Firestore template
      const template = firestoreTemplates.find((t) => t.id === templateId);
      if (template) {
        setMessage(processTemplate(template.bodyText));
      }
    } else {
      // Fall back to hardcoded templates
      const template = FALLBACK_TEMPLATES.find((t) => t.id === templateId);
      if (template) {
        setMessage(processTemplate(template.message));
      }
    }
  };

  const handleSendWhatsApp = async () => {
    setError(null);

    if (!lead.phone) {
      setError("Lead does not have a phone number");
      return;
    }

    if (!message.trim()) {
      setError("Please enter a message");
      return;
    }

    const phone = lead.phone;

    try {
      setSending(true);

      // Try the real WhatsApp Business API first (free-form reply).
      const result = await sendWhatsApp({
        phone,
        leadId: lead.id,
        freeformMessage: message,
      });

      // Genuine failure (not a "not configured" fallback) → surface the error.
      if (!result.success && !result.fallbackToWaMe) {
        setError(result.error || "Failed to send WhatsApp message");
        return;
      }

      if (result.fallbackToWaMe) {
        // API not configured → open a wa.me deep link (legacy behavior) and log
        // the activity ourselves (no message is persisted server-side here).
        const formattedPhone = formatPhoneForWhatsApp(phone);
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/${formattedPhone.replace("+", "")}?text=${encodedMessage}`;

        await firestoreLeadActivitiesApi.logWhatsApp(
          lead.id,
          message,
          userId,
          userName
        );

        window.open(whatsappUrl, "_blank");
      }
      // On a real API send, the backend persists the message + logs the activity.

      // Update lead's last contacted timestamp (both paths)
      await firestoreLeadsApi.update(lead.id, {
        lastContactedAt: new Date().toISOString(),
        followUpCount: (lead.followUpCount || 0) + 1,
      });

      // Increment template usage if a Firestore template was used
      if (hasFirestoreTemplates && selectedTemplate !== "custom") {
        await firestoreWhatsAppTemplatesApi.incrementUsage(selectedTemplate);
      }

      // Reset and close
      setMessage("");
      setSelectedTemplate("custom");
      onSuccess();
      onClose();
    } catch (err) {
      console.error("Failed to send WhatsApp:", err);
      setError("Failed to process WhatsApp message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  const hasPhone = !!lead.phone;
  const hasOptIn = lead.whatsappOptIn;

  // Build template options for dropdown
  const templateOptions = hasFirestoreTemplates
    ? firestoreTemplates
    : FALLBACK_TEMPLATES;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border sticky top-0 bg-white dark:bg-dark-bgSecondary">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-green-500" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Send WhatsApp
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/admin/crm/whatsapp-templates"
              className="p-2 text-gray-400 hover:text-green-500 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg transition-colors"
              title="Manage WhatsApp Templates"
            >
              <Settings className="w-4 h-4" />
            </Link>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Opt-in status */}
          {hasOptIn ? (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
              <span className="text-sm text-green-700 dark:text-green-400">
                Lead has opted in to WhatsApp communication
              </span>
            </div>
          ) : (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-700 dark:text-amber-400">
                <p className="font-medium">WhatsApp opt-in not confirmed</p>
                <p className="mt-1">
                  Please ensure the lead has consented to receive WhatsApp messages before sending.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
              {error}
            </div>
          )}

          {!hasPhone ? (
            <div className="p-4 bg-gray-50 dark:bg-dark-bg rounded-lg text-center">
              <AlertCircle className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-gray-600 dark:text-gray-400">
                This lead doesn't have a phone number.
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
                Add a phone number to send WhatsApp messages.
              </p>
            </div>
          ) : (
            <>
              {/* To field */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  To
                </label>
                <div className="px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-gray-50 dark:bg-dark-bg text-gray-600 dark:text-gray-400 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-green-500" />
                  <span>{lead.firstName} {lead.lastName}</span>
                  <span className="text-gray-400">•</span>
                  <span>{lead.phone}</span>
                </div>
              </div>

              {/* Template selector */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Template
                </label>
                {loadingTemplates ? (
                  <div className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-gray-50 dark:bg-dark-bg text-gray-500 flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Loading templates...
                  </div>
                ) : (
                  <>
                    <select
                      value={selectedTemplate}
                      onChange={(e) => handleTemplateChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                        focus:outline-none focus:ring-2 focus:ring-green-500/50"
                    >
                      <option value="custom">Custom Message</option>
                      {templateOptions.map((template) => (
                        <option key={template.id} value={template.id}>
                          {"displayName" in template ? template.displayName : template.name}
                        </option>
                      ))}
                    </select>
                    {!hasFirestoreTemplates && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        Using default templates.{" "}
                        <Link
                          to="/admin/crm/whatsapp-templates"
                          className="text-green-500 hover:text-green-600 underline"
                        >
                          Create custom templates
                        </Link>
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Message */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Message
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={8}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-green-500/50 resize-none"
                  placeholder="Type your message..."
                />
                <p className={`text-xs mt-1 ${
                  message.length > 1024
                    ? "text-red-500"
                    : message.length > 920
                      ? "text-amber-500"
                      : "text-gray-500 dark:text-gray-400"
                }`}>
                  {message.length} / 1024 characters
                </p>
              </div>
            </>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSendWhatsApp}
              disabled={sending || !hasPhone || !message.trim()}
              className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg
                hover:bg-green-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              {sending ? "Opening..." : "Open WhatsApp"}
            </button>
          </div>

          <p className="text-xs text-center text-gray-500 dark:text-gray-400">
            This will open WhatsApp Web/App with your message pre-filled
          </p>
        </div>
      </div>
    </div>
  );
}
