/**
 * Stats & Badges Editor
 *
 * Manage stats/badges for "Why Choose Lifeline" section.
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
  Award,
  X,
} from 'lucide-react';
import { statBadgesApi } from '@/services/firestoreSiteContent';
import { StatBadge } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';

const DEFAULT_ITEM: Omit<StatBadge, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  value: '',
  label: '',
  sublabel: '',
};

export default function StatsEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<StatBadge[]>([]);
  const [editingItem, setEditingItem] = useState<StatBadge | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items: data } = await statBadgesApi.list();
      setItems(data.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading stat badges:', error);
      showToast('Failed to load stats', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: StatBadge[]) => {
    setItems(newOrder);
    try {
      await statBadgesApi.reorder(
        newOrder.map((item, index) => ({ id: item.id, order: index }))
      );
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: StatBadge) => {
    try {
      await statBadgesApi.toggleActive(item.id, !item.isActive);
      setItems((prev) =>
        prev.map((s) => (s.id === item.id ? { ...s, isActive: !s.isActive } : s))
      );
      showToast(`Stat ${item.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: StatBadge) => {
    if (!confirm(`Delete stat "${item.value} ${item.label}"? This cannot be undone.`)) return;
    try {
      await statBadgesApi.delete(item.id);
      setItems((prev) => prev.filter((s) => s.id !== item.id));
      showToast('Stat deleted', 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<StatBadge>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await statBadgesApi.create({
          ...DEFAULT_ITEM,
          ...data,
          order: items.length,
        } as Omit<StatBadge, 'id' | 'createdAt' | 'updatedAt'>);
        setItems((prev) => [...prev, newItem]);
        showToast('Stat created', 'success');
      } else if (editingItem) {
        const updated = await statBadgesApi.update(editingItem.id, data);
        setItems((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        showToast('Stat updated', 'success');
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
    } as StatBadge);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Stats & Badges</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage achievement statistics on homepage
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Stat
        </button>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Award className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No stats yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add your first stat badge to get started
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Stat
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
              <div className="flex items-center p-4">
                {/* Drag Handle */}
                <div className="pr-3 cursor-grab active:cursor-grabbing">
                  <GripVertical className="w-5 h-5 text-gray-400" />
                </div>

                {/* Preview */}
                <div className="flex-1 text-center py-2">
                  <div className="text-3xl font-bold text-brand-primary">{item.value || '0'}</div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">{item.label || 'Label'}</div>
                  <div className="text-xs text-gray-500 dark:text-gray-400">{item.sublabel}</div>
                  {!item.isActive && (
                    <span className="mt-2 inline-block px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                      Hidden
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pl-3">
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

      {/* Live Preview */}
      {items.length > 0 && (
        <div className="mt-8">
          <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-4">Live Preview</h3>
          <div className="bg-gradient-to-r from-brand-primaryDark to-brand-primary p-8 rounded-xl">
            <div className="flex justify-center gap-8 flex-wrap">
              {items.filter(i => i.isActive).map((item) => (
                <div key={item.id} className="text-center text-white">
                  <div className="text-4xl font-bold">{item.value}</div>
                  <div className="text-sm font-medium mt-1">{item.label}</div>
                  <div className="text-xs opacity-80">{item.sublabel}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingItem && (
          <StatEditModal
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
function StatEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: StatBadge;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<StatBadge>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    value: item.value || '',
    label: item.label || '',
    sublabel: item.sublabel || '',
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
        className="w-full max-w-md bg-white dark:bg-dark-bgSecondary rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isCreating ? 'Add Stat' : 'Edit Stat'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Preview */}
          <div className="bg-gradient-to-r from-brand-primaryDark to-brand-primary p-6 rounded-lg text-center text-white">
            <div className="text-4xl font-bold">{formData.value || '0+'}</div>
            <div className="text-sm font-medium mt-1">{formData.label || 'Label'}</div>
            <div className="text-xs opacity-80">{formData.sublabel || 'Sublabel'}</div>
          </div>

          {/* Value */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Value *
            </label>
            <input
              type="text"
              value={formData.value}
              onChange={(e) => setFormData((prev) => ({ ...prev, value: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="20+"
              required
            />
          </div>

          {/* Label */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Label *
            </label>
            <input
              type="text"
              value={formData.label}
              onChange={(e) => setFormData((prev) => ({ ...prev, label: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Years"
              required
            />
          </div>

          {/* Sublabel */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Sublabel
            </label>
            <input
              type="text"
              value={formData.sublabel}
              onChange={(e) => setFormData((prev) => ({ ...prev, sublabel: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Of Transforming Lives"
            />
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
              disabled={saving || !formData.value || !formData.label}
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
