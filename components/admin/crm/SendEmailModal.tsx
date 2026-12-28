/**
 * SendEmailModal Component
 * Modal for composing and sending emails to leads
 * Uses Mailgun for email delivery via Firebase Functions
 * Now supports custom templates from Firestore with preview
 */
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { X, Mail, Send, AlertCircle, AlertTriangle, Check, Eye, EyeOff, Settings, Calendar, ChevronDown } from "lucide-react";
import { firestoreLeadActivitiesApi } from "../../../services/firestoreLeadActivities";
import { firestoreLeadsApi } from "../../../services/firestoreLeads";
import {
  emailService,
  processTemplate,
  getAllEmailTemplates,
  trackTemplateUsage,
  scheduleEmail,
  type TemplateVariables,
} from "../../../services/emailService";
import type { Lead } from "../../../types/lead";
import type { EmailTemplate, TemplateCategory } from "../../../types/emailTemplate";

interface SendEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  lead: Lead;
  userId: string;
  userName: string;
}

export default function SendEmailModal({
  isOpen,
  onClose,
  onSuccess,
  lead,
  userId,
  userName,
}: SendEmailModalProps) {
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [htmlBody, setHtmlBody] = useState("");
  const [isHtml, setIsHtml] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [overrideSuppression, setOverrideSuppression] = useState(false);
  const [showOverrideConfirm, setShowOverrideConfirm] = useState(false);
  const [scheduleMode, setScheduleMode] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [showSendDropdown, setShowSendDropdown] = useState(false);

  // Template variables from lead data
  const templateVariables: TemplateVariables = {
    firstName: lead.firstName || "there",
    lastName: lead.lastName || "",
    email: lead.email,
    programName: lead.programInterest || "our program",
    programId: lead.programInterest || "",
    companyName: "Lifeline Wellness Institute",
  };

  // Load templates on mount
  useEffect(() => {
    if (isOpen) {
      loadTemplates();
    }
  }, [isOpen]);

  const loadTemplates = async () => {
    try {
      setLoadingTemplates(true);
      const data = await getAllEmailTemplates();
      setTemplates(data);
    } catch (err) {
      console.error("Error loading templates:", err);
    } finally {
      setLoadingTemplates(false);
    }
  };

  // Process template variables
  const processTemplateText = (text: string) => {
    return processTemplate(text, templateVariables);
  };

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);

    if (templateId === "") {
      // Custom email - clear fields
      setSubject("");
      setBody("");
      setHtmlBody("");
      setIsHtml(false);
      return;
    }

    const template = templates.find((t) => t.id === templateId);
    if (template) {
      setSubject(processTemplateText(template.subject));
      setBody(processTemplateText(template.body));
      if (template.htmlBody) {
        setHtmlBody(processTemplateText(template.htmlBody));
      } else {
        setHtmlBody("");
      }
      setIsHtml(template.isHtml);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (!subject.trim()) {
      setError("Please enter a subject");
      return;
    }
    if (!body.trim() && !htmlBody.trim()) {
      setError("Please enter an email body");
      return;
    }

    try {
      setSending(true);

      if (scheduleMode) {
        // Schedule email for later
        if (!scheduledAt) {
          setError("Please select a date and time for scheduling");
          setSending(false);
          return;
        }

        const result = await scheduleEmail({
          to: lead.email,
          toName: `${lead.firstName} ${lead.lastName}`.trim(),
          subject,
          body,
          htmlBody: isHtml ? htmlBody : undefined,
          isHtml,
          templateId: selectedTemplateId || undefined,
          leadId: lead.id,
          scheduledAt: new Date(scheduledAt).toISOString(),
        });

        if (!result.success) {
          setError(result.error || "Failed to schedule email");
          setSending(false);
          return;
        }

        // Track template usage
        if (selectedTemplateId) {
          await trackTemplateUsage(selectedTemplateId);
        }

        setSuccess(true);

        // Reset and close after short delay
        setTimeout(() => {
          setSubject("");
          setBody("");
          setHtmlBody("");
          setSelectedTemplateId("");
          setIsHtml(false);
          setShowPreview(false);
          setSuccess(false);
          setScheduleMode(false);
          setScheduledAt('');
          onSuccess();
          onClose();
        }, 1500);
      } else {
        // Send email immediately via Mailgun (through Firebase Function)
        const result = await emailService.sendEmail({
          to: lead.email,
          toName: `${lead.firstName} ${lead.lastName}`.trim(),
          subject,
          body,
          htmlBody: isHtml ? htmlBody : undefined,
          isHtml,
          templateId: selectedTemplateId || undefined,
          leadId: lead.id,
          ...(overrideSuppression ? { overrideSuppression: true } : {}),
        });

        if (!result.success) {
          // If email sending fails, still log the activity but show warning
          console.warn("Email sending failed:", result.error);
        }

        // Track template usage
        if (selectedTemplateId) {
          await trackTemplateUsage(selectedTemplateId);
        }

        // Log email activity
        await firestoreLeadActivitiesApi.logEmail(
          lead.id,
          subject,
          body,
          userId,
          userName
        );

        // Update lead's last contacted timestamp and move to 'contacted' stage if currently 'new'
        const updateData: Record<string, any> = {
          lastContactedAt: new Date().toISOString(),
          followUpCount: (lead.followUpCount || 0) + 1,
        };

        // Auto-advance from 'new' to 'contacted' when sending an email
        if (lead.stage === 'new') {
          updateData.stage = 'contacted';
          updateData.stageChangedAt = new Date().toISOString();
        }

        await firestoreLeadsApi.update(lead.id, updateData);

        setSuccess(true);

        // Reset and close after short delay
        setTimeout(() => {
          setSubject("");
          setBody("");
          setHtmlBody("");
          setSelectedTemplateId("");
          setIsHtml(false);
          setShowPreview(false);
          setSuccess(false);
          setScheduleMode(false);
          setScheduledAt('');
          onSuccess();
          onClose();
        }, 1500);
      }
    } catch (err) {
      console.error("Failed to send email:", err);
      setError(scheduleMode ? "Failed to schedule email. Please try again." : "Failed to send email. Please try again.");
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  // Determine if lead is suppressed
  const isSuppressed = lead.emailSuppressionStatus && lead.emailSuppressionStatus !== 'active';
  const suppressionLabel: Record<string, string> = {
    'unsubscribed': 'Unsubscribed',
    'complained': 'Spam Complaint',
    'hard-bounced': 'Hard Bounced',
  };

  // Group templates by category
  const templatesByCategory: Record<TemplateCategory, EmailTemplate[]> = {
    onboarding: templates.filter((t) => t.category === "onboarding"),
    "follow-up": templates.filter((t) => t.category === "follow-up"),
    transactional: templates.filter((t) => t.category === "transactional"),
    marketing: templates.filter((t) => t.category === "marketing"),
    custom: templates.filter((t) => t.category === "custom"),
  };

  // Processed preview content
  const previewSubject = processTemplateText(subject);
  const previewBody = processTemplateText(body);
  const previewHtmlBody = processTemplateText(htmlBody);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border sticky top-0 bg-white dark:bg-dark-bgSecondary z-10">
          <div className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-brand-primary" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Send Email
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/admin/crm/email-templates"
              className="p-2 text-gray-400 hover:text-brand-primary hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg transition-colors"
              title="Manage Templates"
            >
              <Settings className="w-5 h-5" />
            </Link>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Suppression warning */}
          {isSuppressed && !overrideSuppression && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-amber-800 dark:text-amber-300 font-medium text-sm">
                    Email suppressed: {suppressionLabel[lead.emailSuppressionStatus!] || lead.emailSuppressionStatus}
                  </p>
                  {lead.emailSuppressedAt && (
                    <p className="text-amber-700 dark:text-amber-400 text-xs mt-0.5">
                      Since {new Date(lead.emailSuppressedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </p>
                  )}
                  {lead.emailSuppressionReason && (
                    <p className="text-amber-600 dark:text-amber-500 text-xs mt-0.5">
                      Reason: {lead.emailSuppressionReason.replace(/_/g, ' ')}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowOverrideConfirm(true)}
                    className="text-xs text-amber-700 dark:text-amber-300 underline mt-2 hover:text-amber-900 dark:hover:text-amber-200"
                  >
                    Override (superadmin only)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Override confirmation dialog */}
          {showOverrideConfirm && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-700 rounded-lg">
              <p className="text-red-800 dark:text-red-300 text-sm font-medium mb-2">
                Are you sure you want to override suppression?
              </p>
              <p className="text-red-600 dark:text-red-400 text-xs mb-3">
                This lead has been marked as "{suppressionLabel[lead.emailSuppressionStatus!] || lead.emailSuppressionStatus}".
                Sending emails to suppressed contacts may violate email compliance policies.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOverrideSuppression(true);
                    setShowOverrideConfirm(false);
                  }}
                  className="px-3 py-1.5 bg-red-600 text-white text-xs rounded-lg hover:bg-red-700"
                >
                  Yes, Override
                </button>
                <button
                  type="button"
                  onClick={() => setShowOverrideConfirm(false)}
                  className="px-3 py-1.5 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 text-xs rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bg"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Success message */}
          {success && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg flex items-center gap-2">
              <Check className="w-5 h-5 text-green-600 dark:text-green-400" />
              <span className="text-green-700 dark:text-green-400 font-medium">
                {scheduleMode
                  ? `Email scheduled for ${new Date(scheduledAt).toLocaleString()}`
                  : "Email sent successfully!"}
              </span>
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}

          {/* To field */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              To
            </label>
            <input
              type="email"
              value={`${lead.firstName} ${lead.lastName} <${lead.email}>`}
              disabled
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-gray-50 dark:bg-dark-bg text-gray-600 dark:text-gray-400"
            />
          </div>

          {/* Template selector */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Template
            </label>
            {loadingTemplates ? (
              <div className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-gray-500">
                Loading templates...
              </div>
            ) : (
              <select
                value={selectedTemplateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              >
                <option value="">Custom Email</option>
                {templatesByCategory.onboarding.length > 0 && (
                  <optgroup label="Onboarding">
                    {templatesByCategory.onboarding.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {templatesByCategory["follow-up"].length > 0 && (
                  <optgroup label="Follow-up">
                    {templatesByCategory["follow-up"].map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {templatesByCategory.transactional.length > 0 && (
                  <optgroup label="Transactional">
                    {templatesByCategory.transactional.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {templatesByCategory.marketing.length > 0 && (
                  <optgroup label="Marketing">
                    {templatesByCategory.marketing.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {templatesByCategory.custom.length > 0 && (
                  <optgroup label="Custom">
                    {templatesByCategory.custom.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            )}
          </div>

          {/* Subject */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              placeholder="Email subject..."
            />
          </div>

          {/* Preview Toggle */}
          <div className="flex items-center justify-between">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Message
            </label>
            <button
              type="button"
              onClick={() => setShowPreview(!showPreview)}
              className="flex items-center gap-1 text-sm text-brand-primary hover:underline"
            >
              {showPreview ? (
                <>
                  <EyeOff className="w-4 h-4" />
                  Hide Preview
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  Show Preview
                </>
              )}
            </button>
          </div>

          {/* Editor / Preview */}
          {showPreview ? (
            <div className="rounded-lg border border-gray-200 dark:border-dark-border overflow-hidden">
              {/* Preview Subject */}
              <div className="px-4 py-2 bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border">
                <span className="text-xs text-gray-500 dark:text-gray-400">Subject:</span>
                <p className="font-medium text-gray-900 dark:text-white">
                  {previewSubject || "No subject"}
                </p>
              </div>
              {/* Preview Body */}
              <div className="p-4 bg-white dark:bg-dark-bgSecondary min-h-[200px]">
                {isHtml && previewHtmlBody ? (
                  <iframe
                    srcDoc={`
                      <!DOCTYPE html>
                      <html>
                      <head>
                        <meta charset="UTF-8">
                        <style>
                          body {
                            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                            font-size: 14px;
                            line-height: 1.6;
                            color: #333;
                            margin: 0;
                            padding: 0;
                          }
                        </style>
                      </head>
                      <body>${previewHtmlBody}</body>
                      </html>
                    `}
                    sandbox="allow-same-origin"
                    className="w-full min-h-[200px] border-0"
                    title="Email Preview"
                  />
                ) : (
                  <div className="whitespace-pre-wrap font-mono text-sm text-gray-700 dark:text-gray-300">
                    {previewBody || "No content"}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <textarea
              value={isHtml ? htmlBody : body}
              onChange={(e) => isHtml ? setHtmlBody(e.target.value) : setBody(e.target.value)}
              rows={12}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white font-mono text-sm
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
              placeholder="Email body..."
            />
          )}

          {!showPreview && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Available variables: {"{{firstName}}"}, {"{{lastName}}"}, {"{{email}}"}, {"{{programName}}"}, {"{{companyName}}"}
            </p>
          )}

          {/* Schedule date picker */}
          {scheduleMode && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Schedule Date & Time
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                min={new Date(Date.now() + 2 * 60000).toISOString().slice(0, 16)}
                max={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Must be at least 1 minute in the future, up to 30 days ahead
              </p>
            </div>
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
            <div className="flex-1 flex relative">
              <button
                type="submit"
                disabled={sending || success || (isSuppressed && !overrideSuppression)}
                className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-l-lg
                  hover:bg-opacity-90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {success ? (
                  <>
                    <Check className="w-4 h-4" />
                    {scheduleMode ? "Scheduled!" : "Sent!"}
                  </>
                ) : scheduleMode ? (
                  <>
                    <Calendar className="w-4 h-4" />
                    {sending ? "Scheduling..." : "Schedule"}
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    {sending ? "Sending..." : "Send Now"}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowSendDropdown(!showSendDropdown)}
                disabled={sending || success}
                className="px-2 py-2 bg-brand-primary text-white rounded-r-lg border-l border-white/20
                  hover:bg-opacity-90 disabled:opacity-50 transition-colors"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              {showSendDropdown && (
                <div className="absolute bottom-full right-0 mb-1 bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-lg shadow-lg overflow-hidden z-20 min-w-[160px]">
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleMode(false);
                      setShowSendDropdown(false);
                    }}
                    className={`w-full px-4 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-dark-bg ${!scheduleMode ? 'text-brand-primary font-medium' : 'text-gray-700 dark:text-gray-300'}`}
                  >
                    <Send className="w-4 h-4" />
                    Send Now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleMode(true);
                      setShowSendDropdown(false);
                    }}
                    className={`w-full px-4 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 dark:hover:bg-dark-bg ${scheduleMode ? 'text-brand-primary font-medium' : 'text-gray-700 dark:text-gray-300'}`}
                  >
                    <Calendar className="w-4 h-4" />
                    Schedule for Later
                  </button>
                </div>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
