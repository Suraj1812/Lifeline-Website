/**
 * Generic typed-confirmation modal for Clear Hold and Pause Sends.
 * Requires the user to type a specific word (e.g. "CLEAR" or "PAUSE")
 * plus a free-text reason before the submit button enables.
 */
import { useState } from "react";
import { X, AlertTriangle } from "lucide-react";

interface Props {
  isOpen: boolean;
  title: string;
  description: string;
  confirmWord: "CLEAR" | "PAUSE";
  submitLabel: string;
  submitVariant?: "danger" | "warn";
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
}

export default function EmailHoldConfirmModal({
  isOpen,
  title,
  description,
  confirmWord,
  submitLabel,
  submitVariant = "warn",
  onClose,
  onSubmit,
}: Props) {
  const [typed, setTyped] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = typed === confirmWord && reason.trim().length >= 4 && !submitting;

  const handleClose = () => {
    if (submitting) return;
    setTyped("");
    setReason("");
    setError(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(reason.trim());
      setTyped("");
      setReason("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const submitColor =
    submitVariant === "danger"
      ? "bg-red-600 hover:bg-red-700"
      : "bg-amber-600 hover:bg-amber-700";

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-md w-full shadow-xl">
        <div className="flex items-start justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              {title}
            </h3>
          </div>
          <button
            onClick={handleClose}
            disabled={submitting}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 space-y-4">
          <p className="text-sm text-gray-700 dark:text-gray-300">{description}</p>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Type{" "}
              <code className="font-mono px-1 py-0.5 bg-gray-100 dark:bg-dark-bg rounded">
                {confirmWord}
              </code>{" "}
              to confirm
            </label>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoFocus
              disabled={submitting}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white font-mono
                focus:outline-none focus:ring-2 focus:ring-amber-500/50 disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Reason (logged for audit)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              disabled={submitting}
              placeholder="What prompted this action?"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                focus:outline-none focus:ring-2 focus:ring-amber-500/50 resize-none disabled:opacity-50"
            />
          </div>
          {error && (
            <div className="text-sm text-red-600 dark:text-red-400">{error}</div>
          )}
        </div>
        <div className="p-4 border-t border-gray-200 dark:border-dark-border flex gap-3 justify-end">
          <button
            onClick={handleClose}
            disabled={submitting}
            className="px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
              text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!canSubmit}
            className={`px-4 py-2 text-white rounded-lg disabled:opacity-50 ${submitColor}`}
          >
            {submitting ? "…" : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
