import React, { useState } from "react";
import { motion } from "framer-motion";
import { Megaphone, Loader2, Check } from "lucide-react";
import { HEAR_ABOUT_US_OPTIONS } from "@/constants/hearAboutUs";
import { attributionApi } from "@/services/api";

interface Props {
  /** Which authoritative doc backs this answer. */
  kind: "enrollment" | "booking";
  /** The enrollment id or booking id already present in the success URL / loaded doc. */
  id: string;
  /** When true the answer already exists (from a prior submit) — render nothing. */
  alreadyAnswered?: boolean;
  /**
   * Called once the step is done — on successful submit OR when the user chooses to continue
   * past an error. The parent uses this to lift the "required" gate. Never traps a paid customer.
   */
  onComplete: () => void;
  /**
   * Light-only, non-blocking variant for the KYH success page: "(optional)" in the heading, a
   * "Submit" button, and "Thanks!" after the answer instead of vanishing. Default false keeps the
   * enrollment success page exactly as it is.
   */
  optional?: boolean;
}

/**
 * Post-enrollment "Where did you hear about us?" card. Required-when-possible: the parent only
 * mounts it once the enrollment/booking is loaded and unanswered, and gates the page's Next Steps
 * behind completion. On a submit error we still offer a "Continue" escape so nobody is stranded.
 */
export default function HearAboutUsCard({ kind, id, alreadyAnswered, onComplete, optional = false }: Props) {
  const [value, setValue] = useState("");
  const [detail, setDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (alreadyAnswered) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value) {
      setError("Please select an option.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await attributionApi.submitHearAboutUs({
        kind,
        id,
        value,
        valueDetail: value === "other" ? detail.trim() || undefined : undefined,
      });
      if (optional) setSubmitted(true);
      onComplete();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setError(msg);
      setSubmitting(false);
    }
  };

  if (optional) {
    // Light-only (no dark: classes). Changing text sits in keyed elements so the Google
    // Translate widget never leaves React holding a replaced text node.
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 text-left">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 bg-brand-primary/20 rounded-full flex items-center justify-center">
            <Megaphone className="w-4 h-4 text-brand-primary" />
          </div>
          <h2 className="text-sm font-semibold text-brand-text">
            Where did you hear about us? (optional)
          </h2>
        </div>

        {submitted ? (
          <p key="thanks" role="status" className="flex items-center gap-2 text-sm font-medium text-brand-primary">
            <Check className="w-4 h-4" />
            <span>Thanks!</span>
          </p>
        ) : (
          <div key="form">
            <p className="text-sm text-brand-textLight mb-4">
              One quick question — it helps us reach more people like you.
            </p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="hearAboutUs" className="sr-only">
                  Where did you hear about us?
                </label>
                <select
                  id="hearAboutUs"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-brand-text focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                >
                  {HEAR_ABOUT_US_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} disabled={opt.value === ""}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {value === "other" && (
                <div>
                  <label htmlFor="hearAboutUsDetail" className="sr-only">
                    Tell us more
                  </label>
                  <input
                    type="text"
                    id="hearAboutUsDetail"
                    value={detail}
                    onChange={(e) => setDetail(e.target.value)}
                    maxLength={200}
                    placeholder="Tell us more (optional)"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white text-brand-text focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  />
                </div>
              )}

              {error && (
                <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-600 text-sm">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-white transition-colors ${
                  submitting ? "bg-gray-400 cursor-not-allowed" : "bg-brand-primary hover:bg-brand-primaryDark"
                }`}
              >
                {submitting ? (
                  <span key="saving" className="flex items-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Saving...</span>
                  </span>
                ) : (
                  <span key="submit">Submit</span>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-dark-bgTertiary rounded-xl p-4 sm:p-6 mb-8 text-left border-2 border-brand-primary/30"
    >
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 bg-brand-primary/20 rounded-full flex items-center justify-center">
          <Megaphone className="w-4 h-4 text-brand-primary" />
        </div>
        <h3 className="font-semibold text-brand-text dark:text-dark-text">
          Where did you hear about us?
        </h3>
      </div>
      <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4">
        One quick question — it helps us reach more people like you.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="hearAboutUs" className="sr-only">
            Where did you hear about us?
          </label>
          <select
            id="hearAboutUs"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
            className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          >
            {HEAR_ABOUT_US_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} disabled={opt.value === ""}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {value === "other" && (
          <div>
            <label htmlFor="hearAboutUsDetail" className="sr-only">
              Tell us more
            </label>
            <input
              type="text"
              id="hearAboutUsDetail"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              maxLength={200}
              placeholder="Tell us more (optional)"
              className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
            <button
              type="button"
              onClick={onComplete}
              className="mt-1 text-sm text-brand-primary hover:underline"
            >
              Continue without answering
            </button>
          </div>
        )}

        <motion.button
          type="submit"
          disabled={submitting}
          whileHover={{ scale: submitting ? 1 : 1.02 }}
          whileTap={{ scale: submitting ? 1 : 0.98 }}
          className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold
            text-white shadow-lg transition-all
            ${submitting ? "bg-gray-400 cursor-not-allowed" : "bg-brand-primary hover:bg-brand-primaryDark"}`}
        >
          {submitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Check className="w-5 h-5" />
              Continue
            </>
          )}
        </motion.button>
      </form>
    </motion.div>
  );
}
