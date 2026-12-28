/**
 * Process Steps Editor
 *
 * Manage the 4-step journey for the How It Works page.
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
  ListOrdered,
  X,
  Image,
} from 'lucide-react';
import { processStepsApi } from '@/services/firestoreSiteContent';
import { ProcessStep } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';

const DEFAULT_ITEM: Omit<ProcessStep, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  step: 1,
  title: '',
  subtitle: '',
  description: '',
  features: [],
  image: '',
};

export default function ProcessStepsEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<ProcessStep[]>([]);
  const [editingItem, setEditingItem] = useState<ProcessStep | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items: data } = await processStepsApi.list();
      setItems(data.sort((a, b) => a.step - b.step));
    } catch (error) {
      console.error('Error loading process steps:', error);
      showToast('Failed to load steps', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: ProcessStep[]) => {
    // Update step numbers based on new order
    const updatedItems = newOrder.map((item, index) => ({
      ...item,
      step: index + 1,
      order: index,
    }));
    setItems(updatedItems);
    try {
      await processStepsApi.reorder(
        updatedItems.map((item) => ({ id: item.id, order: item.order }))
      );
      // Also update the step numbers
      for (const item of updatedItems) {
        await processStepsApi.update(item.id, { step: item.step });
      }
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: ProcessStep) => {
    try {
      await processStepsApi.toggleActive(item.id, !item.isActive);
      setItems((prev) =>
        prev.map((s) => (s.id === item.id ? { ...s, isActive: !s.isActive } : s))
      );
      showToast(`Step ${item.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: ProcessStep) => {
    if (!confirm(`Delete "Step ${item.step}: ${item.title}"? This cannot be undone.`)) return;
    try {
      await processStepsApi.delete(item.id);
      setItems((prev) => prev.filter((s) => s.id !== item.id));
      showToast('Step deleted', 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<ProcessStep>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await processStepsApi.create({
          ...DEFAULT_ITEM,
          ...data,
          step: items.length + 1,
          order: items.length,
        } as Omit<ProcessStep, 'id' | 'createdAt' | 'updatedAt'>);
        setItems((prev) => [...prev, newItem]);
        showToast('Step created', 'success');
      } else if (editingItem) {
        const updated = await processStepsApi.update(editingItem.id, data);
        setItems((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        showToast('Step updated', 'success');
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
      step: items.length + 1,
      order: items.length,
      createdAt: '',
      updatedAt: '',
    } as ProcessStep);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Process Steps</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              4-Step Journey on How It Works page
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Step
        </button>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <ListOrdered className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No steps yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add the process steps to get started
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Step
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
              <div className="flex items-start p-4 gap-4">
                {/* Drag Handle */}
                <div className="pt-2 cursor-grab active:cursor-grabbing">
                  <GripVertical className="w-5 h-5 text-gray-400" />
                </div>

                {/* Step Number */}
                <div className="w-12 h-12 bg-brand-primary rounded-xl flex items-center justify-center text-white font-bold text-xl flex-shrink-0">
                  {item.step}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                      {item.title || 'Untitled'}
                    </h3>
                    {!item.isActive && (
                      <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-brand-primary font-medium mt-0.5">{item.subtitle}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                    {item.description}
                  </p>
                  {item.features.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {item.features.slice(0, 3).map((feature, idx) => (
                        <span key={idx} className="px-2 py-0.5 text-xs bg-brand-primary/10 text-brand-primary rounded">
                          {feature}
                        </span>
                      ))}
                      {item.features.length > 3 && (
                        <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                          +{item.features.length - 3} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Image Preview */}
                {item.image && (
                  <div className="w-20 h-14 rounded-lg overflow-hidden flex-shrink-0">
                    <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                  </div>
                )}

                {/* Actions */}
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
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingItem && (
          <ProcessStepEditModal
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
function ProcessStepEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: ProcessStep;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<ProcessStep>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    title: item.title || '',
    subtitle: item.subtitle || '',
    description: item.description || '',
    features: item.features || [],
    image: item.image || '',
  });
  const [newFeature, setNewFeature] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const addFeature = () => {
    if (newFeature.trim()) {
      setFormData((prev) => ({
        ...prev,
        features: [...prev.features, newFeature.trim()],
      }));
      setNewFeature('');
    }
  };

  const removeFeature = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index),
    }));
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.95 }}
        className="w-full max-w-2xl bg-white dark:bg-dark-bgSecondary rounded-xl shadow-2xl my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isCreating ? 'Add Step' : 'Edit Step'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Title *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Know Your Health"
              required
            />
          </div>

          {/* Subtitle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Subtitle *
            </label>
            <input
              type="text"
              value={formData.subtitle}
              onChange={(e) => setFormData((prev) => ({ ...prev, subtitle: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Assess & Understand"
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
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              placeholder="Describe this step..."
              required
            />
          </div>

          {/* Features */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Features
            </label>
            <div className="space-y-2 mb-2">
              {formData.features.map((feature, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 px-3 py-2 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg"
                >
                  <span className="flex-1 text-sm text-gray-700 dark:text-gray-300">{feature}</span>
                  <button
                    type="button"
                    onClick={() => removeFeature(index)}
                    className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newFeature}
                onChange={(e) => setNewFeature(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addFeature())}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Add a feature..."
              />
              <button
                type="button"
                onClick={addFeature}
                className="px-4 py-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-dark-border transition-colors"
              >
                Add
              </button>
            </div>
          </div>

          {/* Image URL */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Image URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={formData.image}
                onChange={(e) => setFormData((prev) => ({ ...prev, image: e.target.value }))}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="https://..."
              />
              {formData.image && (
                <div className="w-20 h-10 rounded-lg overflow-hidden flex-shrink-0 border border-gray-200 dark:border-dark-border">
                  <img src={formData.image} alt="Preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500">Optional. If empty, a default image will be used.</p>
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
              disabled={saving || !formData.title || !formData.subtitle || !formData.description}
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
