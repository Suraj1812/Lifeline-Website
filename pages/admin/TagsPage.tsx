/**
 * Tags Management Page
 * Create, edit, and manage lead tags
 */
import { useState, useEffect } from "react";
import {
  Plus,
  Edit,
  Trash2,
  Tag,
  Save,
  X,
  Search,
} from "lucide-react";
import { firestoreLeadTagsApi, TAG_CATEGORY_COLORS, SYSTEM_TAGS } from "../../services/firestoreLeadTags";
import type { LeadTag, TagCategory, CreateLeadTagData } from "../../types/lead";

const CATEGORY_LABELS: Record<TagCategory, string> = {
  source: "Source",
  program: "Program",
  condition: "Condition",
  status: "Status",
  custom: "Custom",
};

export default function TagsPage() {
  const [tags, setTags] = useState<LeadTag[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Edit/Create state
  const [editingTag, setEditingTag] = useState<LeadTag | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState<CreateLeadTagData>({
    name: "",
    color: TAG_CATEGORY_COLORS.custom,
    category: "custom",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadTags();
  }, []);

  const loadTags = async () => {
    try {
      setLoading(true);
      const data = await firestoreLeadTagsApi.list();
      setTags(data);
    } catch (error) {
      console.error("Error loading tags:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleInitializeSystemTags = async () => {
    if (!confirm("This will create all system tags. Continue?")) return;
    try {
      await firestoreLeadTagsApi.initializeSystemTags();
      loadTags();
    } catch (error) {
      console.error("Error initializing tags:", error);
    }
  };

  const handleCreate = async () => {
    if (!formData.name.trim()) return;
    try {
      setSaving(true);
      await firestoreLeadTagsApi.create(formData);
      setFormData({ name: "", color: TAG_CATEGORY_COLORS.custom, category: "custom" });
      setIsCreating(false);
      loadTags();
    } catch (error) {
      console.error("Error creating tag:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async () => {
    if (!editingTag || !formData.name.trim()) return;
    try {
      setSaving(true);
      await firestoreLeadTagsApi.update(editingTag.id, formData);
      setEditingTag(null);
      setFormData({ name: "", color: TAG_CATEGORY_COLORS.custom, category: "custom" });
      loadTags();
    } catch (error) {
      console.error("Error updating tag:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tag: LeadTag) => {
    if (!confirm(`Delete tag "${tag.name}"? This will not remove the tag from existing leads.`)) return;
    try {
      await firestoreLeadTagsApi.delete(tag.id);
      loadTags();
    } catch (error) {
      console.error("Error deleting tag:", error);
    }
  };

  const startEdit = (tag: LeadTag) => {
    setEditingTag(tag);
    setFormData({
      name: tag.name,
      color: tag.color,
      category: tag.category,
    });
    setIsCreating(false);
  };

  const startCreate = () => {
    setIsCreating(true);
    setEditingTag(null);
    setFormData({
      name: "",
      color: TAG_CATEGORY_COLORS.custom,
      category: "custom",
    });
  };

  const cancelEdit = () => {
    setEditingTag(null);
    setIsCreating(false);
    setFormData({ name: "", color: TAG_CATEGORY_COLORS.custom, category: "custom" });
  };

  // Group tags by category
  const groupedTags = tags.reduce(
    (acc, tag) => {
      if (!acc[tag.category]) {
        acc[tag.category] = [];
      }
      acc[tag.category].push(tag);
      return acc;
    },
    {} as Record<TagCategory, LeadTag[]>
  );

  // Filter tags by search
  const filteredGroupedTags = Object.entries(groupedTags).reduce(
    (acc, [category, categoryTags]) => {
      const filtered = categoryTags.filter((tag) =>
        tag.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      if (filtered.length > 0) {
        acc[category as TagCategory] = filtered;
      }
      return acc;
    },
    {} as Record<TagCategory, LeadTag[]>
  );

  // Predefined colors
  const colorOptions = [
    "#EF4444", // Red
    "#F97316", // Orange
    "#F59E0B", // Amber
    "#EAB308", // Yellow
    "#84CC16", // Lime
    "#22C55E", // Green
    "#10B981", // Emerald
    "#14B8A6", // Teal
    "#06B6D4", // Cyan
    "#0EA5E9", // Sky
    "#3B82F6", // Blue
    "#6366F1", // Indigo
    "#8B5CF6", // Violet
    "#A855F7", // Purple
    "#D946EF", // Fuchsia
    "#EC4899", // Pink
    "#6B7280", // Gray
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Tags</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Manage tags for organizing leads
          </p>
        </div>
        <div className="flex items-center gap-2">
          {tags.length === 0 && (
            <button
              onClick={handleInitializeSystemTags}
              className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
                rounded-lg transition-colors"
            >
              Initialize System Tags
            </button>
          )}
          <button
            onClick={startCreate}
            className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
              transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Create Tag
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search tags..."
          className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
            bg-white dark:bg-dark-bg text-gray-900 dark:text-white
            focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
        />
      </div>

      {/* Create/Edit Form */}
      {(isCreating || editingTag) && (
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
            {isCreating ? "Create New Tag" : "Edit Tag"}
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Tag Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., hot-lead, vip, program:tyh"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Category
              </label>
              <select
                value={formData.category}
                onChange={(e) => {
                  const category = e.target.value as TagCategory;
                  setFormData({
                    ...formData,
                    category,
                    color: TAG_CATEGORY_COLORS[category],
                  });
                }}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              >
                {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Color
              </label>
              <div className="flex flex-wrap gap-2">
                {colorOptions.map((color) => (
                  <button
                    key={color}
                    onClick={() => setFormData({ ...formData, color })}
                    className={`
                      w-8 h-8 rounded-full transition-transform
                      ${formData.color === color ? "ring-2 ring-offset-2 ring-gray-400 scale-110" : ""}
                    `}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            {/* Preview */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Preview
              </label>
              <span
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium text-white"
                style={{ backgroundColor: formData.color }}
              >
                <Tag className="w-3 h-3" />
                {formData.name || "tag-name"}
              </span>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={cancelEdit}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
                  rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={isCreating ? handleCreate : handleUpdate}
                disabled={saving || !formData.name.trim()}
                className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
                  disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : isCreating ? "Create Tag" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tags by Category */}
      {Object.keys(filteredGroupedTags).length === 0 ? (
        <div className="text-center py-12">
          <Tag className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-gray-600 dark:text-gray-400">
            {searchQuery ? "No tags match your search" : "No tags created yet"}
          </p>
          {!searchQuery && (
            <button
              onClick={startCreate}
              className="mt-2 text-brand-primary hover:underline"
            >
              Create your first tag
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {(Object.keys(CATEGORY_LABELS) as TagCategory[]).map((category) => {
            const categoryTags = filteredGroupedTags[category];
            if (!categoryTags || categoryTags.length === 0) return null;

            return (
              <div key={category}>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  {CATEGORY_LABELS[category]}
                </h2>
                <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden overflow-x-auto">
                  <table className="w-full min-w-[500px]">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border">
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                          Tag
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                          Usage
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">
                          Created
                        </th>
                        <th className="px-4 py-3"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                      {categoryTags.map((tag) => (
                        <tr
                          key={tag.id}
                          className="hover:bg-gray-50 dark:hover:bg-dark-bg"
                        >
                          <td className="px-4 py-3">
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-sm font-medium text-white"
                              style={{ backgroundColor: tag.color }}
                            >
                              <Tag className="w-3 h-3" />
                              {tag.name}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                            {tag.usageCount} leads
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                            {new Date(tag.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2 justify-end">
                              <button
                                onClick={() => startEdit(tag)}
                                className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300
                                  hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(tag)}
                                className="p-1.5 text-gray-400 hover:text-red-600
                                  hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
