/**
 * BulkSMSModal Component
 * UI for sending SMS to multiple leads
 * Note: SMS provider integration is a placeholder for future implementation
 */
import { useState } from "react";
import { X, MessageSquare, Send, AlertCircle, Users, Phone, AlertTriangle } from "lucide-react";
import { firestoreLeadActivitiesApi } from "../../../services/firestoreLeadActivities";
import type { Lead } from "../../../types/lead";
import BulkActionProgress from "./BulkActionProgress";

interface BulkSMSModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  leads: Lead[];
  userId: string;
  userName: string;
}

// SMS templates
const SMS_TEMPLATES = [
  {
    id: "follow-up",
    name: "Follow-up",
    message: "Hi {{firstName}}, this is {{senderName}} from Lifeline. I wanted to follow up on your interest in our programs. Would you be available for a quick call today?",
  },
  {
    id: "reminder",
    name: "Consultation Reminder",
    message: "Hi {{firstName}}, just a friendly reminder about your consultation with Lifeline Wellness Institute. Looking forward to speaking with you!",
  },
  {
    id: "thank-you",
    name: "Thank You",
    message: "Hi {{firstName}}, thank you for your interest in Lifeline. We've received your inquiry and will be in touch soon. Reply STOP to opt out.",
  },
];

export default function BulkSMSModal({
  isOpen,
  onClose,
  onSuccess,
  leads,
  userId,
  userName,
}: BulkSMSModalProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Progress state
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState({
    total: 0,
    processed: 0,
    success: 0,
    failed: 0,
    errors: [] as Array<{ id: string; error: string }>,
    status: 'processing' as 'processing' | 'complete' | 'error',
  });

  // Filter leads with phone numbers
  const leadsWithPhone = leads.filter((lead) => lead.phone && lead.phone.trim());
  const leadsWithoutPhone = leads.length - leadsWithPhone.length;

  // Process message for a lead
  const processMessage = (msg: string, lead: Lead): string => {
    return msg
      .replace(/\{\{firstName\}\}/g, lead.firstName || "there")
      .replace(/\{\{lastName\}\}/g, lead.lastName || "")
      .replace(/\{\{senderName\}\}/g, userName || "Lifeline Team");
  };

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const template = SMS_TEMPLATES.find((t) => t.id === templateId);
    if (template) {
      setMessage(template.message);
    }
  };

  const handleSend = async () => {
    setError(null);

    if (!message.trim()) {
      setError("Please enter a message");
      return;
    }

    if (leadsWithPhone.length === 0) {
      setError("No selected leads have phone numbers");
      return;
    }

    // Confirm for large selections
    if (leadsWithPhone.length > 50) {
      if (!window.confirm(`Are you sure you want to send SMS to ${leadsWithPhone.length} leads?`)) {
        return;
      }
    }

    try {
      setSending(true);
      setProgress({
        total: leadsWithPhone.length,
        processed: 0,
        success: 0,
        failed: 0,
        errors: [],
        status: 'processing',
      });

      const errors: Array<{ id: string; error: string }> = [];
      let successCount = 0;
      let failedCount = 0;

      for (let i = 0; i < leadsWithPhone.length; i++) {
        const lead = leadsWithPhone[i];

        try {
          const processedMessage = processMessage(message, lead);

          // TODO: Integrate with SMS provider (Twilio, MSG91, etc.)
          // For now, we just log the activity as if SMS was sent
          // const smsResult = await smsService.send(lead.phone, processedMessage);

          // Log activity
          await firestoreLeadActivitiesApi.logSMS(
            lead.id,
            processedMessage,
            userId,
            userName
          );

          successCount++;
        } catch (err: any) {
          failedCount++;
          errors.push({
            id: lead.id,
            error: `${lead.phone}: ${err.message || "Unknown error"}`,
          });
        }

        setProgress({
          total: leadsWithPhone.length,
          processed: i + 1,
          success: successCount,
          failed: failedCount,
          errors,
          status: 'processing',
        });

        // Small delay between operations
        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      setProgress((prev) => ({
        ...prev,
        status: failedCount > 0 ? 'error' : 'complete',
      }));

      if (successCount > 0) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || "Failed to send SMS");
      setProgress((prev) => ({ ...prev, status: 'error' }));
    }
  };

  const handleProgressClose = () => {
    setSending(false);
    setProgress({
      total: 0,
      processed: 0,
      success: 0,
      failed: 0,
      errors: [],
      status: 'processing',
    });
    if (progress.success > 0) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const charCount = message.length;
  const smsCount = Math.ceil(charCount / 160) || 1;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-brand-primary" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Send Bulk SMS
              </h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <div className="p-4 space-y-4">
            {/* Provider notice */}
            <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-amber-700 dark:text-amber-400">
                <p className="font-medium">SMS Provider Not Configured</p>
                <p>SMS messages will be logged but not actually sent. Configure Twilio or MSG91 to enable sending.</p>
              </div>
            </div>

            {/* Recipients count */}
            <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <Phone className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span className="text-sm text-blue-700 dark:text-blue-400">
                <strong>{leadsWithPhone.length}</strong> lead{leadsWithPhone.length > 1 ? 's' : ''} with phone numbers
                {leadsWithoutPhone > 0 && (
                  <span className="text-gray-500 ml-1">
                    ({leadsWithoutPhone} without phone will be skipped)
                  </span>
                )}
              </span>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            {/* Template selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Template
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              >
                <option value="">Custom Message</option>
                {SMS_TEMPLATES.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Message */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Message
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
                placeholder="Your SMS message..."
              />
              <div className="flex justify-between mt-1 text-xs text-gray-500 dark:text-gray-400">
                <span>Variables: {"{{firstName}}"}, {"{{lastName}}"}, {"{{senderName}}"}</span>
                <span>
                  {charCount} chars ({smsCount} SMS)
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <button
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                  text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSend}
                disabled={sending || leadsWithPhone.length === 0}
                className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg
                  hover:bg-opacity-90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                Send to {leadsWithPhone.length} Lead{leadsWithPhone.length > 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Progress modal */}
      <BulkActionProgress
        isOpen={sending}
        title="Sending SMS"
        total={progress.total}
        processed={progress.processed}
        success={progress.success}
        failed={progress.failed}
        status={progress.status}
        errors={progress.errors}
        onClose={handleProgressClose}
      />
    </>
  );
}
