/**
 * LeadListManager Component
 * Manage lead lists/folders in CRM Settings
 */
import { useState, useEffect } from "react";
import {
  Plus,
  Folder,
  Edit2,
  Trash2,
  Archive,
  RotateCcw,
  Star,
  AlertTriangle,
  X,
  Check,
  Users,
} from "lucide-react";
import { useAuth } from "../../../../contexts/AuthContext";
import { firestoreLeadListsApi } from "../../../../services/firestoreLeadLists";
import type { LeadList, CreateLeadListData } from "../../../../types/leadList";
import { LIST_COLORS } from "../../../../types/leadList";

export default function LeadListManager() {
  const { user, userProfile } = useAuth();
  const [lists, setLists] = useState<LeadList[]>([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);

  // Modal state
  const [showEditor, setShowEditor] = useState(false);
  const [editingList, setEditingList] = useState<LeadList | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  // Form state
  const [formData, setFormData] = useState<CreateLeadListData>({
    name: "",
    description: "",
    color: LIST_COLORS[0].color,
    isDefault: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadLists();
  }, [showArchived]);

  const loadLists = async () => {
    try {
      setLoading(true);
      const data = await firestoreLeadListsApi.list(showArchived);
      setLists(data);
    } catch (err) {
      console.error("Error loading lists:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateNew = () => {
    setEditingList(null);
    setFormData({
      name: "",
      description: "",
      color: LIST_COLORS[0].color,
      isDefault: false,
    });
    setError(null);
    setShowEditor(true);
  };

  const handleEdit = (list: LeadList) => {
    setEditingList(list);
    setFormData({
      name: list.name,
      description: list.description || "",
      color: list.color,
      isDefault: list.isDefault,
    });
    setError(null);
    setShowEditor(true);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      setError("List name is required");
      return;
    }

    try {
      setSaving(true);
      setError(null);

      if (editingList) {
        await firestoreLeadListsApi.update(editingList.id, formData);
      } else {
        await firestoreLeadListsApi.create(
          formData,
          user?.uid || "",
          userProfile?.displayName || "Admin"
        );
      }

      setShowEditor(false);
      loadLists();
    } catch (err: any) {
      setError(err.message || "Failed to save list");
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (list: LeadList) => {
    try {
      await firestoreLeadListsApi.archive(list.id);
      loadLists();
    } catch (err) {
      console.error("Error archiving list:", err);
    }
  };

  const handleUnarchive = async (list: LeadList) => {
    try {
      await firestoreLeadListsApi.unarchive(list.id);
      loadLists();
    } catch (err) {
      console.error("Error unarchiving list:", err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await firestoreLeadListsApi.delete(id);
      setShowDeleteConfirm(null);
      loadLists();
    } catch (err) {
      console.error("Error deleting list:", err);
    }
  };

  const handleSetDefault = async (list: LeadList) => {
    try {
      await firestoreLeadListsApi.update(list.id, { isDefault: true });
      loadLists();
    } catch (err) {
      console.error("Error setting default:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Lead Lists
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Organize your leads into lists/folders for better management
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
            />
            Show archived
          </label>
          <button
            onClick={handleCreateNew}
            className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
              transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New List
          </button>
        </div>
      </div>

      {/* Lists Grid */}
      {lists.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-gray-200 dark:border-dark-border rounded-lg">
          <Folder className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            No lists created yet
          </p>
          <button
            onClick={handleCreateNew}
            className="text-brand-primary hover:underline"
          >
            Create your first list
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {lists.map((list) => (
            <div
              key={list.id}
              className={`relative border rounded-lg p-4 transition-colors ${
                list.isArchived
                  ? "border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg opacity-60"
                  : "border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600"
              }`}
            >
              {/* Color indicator */}
              <div
                className="absolute top-0 left-0 right-0 h-1 rounded-t-lg"
                style={{ backgroundColor: list.color }}
              />

              {/* Content */}
              <div className="pt-2">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Folder
                      className="w-5 h-5"
                      style={{ color: list.color }}
                    />
                    <h3 className="font-medium text-gray-900 dark:text-white">
                      {list.name}
                    </h3>
                    {list.isDefault && (
                      <span className="px-1.5 py-0.5 text-xs bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 rounded">
                        Default
                      </span>
                    )}
                    {list.isArchived && (
                      <span className="px-1.5 py-0.5 text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded">
                        Archived
                      </span>
                    )}
                  </div>
                </div>

                {list.description && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 mb-3 line-clamp-2">
                    {list.description}
                  </p>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400">
                    <Users className="w-4 h-4" />
                    <span>{list.leadCount} leads</span>
                  </div>

                  <div className="flex items-center gap-1">
                    {!list.isDefault && !list.isArchived && (
                      <button
                        onClick={() => handleSetDefault(list)}
                        className="p-1.5 text-gray-400 hover:text-yellow-500 hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                        title="Set as default"
                      >
                        <Star className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => handleEdit(list)}
                      className="p-1.5 text-gray-400 hover:text-brand-primary hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    {list.isArchived ? (
                      <button
                        onClick={() => handleUnarchive(list)}
                        className="p-1.5 text-gray-400 hover:text-green-500 hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                        title="Unarchive"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleArchive(list)}
                        className="p-1.5 text-gray-400 hover:text-orange-500 hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                        title="Archive"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setShowDeleteConfirm(list.id)}
                      className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Delete confirmation */}
              {showDeleteConfirm === list.id && (
                <div className="absolute inset-0 bg-white dark:bg-dark-bgSecondary rounded-lg p-4 flex flex-col items-center justify-center">
                  <AlertTriangle className="w-8 h-8 text-red-500 mb-2" />
                  <p className="text-sm text-center text-gray-700 dark:text-gray-300 mb-3">
                    Delete "{list.name}"?
                    {list.leadCount > 0 && (
                      <span className="block text-xs text-gray-500 mt-1">
                        {list.leadCount} leads will become unassigned
                      </span>
                    )}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowDeleteConfirm(null)}
                      className="px-3 py-1.5 text-sm border border-gray-200 dark:border-dark-border rounded text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-dark-bg"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleDelete(list.id)}
                      className="px-3 py-1.5 text-sm bg-red-500 text-white rounded hover:bg-red-600"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Editor Modal */}
      {showEditor && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-md w-full shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                {editingList ? "Edit List" : "Create New List"}
              </h3>
              <button
                onClick={() => setShowEditor(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <div className="p-4 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
                  {error}
                </div>
              )}

              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                  placeholder="e.g., Website Leads, January Import"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-brand-primary/50 resize-none"
                  placeholder="Optional description..."
                />
              </div>

              {/* Color */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Color
                </label>
                <div className="flex flex-wrap gap-2">
                  {LIST_COLORS.map((colorOption) => (
                    <button
                      key={colorOption.id}
                      onClick={() => setFormData({ ...formData, color: colorOption.color })}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform
                        ${formData.color === colorOption.color ? "ring-2 ring-offset-2 ring-gray-400 scale-110" : "hover:scale-105"}`}
                      style={{ backgroundColor: colorOption.color }}
                      title={colorOption.label}
                    >
                      {formData.color === colorOption.color && (
                        <Check className="w-4 h-4 text-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default checkbox */}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.isDefault}
                  onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                  className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  Set as default list for new leads
                </span>
              </label>
            </div>

            {/* Actions */}
            <div className="flex gap-3 p-4 border-t border-gray-200 dark:border-dark-border">
              <button
                onClick={() => setShowEditor(false)}
                className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                  text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg
                  hover:bg-opacity-90 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    {editingList ? "Save Changes" : "Create List"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
