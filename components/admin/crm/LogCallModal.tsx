/**
 * LogCallModal Component
 * Modal for logging call details with a lead
 */
import { useState } from "react";
import type { FormEvent } from "react";
import { X, Phone, Clock, CheckCircle } from "lucide-react";
import { firestoreLeadActivitiesApi } from "../../../services/firestoreLeadActivities";
import { firestoreLeadsApi } from "../../../services/firestoreLeads";
import type { Lead } from "../../../types/lead";

interface LogCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  lead: Lead;
  userId: string;
  userName: string;
}

// Call outcome options
const CALL_OUTCOMES = [
  { value: "connected", label: "Connected - Spoke with lead" },
  { value: "voicemail", label: "Left voicemail" },
  { value: "no-answer", label: "No answer" },
  { value: "wrong-number", label: "Wrong number" },
  { value: "callback-requested", label: "Callback requested" },
  { value: "meeting-scheduled", label: "Meeting/consultation scheduled" },
];

export default function LogCallModal({
  isOpen,
  onClose,
  onSuccess,
  lead,
  userId,
  userName,
}: LogCallModalProps) {
  const [duration, setDuration] = useState<number>(5);
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!outcome) {
      setError("Please select a call outcome");
      return;
    }

    try {
      setSaving(true);

      // Log call activity
      await firestoreLeadActivitiesApi.logCall(
        lead.id,
        duration,
        outcome,
        notes,
        userId,
        userName
      );

      // Update lead's last contacted timestamp and follow-up count
      await firestoreLeadsApi.update(lead.id, {
        lastContactedAt: new Date().toISOString(),
        followUpCount: (lead.followUpCount || 0) + 1,
      });

      // If meeting scheduled, move to consultation-scheduled stage
      if (outcome === "meeting-scheduled" && lead.stage !== "consultation-scheduled" && lead.stage !== "enrolled") {
        await firestoreLeadsApi.changeStage(
          lead.id,
          "consultation-scheduled",
          userId,
          userName
        );
      }

      // Reset and close
      setDuration(5);
      setOutcome("");
      setNotes("");
      onSuccess();
      onClose();
    } catch (err) {
      console.error("Failed to log call:", err);
      setError("Failed to log call. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-md w-full shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-2">
            <Phone className="w-5 h-5 text-brand-primary" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Log Call
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lead info */}
        <div className="px-4 pt-4 pb-2">
          <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-dark-bg rounded-lg">
            <div className="w-10 h-10 rounded-full bg-brand-primary/10 flex items-center justify-center">
              <Phone className="w-5 h-5 text-brand-primary" />
            </div>
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                {lead.firstName} {lead.lastName}
              </p>
              {lead.phone ? (
                <a
                  href={`tel:${lead.phone}`}
                  className="text-sm text-brand-primary hover:underline"
                >
                  {lead.phone}
                </a>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  No phone number
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* Duration */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              <Clock className="w-4 h-4 inline mr-1" />
              Duration (minutes)
            </label>
            <input
              type="number"
              min="1"
              max="180"
              value={duration}
              onChange={(e) => setDuration(parseInt(e.target.value) || 1)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            />
            <div className="flex gap-2 mt-2">
              {[5, 10, 15, 30].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDuration(mins)}
                  className={`px-3 py-1 text-sm rounded-full transition-colors
                    ${
                      duration === mins
                        ? "bg-brand-primary text-white"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                    }`}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          {/* Outcome */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              <CheckCircle className="w-4 h-4 inline mr-1" />
              Call Outcome *
            </label>
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
            >
              <option value="">Select outcome...</option>
              {CALL_OUTCOMES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
              placeholder="Key points from the conversation, next steps, etc."
            />
          </div>

          {/* Meeting scheduled helper */}
          {outcome === "meeting-scheduled" && (
            <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-sm text-green-700 dark:text-green-400">
              <CheckCircle className="w-4 h-4 inline mr-1" />
              Lead will be moved to "Consultation Scheduled" stage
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
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg
                hover:bg-opacity-90 disabled:opacity-50 transition-colors"
            >
              {saving ? "Saving..." : "Log Call"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
