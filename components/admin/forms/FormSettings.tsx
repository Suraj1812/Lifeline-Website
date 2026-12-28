import { X } from "lucide-react";
import { useState } from "react";
import type { FormSettings as FormSettingsType, FormTheme } from "../../../types/form";

interface FormSettingsProps {
  settings: FormSettingsType;
  theme: FormTheme;
  onSettingsChange: (settings: FormSettingsType) => void;
  onThemeChange: (theme: FormTheme) => void;
}

export default function FormSettings({ settings, theme, onSettingsChange, onThemeChange }: FormSettingsProps) {
  const [emailInput, setEmailInput] = useState("");

  const addEmail = () => {
    const email = emailInput.trim();
    if (email && !settings.notificationEmails.includes(email)) {
      onSettingsChange({ ...settings, notificationEmails: [...settings.notificationEmails, email] });
      setEmailInput("");
    }
  };

  const removeEmail = (email: string) => {
    onSettingsChange({ ...settings, notificationEmails: settings.notificationEmails.filter(e => e !== email) });
  };

  const inputClasses = "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary/50";

  return (
    <div className="space-y-6">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Form Settings</h3>

      {/* Submit button text */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Submit Button Text</label>
        <input
          type="text"
          value={settings.submitButtonText}
          onChange={e => onSettingsChange({ ...settings, submitButtonText: e.target.value })}
          className={inputClasses}
        />
      </div>

      {/* Success message */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Success Message</label>
        <textarea
          value={settings.successMessage}
          onChange={e => onSettingsChange({ ...settings, successMessage: e.target.value })}
          rows={2}
          className={`${inputClasses} resize-none`}
        />
      </div>

      {/* Redirect URL */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Redirect URL (optional)</label>
        <input
          type="url"
          value={settings.successRedirectUrl || ""}
          onChange={e => onSettingsChange({ ...settings, successRedirectUrl: e.target.value || undefined })}
          placeholder="https://..."
          className={inputClasses}
        />
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Redirect after submission instead of showing success message</p>
      </div>

      {/* Toggles */}
      <div className="space-y-3">
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.allowMultipleSubmissions}
            onChange={e => onSettingsChange({ ...settings, allowMultipleSubmissions: e.target.checked })}
            className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
          />
          <span className="text-sm text-gray-700 dark:text-gray-300">Allow multiple submissions</span>
        </label>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.enableCaptcha}
            onChange={e => onSettingsChange({ ...settings, enableCaptcha: e.target.checked })}
            className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
          />
          <span className="text-sm text-gray-700 dark:text-gray-300">Enable anti-spam (honeypot)</span>
        </label>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.autoCreateLead}
            onChange={e => onSettingsChange({ ...settings, autoCreateLead: e.target.checked })}
            className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
          />
          <span className="text-sm text-gray-700 dark:text-gray-300">Auto-create CRM lead from submission</span>
        </label>
      </div>

      {/* Lead source */}
      {settings.autoCreateLead && (
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Lead Source</label>
          <input
            type="text"
            value={settings.leadSource || ""}
            onChange={e => onSettingsChange({ ...settings, leadSource: e.target.value || undefined })}
            placeholder="e.g. contact-form"
            className={inputClasses}
          />
        </div>
      )}

      {/* Rate limiting */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Max Submissions per IP (per hour)</label>
        <input
          type="number"
          value={settings.maxSubmissionsPerIp ?? ""}
          onChange={e => onSettingsChange({ ...settings, maxSubmissionsPerIp: e.target.value ? Number(e.target.value) : undefined })}
          placeholder="Leave empty for unlimited"
          className={inputClasses}
          min={1}
        />
      </div>

      {/* Notification emails */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Notification Emails</label>
        <div className="flex gap-2">
          <input
            type="email"
            value={emailInput}
            onChange={e => setEmailInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addEmail())}
            placeholder="email@example.com"
            className={`flex-1 ${inputClasses}`}
          />
          <button onClick={addEmail} className="px-3 py-2 bg-brand-primary text-white rounded-lg text-sm font-medium hover:bg-opacity-90">
            Add
          </button>
        </div>
        {settings.notificationEmails.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {settings.notificationEmails.map(email => (
              <span key={email} className="inline-flex items-center gap-1 px-2 py-0.5 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 text-xs rounded-full">
                {email}
                <button onClick={() => removeEmail(email)} className="hover:text-red-500"><X className="w-3 h-3" /></button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Theme */}
      <div className="pt-4 border-t border-gray-200 dark:border-dark-border space-y-4">
        <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Layout</h4>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Form Layout</label>
          <select
            value={theme.layout}
            onChange={e => onThemeChange({ ...theme, layout: e.target.value as FormTheme['layout'] })}
            className={inputClasses}
          >
            <option value="single-column">Single Column</option>
            <option value="two-column">Two Column</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Label Position</label>
          <select
            value={theme.labelPosition}
            onChange={e => onThemeChange({ ...theme, labelPosition: e.target.value as FormTheme['labelPosition'] })}
            className={inputClasses}
          >
            <option value="top">Top</option>
            <option value="left">Left</option>
            <option value="hidden">Hidden (placeholder only)</option>
          </select>
        </div>
      </div>
    </div>
  );
}
