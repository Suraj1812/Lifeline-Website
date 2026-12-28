/**
 * AddNoteModal Component
 * Modal for adding notes to a lead
 */
import { useState } from "react";
import type { FormEvent } from "react";
import { X, FileText } from "lucide-react";
import { firestoreLeadActivitiesApi } from "../../../services/firestoreLeadActivities";

interface AddNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  leadId: string;
  userId: string;
  userName: string;
}

export default function AddNoteModal({
  isOpen,
  onClose,
  onSuccess,
  leadId,
  userId,
  userName,
}: AddNoteModalProps) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!note.trim()) {
      setError("Please enter a note");
      return;
    }

    try {
      setSaving(true);
      await firestoreLeadActivitiesApi.addNote(leadId, note.trim(), userId, userName);
      setNote("");
      onSuccess();
      onClose();
    } catch (err) {
      console.error("Failed to add note:", err);
      setError("Failed to add note. Please try again.");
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
            <FileText className="w-5 h-5 text-brand-primary" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Add Note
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
        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Note
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={5}
              className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
              placeholder="Enter your note about this lead..."
              autoFocus
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3">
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
              {saving ? "Saving..." : "Add Note"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
