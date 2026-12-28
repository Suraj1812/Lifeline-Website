/**
 * Natural Remedies Editor
 *
 * Manage the Eight Natural Remedies for the About page.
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
  Sun,
  Wind,
  Leaf,
  Moon,
  Droplets,
  Activity,
  Scale,
  Heart,
  X,
} from 'lucide-react';
import { naturalRemediesApi } from '@/services/firestoreSiteContent';
import { NaturalRemedy } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';

const ICON_OPTIONS = [
  { value: 'sun', label: 'Sun', icon: <Sun className="w-5 h-5" /> },
  { value: 'wind', label: 'Wind', icon: <Wind className="w-5 h-5" /> },
  { value: 'leaf', label: 'Leaf', icon: <Leaf className="w-5 h-5" /> },
  { value: 'moon', label: 'Moon', icon: <Moon className="w-5 h-5" /> },
  { value: 'droplets', label: 'Droplets', icon: <Droplets className="w-5 h-5" /> },
  { value: 'activity', label: 'Activity', icon: <Activity className="w-5 h-5" /> },
  { value: 'scale', label: 'Scale', icon: <Scale className="w-5 h-5" /> },
  { value: 'heart', label: 'Heart', icon: <Heart className="w-5 h-5" /> },
];

const getIconComponent = (iconName: string) => {
  const option = ICON_OPTIONS.find((o) => o.value === iconName);
  return option?.icon || <Heart className="w-5 h-5" />;
};

const DEFAULT_ITEM: Omit<NaturalRemedy, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  name: '',
  icon: 'sun',
  color: '#F5B041',
};

export default function NaturalRemediesEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<NaturalRemedy[]>([]);
  const [editingItem, setEditingItem] = useState<NaturalRemedy | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items: data } = await naturalRemediesApi.list();
      setItems(data.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading natural remedies:', error);
      showToast('Failed to load remedies', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: NaturalRemedy[]) => {
    setItems(newOrder);
    try {
      await naturalRemediesApi.reorder(
        newOrder.map((item, index) => ({ id: item.id, order: index }))
      );
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: NaturalRemedy) => {
    try {
      await naturalRemediesApi.toggleActive(item.id, !item.isActive);
      setItems((prev) =>
        prev.map((s) => (s.id === item.id ? { ...s, isActive: !s.isActive } : s))
      );
      showToast(`Remedy ${item.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: NaturalRemedy) => {
    if (!confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    try {
      await naturalRemediesApi.delete(item.id);
      setItems((prev) => prev.filter((s) => s.id !== item.id));
      showToast('Remedy deleted', 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<NaturalRemedy>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await naturalRemediesApi.create({
          ...DEFAULT_ITEM,
          ...data,
          order: items.length,
        } as Omit<NaturalRemedy, 'id' | 'createdAt' | 'updatedAt'>);
        setItems((prev) => [...prev, newItem]);
        showToast('Remedy created', 'success');
      } else if (editingItem) {
        const updated = await naturalRemediesApi.update(editingItem.id, data);
        setItems((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        showToast('Remedy updated', 'success');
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
    } as NaturalRemedy);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Natural Remedies</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Eight Natural Remedies on About page
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Remedy
        </button>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Sun className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No remedies yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add the eight natural remedies to get started
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Remedy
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
                <div className="flex items-center gap-4 flex-1">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${item.color}30`, color: item.color }}
                  >
                    {getIconComponent(item.icon)}
                  </div>
                  <div>
                    <div className="font-medium text-gray-900 dark:text-white">{item.name || 'Untitled'}</div>
                    <div className="text-xs text-gray-500">{item.icon}</div>
                  </div>
                  {!item.isActive && (
                    <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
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
          <div className="bg-gradient-to-br from-gray-800 to-gray-900 p-8 rounded-xl">
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
              {items.filter(i => i.isActive).map((item) => (
                <div key={item.id} className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 text-center border border-white/10">
                  <div
                    className="w-12 h-12 mx-auto mb-3 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${item.color}30`, color: item.color }}
                  >
                    {getIconComponent(item.icon)}
                  </div>
                  <p className="text-white text-sm font-medium">{item.name}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingItem && (
          <RemedyEditModal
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
function RemedyEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: NaturalRemedy;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<NaturalRemedy>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    name: item.name || '',
    icon: item.icon || 'sun',
    color: item.color || '#F5B041',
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
            {isCreating ? 'Add Remedy' : 'Edit Remedy'}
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
          <div className="bg-gray-800 p-6 rounded-lg">
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 text-center border border-white/10 max-w-[120px] mx-auto">
              <div
                className="w-12 h-12 mx-auto mb-3 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${formData.color}30`, color: formData.color }}
              >
                {getIconComponent(formData.icon)}
              </div>
              <p className="text-white text-sm font-medium">{formData.name || 'Name'}</p>
            </div>
          </div>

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

          {/* Icon */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Icon *
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {ICON_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, icon: option.value }))}
                  className={`p-3 rounded-lg border-2 transition-colors flex flex-col items-center gap-1 ${
                    formData.icon === option.value
                      ? 'border-brand-primary bg-brand-primary/10'
                      : 'border-gray-200 dark:border-dark-border hover:border-gray-300'
                  }`}
                >
                  {option.icon}
                  <span className="text-xs text-gray-500">{option.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Color *
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={formData.color}
                onChange={(e) => setFormData((prev) => ({ ...prev, color: e.target.value }))}
                className="w-12 h-12 rounded-lg border border-gray-300 dark:border-dark-border cursor-pointer"
              />
              <input
                type="text"
                value={formData.color}
                onChange={(e) => setFormData((prev) => ({ ...prev, color: e.target.value }))}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="#F5B041"
              />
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
              disabled={saving || !formData.name}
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
