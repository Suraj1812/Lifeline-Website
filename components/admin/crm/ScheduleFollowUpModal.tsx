/**
 * Schedule Follow-up Modal
 * Allows setting a follow-up date for a lead
 */
import { useState } from "react";
import type { FormEvent } from "react";
import { X, Calendar, Clock } from "lucide-react";
import { firestoreLeadsApi } from "../../../services/firestoreLeads";
import { firestoreLeadActivitiesApi } from "../../../services/firestoreLeadActivities";
import type { Lead } from "../../../types/lead";

interface ScheduleFollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  lead: Lead;
  userId: string;
  userName: string;
}

export default function ScheduleFollowUpModal({
  isOpen,
  onClose,
  onSuccess,
  lead,
  userId,
  userName,
}: ScheduleFollowUpModalProps) {
  const [date, setDate] = useState(() => {
    // Default to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split("T")[0];
  });
  const [time, setTime] = useState("10:00");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!date) return;

    try {
      setSaving(true);

      // Combine date and time
      const followUpDate = new Date(`${date}T${time}`);

      // Update lead with follow-up date
      await firestoreLeadsApi.update(lead.id, {
        nextFollowUpAt: followUpDate.toISOString(),
      });

      // Log activity
      await firestoreLeadActivitiesApi.create({
        leadId: lead.id,
        type: "follow-up",
        title: `Follow-up scheduled for ${followUpDate.toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })}`,
        content: notes || undefined,
        createdBy: userId,
        createdByName: userName,
      });

      onSuccess();
      onClose();
    } catch (error) {
      console.error("Error scheduling follow-up:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleClearFollowUp = async () => {
    try {
      setSaving(true);
      await firestoreLeadsApi.update(lead.id, {
        nextFollowUpAt: undefined,
      });

      await firestoreLeadActivitiesApi.create({
        leadId: lead.id,
        type: "follow-up",
        title: "Follow-up cleared",
        createdBy: userId,
        createdByName: userName,
      });

      onSuccess();
      onClose();
    } catch (error) {
      console.error("Error clearing follow-up:", error);
    } finally {
      setSaving(false);
    }
  };

  // Quick date options
  const quickDates = [
    { label: "Tomorrow", days: 1 },
    { label: "In 3 days", days: 3 },
    { label: "In 1 week", days: 7 },
    { label: "In 2 weeks", days: 14 },
  ];

  const setQuickDate = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setDate(d.toISOString().split("T")[0]);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl max-w-md w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-brand-primary" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Schedule Follow-up
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current follow-up display */}
        {lead.nextFollowUpAt && (
          <div className="mx-4 mt-4 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
            <p className="text-sm text-amber-800 dark:text-amber-300">
              <strong>Current follow-up:</strong>{" "}
              {new Date(lead.nextFollowUpAt).toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {/* Quick date buttons */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Quick Select
            </label>
            <div className="flex flex-wrap gap-2">
              {quickDates.map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => setQuickDate(opt.days)}
                  className="px-3 py-1.5 text-sm bg-gray-100 dark:bg-dark-bg rounded-lg
                    text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                    transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date picker */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={new Date().toISOString().split("T")[0]}
              required
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
            />
          </div>

          {/* Time picker */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Time
            </label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Notes (optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="What should you follow up about?"
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white resize-none"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2">
            {lead.nextFollowUpAt ? (
              <button
                type="button"
                onClick={handleClearFollowUp}
                disabled={saving}
                className="px-3 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20
                  rounded-lg transition-colors text-sm"
              >
                Clear Follow-up
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100
                  dark:hover:bg-dark-bg rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !date}
                className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
                  transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4" />
                    Schedule
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
