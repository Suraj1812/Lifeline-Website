import React, { useState, useEffect, useRef } from "react";
import {
  Mail,
  ChevronDown,
  ChevronRight,
  Save,
  Loader,
  RotateCcw,
  Eye,
  EyeOff,
  CheckCircle,
  AlertCircle,
  Copy,
} from "lucide-react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/services/firebase";
import { useAuth } from "@/contexts/AuthContext";
import {
  DEFAULT_ORDER_EMAILS,
  ORDER_EMAIL_LABELS,
  ORDER_EMAIL_VARIABLES,
  type OrderEmailType,
  type OrderEmailTemplate,
} from "@/constants/defaultOrderEmails";

const isStagingMode = import.meta.env.VITE_STAGING_MODE === "true";
const SETTINGS_PATH = isStagingMode ? "staging_settings" : "settings";

const EMAIL_TYPES: OrderEmailType[] = [
  "order_confirmation",
  "shipping_notification",
  "order_cancelled",
  "undo_cancel_apology",
  "order_delivered",
  "order_handed_over",
  "partial_shipment_notification",
  "order_modified",
  "kit_shipped",
  "additional_payment_required",
  "additional_payment_received",
];

const SAMPLE_DATA: Record<string, string> = {
  "{{customerName}}": "Jane Doe",
  "{{orderNumber}}": "LL-ABC123-XY",
  "{{orderItems}}": `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;">Wellness Tea - Green</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;">x2</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">$29.98</td></tr>
<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;">Yoga Mat - Purple</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;">x1</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">$45.00</td></tr>`,
  "{{subtotal}}": "74.98",
  "{{discountLine}}": '<p style="margin:4px 0;">Discount (THANKS10): -$7.50</p>',
  "{{tax}}": "6.19",
  "{{shippingCost}}": '<p style="margin:4px 0;">Shipping: $5.99</p>',
  "{{orderTotal}}": "87.16",
  "{{trackingNumber}}": '<p style="margin:16px 0;"><strong>Tracking Number:</strong> 1Z999AA10123456784</p>',
  "{{trackingUrl}}": "https://example.com/track/1Z999AA10123456784",
  "{{cancellationReason}}": "Item out of stock",
  "{{shippingAddress}}": '<p style="margin:12px 0;"><strong>Shipping to:</strong> 123 Main St, Knoxville, TN 37901</p>',
  "{{siteUrl}}": "https://atlifeline.org",
  "{{accountUrl}}": "https://atlifeline.org/account/orders",
  "{{confirmationMessage}}": "Thank you for your order! We've received your payment and your order is being processed.",
  "{{carrierName}}": "FedEx",
  "{{shipDate}}": "2024-01-15",
  "{{programName}}": "DIY Wellness Program",
  "{{editReason}}": "Customer requested item swap",
  "{{changeSummary}}": '<p style="margin:4px 0;color:#4b5563;">Removed: Wellness Tea (x2)</p><p style="margin:4px 0;color:#4b5563;">Added: Herbal Blend (x1)</p>',
  "{{previousTotal}}": "74.98",
  "{{newTotal}}": "52.50",
  "{{amountPaid}}": "74.98",
  "{{balanceDue}}": "12.50",
  "{{paymentLink}}": "https://checkout.stripe.com/example",
};

