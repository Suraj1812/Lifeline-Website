/**
 * Laws of Nature Editor
 *
 * Manage the 8 Natural Laws content.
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
  Leaf,
  X,
} from 'lucide-react';
import { lawsOfNatureApi } from '@/services/firestoreSiteContent';
import { LawOfNature } from '@/types/siteContent';
import SingleImageUpload from '@/components/admin/SingleImageUpload';
import { useToast } from '@/contexts/ToastContext';

const ICON_OPTIONS = [
  'Sun', 'Droplets', 'Wind', 'Apple', 'Moon', 'Activity',
  'Leaf', 'Heart', 'Brain', 'Smile', 'Shield', 'Zap',
];

const COLOR_PRESETS = [
  '#F97316', // Orange
  '#3B82F6', // Blue
  '#22C55E', // Green
  '#EAB308', // Yellow
  '#6366F1', // Indigo
  '#EC4899', // Pink
  '#8B5CF6', // Purple
  '#14B8A6', // Teal
];

const DEFAULT_ITEM: Omit<LawOfNature, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  number: 1,
  name: '',
  description: '',
  icon: 'Sun',
  color: '#F97316',
  image: '',
};

export default function LawsOfNatureEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<LawOfNature[]>([]);
  const [editingItem, setEditingItem] = useState<LawOfNature | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items: data } = await lawsOfNatureApi.list();
      setItems(data.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading laws:', error);
      showToast('Failed to load laws', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: LawOfNature[]) => {
    // Update number based on new order
    const updatedItems = newOrder.map((item, index) => ({
      ...item,
      order: index,
      number: index + 1,
    }));
    setItems(updatedItems);
    try {
      await lawsOfNatureApi.reorder(
        newOrder.map((item, index) => ({ id: item.id, order: index }))
      );
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: LawOfNature) => {
    try {
      await lawsOfNatureApi.toggleActive(item.id, !item.isActive);
      setItems((prev) =>
        prev.map((l) => (l.id === item.id ? { ...l, isActive: !l.isActive } : l))
      );
      showToast(`Law ${item.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: LawOfNature) => {
    if (!confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    try {
      await lawsOfNatureApi.delete(item.id);
      setItems((prev) => prev.filter((l) => l.id !== item.id));
      showToast('Law deleted', 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<LawOfNature>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await lawsOfNatureApi.create({
          ...DEFAULT_ITEM,
          ...data,
          order: items.length,
          number: items.length + 1,
        } as Omit<LawOfNature, 'id' | 'createdAt' | 'updatedAt'>);
        setItems((prev) => [...prev, newItem]);
        showToast('Law created', 'success');
      } else if (editingItem) {
        const updated = await lawsOfNatureApi.update(editingItem.id, data);
        setItems((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
        showToast('Law updated', 'success');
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
      number: items.length + 1,
      createdAt: '',
      updatedAt: '',
    } as LawOfNature);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Laws of Nature</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage the 8 natural health principles
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Law
        </button>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Leaf className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No laws yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add your first law of nature
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Law
          </button>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={items}
          onReorder={handleReorder}
          className="space-y-4"
        >
          {items.map((item) => (
            <Reorder.Item
              key={item.id}
              value={item}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden"
            >
              <div className="flex items-center p-4">
                {/* Drag Handle */}
                <div className="pr-4 cursor-grab active:cursor-grabbing">
                  <GripVertical className="w-5 h-5 text-gray-400" />
                </div>

                {/* Number Badge */}
                <div
                  className="w-12 h-12 flex-shrink-0 rounded-full flex items-center justify-center mr-4 text-white font-bold text-lg"
                  style={{ backgroundColor: item.color }}
                >
                  {item.number}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-gray-900 dark:text-white">
                      {item.name || 'Untitled'}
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
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 ml-4">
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
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingItem && (
          <LawEditModal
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
function LawEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: LawOfNature;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<LawOfNature>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    name: item.name || '',
    description: item.description || '',
    icon: item.icon || 'Sun',
    color: item.color || '#F97316',
    image: item.image || '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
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
            {isCreating ? 'Add Law' : 'Edit Law'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Name *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Sunlight"
              required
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
              rows={4}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              placeholder="Description of this law..."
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
                  key={icon}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, icon }))}
                  className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                    formData.icon === icon
                      ? 'bg-brand-primary text-white'
                      : 'bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border'
                  }`}
                >
                  {icon}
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
            </div>
          </div>

          {/* Image */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Image (optional)
            </label>
            <SingleImageUpload
              value={formData.image}
              onChange={(url) => setFormData((prev) => ({ ...prev, image: url || '' }))}
              folder="site-content/laws-of-nature"
              aspectRatio="video"
            />
          </div>

          {/* Preview */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Preview
            </label>
            <div
              className="p-6 rounded-xl text-white"
              style={{ backgroundColor: formData.color }}
            >
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                  <span className="text-2xl font-bold">{item.number}</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold">{formData.name || 'Law Name'}</h3>
                  <p className="text-white/80 text-sm mt-1 line-clamp-2">
                    {formData.description || 'Description will appear here...'}
                  </p>
                </div>
              </div>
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
              disabled={saving || !formData.name || !formData.description}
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
