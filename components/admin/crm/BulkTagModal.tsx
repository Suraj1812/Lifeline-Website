/**
 * BulkTagModal Component
 * Add or remove tags from multiple leads
 */
import { useState, useEffect } from "react";
import { X, Tag, Plus, Minus, AlertCircle, Users, Search, Check } from "lucide-react";
import { firestoreLeadsApi } from "../../../services/firestoreLeads";
import { firestoreLeadTagsApi } from "../../../services/firestoreLeadTags";
import type { Lead, LeadTag } from "../../../types/lead";
import BulkActionProgress from "./BulkActionProgress";

type Mode = 'add' | 'remove';

interface BulkTagModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  leads: Lead[];
  userId: string;
  userName: string;
}

export default function BulkTagModal({
  isOpen,
  onClose,
  onSuccess,
  leads,
  userId,
  userName,
}: BulkTagModalProps) {
  const [mode, setMode] = useState<Mode>('add');
  const [availableTags, setAvailableTags] = useState<LeadTag[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Progress state
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({
    total: 0,
    processed: 0,
    success: 0,
    failed: 0,
    errors: [] as Array<{ id: string; error: string }>,
    status: 'processing' as 'processing' | 'complete' | 'error',
  });

  // Load available tags
  useEffect(() => {
    if (isOpen) {
      loadTags();
      setSelectedTags([]);
      setMode('add');
      setSearch("");
    }
  }, [isOpen]);

  const loadTags = async () => {
    try {
      setLoading(true);
      const tags = await firestoreLeadTagsApi.list();
      setAvailableTags(tags);
    } catch (err) {
      console.error("Error loading tags:", err);
    } finally {
      setLoading(false);
    }
  };

  // Get tags that are common to all selected leads (for remove mode)
  const getCommonTags = (): string[] => {
    if (leads.length === 0) return [];
    const firstLeadTags = new Set(leads[0].tags || []);
    return Array.from(firstLeadTags).filter((tag) =>
      leads.every((lead) => lead.tags?.includes(tag))
    );
  };

  // Filter tags based on mode and search
  const filteredTags = availableTags.filter((tag) => {
    const matchesSearch = tag.name.toLowerCase().includes(search.toLowerCase());
    if (mode === 'remove') {
      const commonTags = getCommonTags();
      return matchesSearch && commonTags.includes(tag.name);
    }
    return matchesSearch;
  });

  const handleToggleTag = (tagName: string) => {
    if (selectedTags.includes(tagName)) {
      setSelectedTags(selectedTags.filter((t) => t !== tagName));
    } else {
      setSelectedTags([...selectedTags, tagName]);
    }
  };

  const handleApply = async () => {
    setError(null);

    if (selectedTags.length === 0) {
      setError("Please select at least one tag");
      return;
    }

    try {
      setProcessing(true);
      setProgress({
        total: leads.length * selectedTags.length,
        processed: 0,
        success: 0,
        failed: 0,
        errors: [],
        status: 'processing',
      });

      let successCount = 0;
      let failedCount = 0;
      const errors: Array<{ id: string; error: string }> = [];

      // Process each lead
      for (const lead of leads) {
        for (const tag of selectedTags) {
          try {
            if (mode === 'add') {
              await firestoreLeadsApi.addTag(lead.id, tag);
            } else {
              await firestoreLeadsApi.removeTag(lead.id, tag);
            }
            successCount++;
          } catch (err: any) {
            failedCount++;
            errors.push({
              id: lead.id,
              error: `${lead.firstName}: ${err.message || "Failed to update tag"}`,
            });
          }

          setProgress({
            total: leads.length * selectedTags.length,
            processed: successCount + failedCount,
            success: successCount,
            failed: failedCount,
            errors,
            status: 'processing',
          });
        }
      }

      // Update tag usage counts
      for (const tag of selectedTags) {
        if (mode === 'add') {
          await firestoreLeadTagsApi.incrementUsage(tag);
        } else {
          await firestoreLeadTagsApi.decrementUsage(tag);
        }
      }

      setProgress((prev) => ({
        ...prev,
        status: failedCount > 0 ? 'error' : 'complete',
      }));

      if (successCount > 0) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || "Failed to update tags");
      setProgress((prev) => ({ ...prev, status: 'error' }));
    }
  };

  const handleProgressClose = () => {
    setProcessing(false);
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

  const commonTags = getCommonTags();

  return (
    <>
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
            <div className="flex items-center gap-2">
              <Tag className="w-5 h-5 text-brand-primary" />
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Bulk Tag Update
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
            {/* Recipients count */}
            <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span className="text-sm text-blue-700 dark:text-blue-400">
                Updating <strong>{leads.length}</strong> lead{leads.length > 1 ? 's' : ''}
              </span>
            </div>

            {error && (
              <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            {/* Mode toggle */}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setMode('add');
                  setSelectedTags([]);
                }}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg border transition-colors
                  ${mode === 'add'
                    ? "border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400"
                    : "border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:border-gray-300"
                  }`}
              >
                <Plus className="w-4 h-4" />
                Add Tags
              </button>
              <button
                onClick={() => {
                  setMode('remove');
                  setSelectedTags([]);
                }}
                disabled={commonTags.length === 0}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg border transition-colors
                  ${mode === 'remove'
                    ? "border-red-500 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400"
                    : "border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:border-gray-300"
                  }
                  disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <Minus className="w-4 h-4" />
                Remove Tags
              </button>
            </div>

            {mode === 'remove' && commonTags.length === 0 && (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                No tags are common to all selected leads
              </p>
            )}

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tags..."
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              />
            </div>

            {/* Tags list */}
            <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-dark-border rounded-lg">
              {loading ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                  Loading tags...
                </p>
              ) : filteredTags.length === 0 ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                  No tags found
                </p>
              ) : (
                <div className="p-2 space-y-1">
                  {filteredTags.map((tag) => {
                    const isSelected = selectedTags.includes(tag.name);
                    return (
                      <button
                        key={tag.id}
                        onClick={() => handleToggleTag(tag.name)}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded text-left transition-colors
                          ${isSelected
                            ? mode === 'add'
                              ? "bg-green-50 dark:bg-green-900/20"
                              : "bg-red-50 dark:bg-red-900/20"
                            : "hover:bg-gray-100 dark:hover:bg-dark-bg"
                          }`}
                      >
                        <div
                          className={`w-5 h-5 rounded border flex items-center justify-center
                            ${isSelected
                              ? mode === 'add'
                                ? "bg-green-500 border-green-500 text-white"
                                : "bg-red-500 border-red-500 text-white"
                              : "border-gray-300 dark:border-gray-600"
                            }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span className="flex-1 text-sm text-gray-700 dark:text-gray-300">
                          {tag.name}
                        </span>
                        <span className="text-xs text-gray-400">
                          {tag.usageCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected count */}
            {selectedTags.length > 0 && (
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {selectedTags.length} tag{selectedTags.length > 1 ? 's' : ''} selected to{' '}
                {mode === 'add' ? 'add' : 'remove'}
              </p>
            )}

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
                onClick={handleApply}
                disabled={processing || selectedTags.length === 0}
                className={`flex-1 px-4 py-2 text-white rounded-lg
                  disabled:opacity-50 transition-colors flex items-center justify-center gap-2
                  ${mode === 'add'
                    ? "bg-green-500 hover:bg-green-600"
                    : "bg-red-500 hover:bg-red-600"
                  }`}
              >
                {mode === 'add' ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                {mode === 'add' ? 'Add' : 'Remove'} Tags
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Progress modal */}
      <BulkActionProgress
        isOpen={processing}
        title={mode === 'add' ? "Adding Tags" : "Removing Tags"}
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
