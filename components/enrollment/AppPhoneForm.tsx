import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { enrollmentApi, ApiError } from "@/services/api";
import { useToast } from "@/contexts/ToastContext";
import { normalizeAppPhone } from "@/utils/appPhone";

interface Props {
  enrollmentId: string;
  sessionId: string;
  role: "buyer" | "partner";
  /** The other person's E.164 number: the two numbers must differ. */
  otherPhoneE164?: string;
  onSaved: (maskedPhone: string) => void;
  onCancel: () => void;
}

/** Inline "Enter the mobile you'll use in the app" form for the activation card. */
export default function AppPhoneForm({ enrollmentId, sessionId, role, otherPhoneE164, onSaved, onCancel }: Props) {
  const toast = useToast();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputId = `app-phone-${role}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = normalizeAppPhone(value);
    if (!phone) {
      setError("Enter a valid US mobile number, like (555) 123-4567.");
      return;
    }
    if (otherPhoneE164 && phone === otherPhoneE164) {
      setError(role === "partner" ? "This is the same number as yours. Use a different one." : "This is the same number as your partner's. Use a different one.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await enrollmentApi.updateAppPhone(enrollmentId, { sessionId, role, phone });
      onSaved(res.maskedPhone);
    } catch (err) {
      const code = err instanceof ApiError ? (err.data?.code as string | undefined) : undefined;
      const contact = "Please contact your Care Partner to change this number";
      if (code === "ATTACH_RUNNING" || code === "CHANGED_CONCURRENTLY") {
        toast.warning("Still setting up", "We're still setting up — try again in a minute.");
      } else if (code === "ALREADY_CHANGED" || code === "WINDOW_CLOSED" || code === "ALREADY_SIGNED_IN") {
        toast.error("This number can't be changed here", contact);
      } else if (code === "INVALID_PHONE") {
        setError("Enter a valid US mobile number, like (555) 123-4567.");
      } else if (code === "PHONE_SAME_AS_PARTNER" || code === "PHONE_SAME_AS_BUYER") {
        setError("The buyer and partner need different numbers.");
      } else if (code === "SAME_PHONE") {
        setError("That is already the number on file.");
      } else if (code === "TEST_MODE") {
        toast.info("Test mode", "Numbers can't be changed in test mode.");
      } else if (code === "SESSION_MISMATCH" || code === "NOT_AUTHORIZED" || code === "SESSION_REQUIRED") {
        toast.error("Couldn't verify your purchase", "Reload this page from your payment confirmation link and try again.");
      } else if (code === "ENROLLMENT_NOT_ACTIVE" || code === "NO_ATTACH" || code === "SUPERSEDED" || code === "NOT_FOUND" || code === "NO_PARTNER" || code === "INVALID_ROLE") {
        toast.error("This number can't be changed here", contact);
      } else {
        toast.error("Couldn't save the number", "Please try again in a moment.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-3 text-left" noValidate>
      <label htmlFor={inputId} className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1">
        Enter the mobile you'll use in the app
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id={inputId}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="(555) 123-4567"
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-err` : undefined}
          className="flex-1 min-w-0 px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-primary text-white font-semibold text-sm disabled:opacity-60"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Save
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="px-4 py-2.5 rounded-lg text-sm font-medium text-brand-textLight dark:text-dark-textLight hover:underline"
          >
            Cancel
          </button>
        </div>
      </div>
      {error && (
        <p id={`${inputId}-err`} role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </form>
  );
}