export default function OrderEmailTemplateEditor() {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<Record<string, OrderEmailTemplate>>({});
  const [expandedType, setExpandedType] = useState<OrderEmailType | null>(null);
  const [previewType, setPreviewType] = useState<OrderEmailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const docRef = doc(db, SETTINGS_PATH, "order_emails");
      const docSnap = await getDoc(docRef);

      const loaded: Record<string, OrderEmailTemplate> = {};
      for (const type of EMAIL_TYPES) {
        if (docSnap.exists() && docSnap.data()?.templates?.[type]) {
          loaded[type] = docSnap.data().templates[type];
        } else {
          loaded[type] = { ...DEFAULT_ORDER_EMAILS[type] };
        }
      }
      setTemplates(loaded);
    } catch (err) {
      console.error("Failed to load email templates:", err);
      // Use defaults
      const defaults: Record<string, OrderEmailTemplate> = {};
      for (const type of EMAIL_TYPES) {
        defaults[type] = { ...DEFAULT_ORDER_EMAILS[type] };
      }
      setTemplates(defaults);
    } finally {
      setLoading(false);
    }
  };

  const saveTemplate = async (type: OrderEmailType) => {
    try {
      setSaving(type);
      setError(null);
      setSuccess(null);

      const docRef = doc(db, SETTINGS_PATH, "order_emails");
      const docSnap = await getDoc(docRef);
      const existingData = docSnap.exists() ? docSnap.data() : {};

      await setDoc(docRef, {
        ...existingData,
        templates: {
          ...(existingData.templates || {}),
          [type]: templates[type],
        },
        updatedAt: new Date().toISOString(),
        updatedBy: user?.uid,
      });

      setSuccess(`${ORDER_EMAIL_LABELS[type]} template saved!`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error("Failed to save template:", err);
      setError("Failed to save template. Please try again.");
    } finally {
      setSaving(null);
    }
  };

  const resetTemplate = (type: OrderEmailType) => {
    setTemplates((prev) => ({
      ...prev,
      [type]: { ...DEFAULT_ORDER_EMAILS[type] },
    }));
  };

  const updateTemplate = (type: OrderEmailType, field: keyof OrderEmailTemplate, value: string | boolean) => {
    setTemplates((prev) => ({
      ...prev,
      [type]: { ...prev[type], [field]: value },
    }));
  };

  const getPreviewHtml = (type: OrderEmailType): string => {
    let html = templates[type]?.htmlBody || "";
    for (const [key, value] of Object.entries(SAMPLE_DATA)) {
      html = html.split(key).join(value);
    }
    return html;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader className="w-6 h-6 text-brand-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Mail className="w-5 h-5 text-brand-primary" />
          Order Email Templates
        </h2>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Customize the emails sent to customers for order events. Use {"{{variables}}"} for dynamic content.
      </p>

      {success && (
        <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-green-600 dark:text-green-400 text-sm">
          <CheckCircle className="w-4 h-4" />
          {success}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      <div className="space-y-3">
        {EMAIL_TYPES.map((type) => {
          const template = templates[type];
          if (!template) return null;
          const isExpanded = expandedType === type;
          const isPreviewing = previewType === type;

          return (
            <div
              key={type}
              className="border border-gray-200 dark:border-dark-border rounded-lg overflow-hidden"
            >
              {/* Header */}
              <button
                onClick={() => setExpandedType(isExpanded ? null : type)}
                className="w-full flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  )}
                  <span className="font-medium text-gray-900 dark:text-white">
                    {ORDER_EMAIL_LABELS[type]}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      template.isActive
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                    }`}
                  >
                    {template.isActive ? "Active" : "Disabled"}
                  </span>
                </div>
              </button>

              {/* Expanded content */}
              {isExpanded && (
                <div className="border-t border-gray-200 dark:border-dark-border p-4 space-y-4">
                  {/* Active toggle */}
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Send this email
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        When disabled, this email won't be sent to customers
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateTemplate(type, "isActive", !template.isActive)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        template.isActive ? "bg-brand-primary" : "bg-gray-200 dark:bg-gray-600"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          template.isActive ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Subject */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Subject Line
                    </label>
                    <input
                      type="text"
                      value={template.subject}
                      onChange={(e) => updateTemplate(type, "subject", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                               bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                               focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>

                  {/* Variables */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Available Variables
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ORDER_EMAIL_VARIABLES.map((v) => (
                        <VariableChip key={v.key} variable={v.key} description={v.description} />
                      ))}
                    </div>
                  </div>

                  {/* HTML Body */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        HTML Body
                      </label>
                      <button
                        onClick={() => setPreviewType(isPreviewing ? null : type)}
                        className="flex items-center gap-1 text-xs text-brand-primary hover:underline"
                      >
                        {isPreviewing ? (
                          <>
                            <EyeOff className="w-3 h-3" /> Hide Preview
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3" /> Preview
                          </>
                        )}
                      </button>
                    </div>
                    <textarea
                      value={template.htmlBody}
                      onChange={(e) => updateTemplate(type, "htmlBody", e.target.value)}
                      rows={12}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                               bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-xs
                               font-mono leading-relaxed
                               focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>

                  {/* Preview */}
                  {isPreviewing && (
                    <div>
                      <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Live Preview (with sample data)
                      </p>
                      <div className="border border-gray-200 dark:border-dark-border rounded-lg overflow-hidden bg-white">
                        <iframe
                          srcDoc={getPreviewHtml(type)}
                          title="Email Preview"
                          className="w-full h-96 border-0"
                          sandbox=""
                        />
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-2 border-t border-gray-100 dark:border-dark-border">
                    <button
                      onClick={() => saveTemplate(type)}
                      disabled={saving === type}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-primary text-white text-sm rounded-lg
                               hover:bg-opacity-90 disabled:opacity-50 transition-all"
                    >
                      {saving === type ? (
                        <>
                          <Loader className="w-3.5 h-3.5 animate-spin" /> Saving...
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" /> Save Template
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => resetTemplate(type)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-gray-600 dark:text-gray-400 text-sm rounded-lg
                               border border-gray-200 dark:border-dark-border
                               hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset to Default
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function VariableChip({ variable, description }: { variable: string; description: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(variable);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      onClick={handleCopy}
      title={`${description} — Click to copy`}
      className="flex items-center gap-1 px-2 py-0.5 text-xs font-mono rounded
               bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400
               border border-blue-200 dark:border-blue-800
               hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
    >
      {copied ? <CheckCircle className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {variable}
    </button>
  );
}
