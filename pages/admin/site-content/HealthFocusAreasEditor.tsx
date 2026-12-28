/**
 * Health Focus Areas Editor
 *
 * Manage health focus area cards with icons and colors.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, Reorder } from 'framer-motion';
import {
  ArrowLeft,
  Plus,
  Save,
  Loader,
  GripVertical,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Heart,
  X,
  ExternalLink,
} from 'lucide-react';
import { healthFocusAreasApi } from '@/services/firestoreSiteContent';
import { HealthFocusArea, HealthFocusIcon } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';

const ICON_OPTIONS: { value: HealthFocusIcon; label: string }[] = [
  { value: 'stomach', label: 'Stomach (Digestive)' },
  { value: 'heart', label: 'Heart (Cardiovascular)' },
  { value: 'ribbon', label: 'Ribbon (Cancer)' },
  { value: 'cycle', label: 'Cycle (Metabolic)' },
  { value: 'brain', label: 'Brain (Neurological)' },
  { value: 'leaf', label: 'Leaf (General Health)' },
];

const COLOR_PRESETS = [
  '#7BC7B3', // Teal
  '#F97316', // Orange
  '#EC4899', // Pink
  '#8B5CF6', // Purple
  '#3B82F6', // Blue
  '#10B981', // Green
  '#F59E0B', // Amber
  '#EF4444', // Red
];

const DEFAULT_ITEM: Omit<HealthFocusArea, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  slug: '',
  title: '',
  shortTitle: '',
  description: '',
  icon: 'heart',
  color: '#7BC7B3',
  programLink: '',
};

export default function HealthFocusAreasEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<HealthFocusArea[]>([]);
  const [editingItem, setEditingItem] = useState<HealthFocusArea | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items: data } = await healthFocusAreasApi.list();
      setItems(data.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading health focus areas:', error);
      showToast('Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: HealthFocusArea[]) => {
    setItems(newOrder);
    try {
      await healthFocusAreasApi.reorder(
        newOrder.map((item, index) => ({ id: item.id, order: index }))
      );
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: HealthFocusArea) => {
    try {
      await healthFocusAreasApi.toggleActive(item.id, !item.isActive);
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, isActive: !i.isActive } : i))
      );
      showToast(`Area ${item.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: HealthFocusArea) => {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    try {
      await healthFocusAreasApi.delete(item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      showToast('Area deleted', 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<HealthFocusArea>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await healthFocusAreasApi.create({
          ...DEFAULT_ITEM,
          ...data,
          order: items.length,
        } as Omit<HealthFocusArea, 'id' | 'createdAt' | 'updatedAt'>);
        setItems((prev) => [...prev, newItem]);
        showToast('Area created', 'success');
      } else if (editingItem) {
        const updated = await healthFocusAreasApi.update(editingItem.id, data);
        setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
        showToast('Area updated', 'success');
      }
      setEditingItem(null);
      setIsCreating(false);
    } catch (error) {
      console.error('Error saving:', error);
      showToast('Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const startCreate = () => {
    setIsCreating(true);
    setEditingItem({
      ...DEFAULT_ITEM,
      id: '',
      order: items.length,
      createdAt: '',
      updatedAt: '',
    } as HealthFocusArea);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="w-8 h-8 text-brand-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/admin/site-content')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Health Focus Areas</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage health condition cards on homepage
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Area
        </button>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Heart className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No health areas yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add your first health focus area
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Area
          </button>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={items}
          onReorder={handleReorder}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {items.map((item) => (
            <Reorder.Item
              key={item.id}
              value={item}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden"
            >
              <div className="flex items-stretch">
                {/* Drag Handle & Color Strip */}
                <div
                  className="flex items-center px-3 cursor-grab active:cursor-grabbing"
                  style={{ backgroundColor: `${item.color}20` }}
                >
                  <div
                    className="w-1 h-12 rounded-full mr-2"
                    style={{ backgroundColor: item.color }}
                  />
                  <GripVertical className="w-5 h-5 text-gray-400" />
                </div>

                {/* Content */}
                <div className="flex-1 p-4 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-gray-900 dark:text-white">
                          {item.title || 'Untitled'}
                        </h3>
                        {!item.isActive && (
                          <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                            Hidden
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-1 mt-1">
                        {item.description}
                      </p>
                      {item.programLink && (
                        <p className="text-xs text-brand-primary mt-1 flex items-center gap-1">
                          <ExternalLink className="w-3 h-3" />
                          {item.programLink}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleToggleActive(item)}
                        className={`p-2 rounded-lg transition-colors ${
                          item.isActive
                            ? 'text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20'
                            : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary'
                        }`}
                        title={item.isActive ? 'Hide' : 'Show'}
                      >
                        {item.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => setEditingItem(item)}
                        className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(item)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingItem && (
          <HealthAreaEditModal
            item={editingItem}
            isCreating={isCreating}
            saving={saving}
            onSave={handleSave}
            onClose={() => {
              setEditingItem(null);
              setIsCreating(false);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Edit Modal
function HealthAreaEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: HealthFocusArea;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<HealthFocusArea>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    slug: item.slug || '',
    title: item.title || '',
    shortTitle: item.shortTitle || '',
    description: item.description || '',
    icon: item.icon || 'heart',
    color: item.color || '#7BC7B3',
    programLink: item.programLink || '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Auto-generate slug if not provided
    const slug = formData.slug || formData.title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    onSave({ ...formData, slug });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.95 }}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-dark-bgSecondary rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isCreating ? 'Add Health Focus Area' : 'Edit Health Focus Area'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Title & Short Title */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Title *
              </label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Digestive & Gut Health"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Short Title
              </label>
              <input
                type="text"
                value={formData.shortTitle}
                onChange={(e) => setFormData((prev) => ({ ...prev, shortTitle: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Digestive"
              />
            </div>
          </div>

          {/* Slug */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              URL Slug
            </label>
            <input
              type="text"
              value={formData.slug}
              onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="digestive-gut-health (auto-generated if empty)"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Description *
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              placeholder="A brief description of this health focus area..."
              required
            />
          </div>

          {/* Icon */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Icon
            </label>
            <div className="flex flex-wrap gap-2">
              {ICON_OPTIONS.map((icon) => (
                <button
                  key={icon.value}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, icon: icon.value }))}
                  className={`px-4 py-2 rounded-lg text-sm transition-colors ${
                    formData.icon === icon.value
                      ? 'bg-brand-primary text-white'
                      : 'bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border'
                  }`}
                >
                  {icon.label}
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Color
            </label>
            <div className="flex items-center gap-4">
              <div className="flex gap-2">
                {COLOR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, color }))}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${
                      formData.color === color ? 'border-gray-900 dark:border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
              <input
                type="color"
                value={formData.color}
                onChange={(e) => setFormData((prev) => ({ ...prev, color: e.target.value }))}
                className="w-10 h-10 rounded cursor-pointer"
              />
              <input
                type="text"
                value={formData.color}
                onChange={(e) => setFormData((prev) => ({ ...prev, color: e.target.value }))}
                className="w-24 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm"
                placeholder="#7BC7B3"
              />
            </div>
          </div>

          {/* Program Link */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Program Link
            </label>
            <input
              type="text"
              value={formData.programLink}
              onChange={(e) => setFormData((prev) => ({ ...prev, programLink: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="/health/digestive-gut-health"
            />
          </div>

          {/* Preview */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Preview
            </label>
            <div
              className="p-6 rounded-xl transition-colors"
              style={{ backgroundColor: `${formData.color}15` }}
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center mb-3"
                style={{ backgroundColor: `${formData.color}30` }}
              >
                <Heart className="w-6 h-6" style={{ color: formData.color }} />
              </div>
              <h3 className="font-semibold text-gray-900 dark:text-white">
                {formData.title || 'Title'}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                {formData.description || 'Description will appear here...'}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-dark-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !formData.title || !formData.description}
              className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isCreating ? 'Create' : 'Save Changes'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
