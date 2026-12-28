/**
 * Navigation Editor
 *
 * Manage navigation menu items with drag-and-drop reordering.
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
  Menu,
  X,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { navigationApi } from '@/services/firestoreSiteContent';
import { NavigationItem, NavigationChild } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';

const DEFAULT_ITEM: Omit<NavigationItem, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  label: '',
  labelKey: '',
  href: '',
  children: [],
  showInHeader: true,
  showInFooter: false,
  showInMobile: true,
  authRequired: false,
  guestOnly: false,
};

export default function NavigationEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<NavigationItem[]>([]);
  const [editingItem, setEditingItem] = useState<NavigationItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items: data } = await navigationApi.list();
      setItems(data.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading navigation:', error);
      showToast('Failed to load navigation', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: NavigationItem[]) => {
    setItems(newOrder);
    try {
      await navigationApi.reorder(
        newOrder.map((item, index) => ({ id: item.id, order: index }))
      );
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: NavigationItem) => {
    try {
      await navigationApi.toggleActive(item.id, !item.isActive);
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isActive: !n.isActive } : n))
      );
      showToast(`Nav item ${item.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: NavigationItem) => {
    if (!confirm(`Delete "${item.label}"? This cannot be undone.`)) return;
    try {
      await navigationApi.delete(item.id);
      setItems((prev) => prev.filter((n) => n.id !== item.id));
      showToast('Nav item deleted', 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<NavigationItem>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await navigationApi.create({
          ...DEFAULT_ITEM,
          ...data,
          order: items.length,
        } as Omit<NavigationItem, 'id' | 'createdAt' | 'updatedAt'>);
        setItems((prev) => [...prev, newItem]);
        showToast('Nav item created', 'success');
      } else if (editingItem) {
        const updated = await navigationApi.update(editingItem.id, data);
        setItems((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        showToast('Nav item updated', 'success');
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
    } as NavigationItem);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Navigation Menu</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage header and footer navigation links
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Item
        </button>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Menu className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No nav items yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add your first navigation item
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={items}
          onReorder={handleReorder}
          className="space-y-3"
        >
          {items.map((item) => (
            <Reorder.Item
              key={item.id}
              value={item}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden"
            >
              <div className="flex items-start">
                {/* Drag Handle */}
                <div className="flex items-center px-3 py-4 bg-gray-50 dark:bg-dark-bgTertiary cursor-grab active:cursor-grabbing">
                  <GripVertical className="w-5 h-5 text-gray-400" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div
                    className="p-4 cursor-pointer"
                    onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-medium text-gray-900 dark:text-white">
                            {item.label || 'Untitled'}
                          </h3>
                          {!item.isActive && (
                            <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                              Hidden
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <ExternalLink className="w-3 h-3" />
                            {item.href || '/'}
                          </span>
                          <div className="flex items-center gap-2">
                            {item.showInHeader && (
                              <span className="px-1.5 py-0.5 text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded">
                                Header
                              </span>
                            )}
                            {item.showInFooter && (
                              <span className="px-1.5 py-0.5 text-xs bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded">
                                Footer
                              </span>
                            )}
                            {item.showInMobile && (
                              <Smartphone className="w-3 h-3 text-gray-400" />
                            )}
                          </div>
                          {item.children && item.children.length > 0 && (
                            <span className="text-xs text-gray-400">
                              {item.children.length} children
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleToggleActive(item); }}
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
                          onClick={(e) => { e.stopPropagation(); setEditingItem(item); }}
                          className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(item); }}
                          className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        {item.children && item.children.length > 0 && (
                          expandedId === item.id ? (
                            <ChevronUp className="w-5 h-5 text-gray-400" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-gray-400" />
                          )
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Children */}
                  <AnimatePresence>
                    {expandedId === item.id && item.children && item.children.length > 0 && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 pt-0">
                          <div className="space-y-2 pl-4 border-l-2 border-gray-200 dark:border-dark-border">
                            {item.children.map((child, idx) => (
                              <div
                                key={idx}
                                className="p-3 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg"
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                                      {child.label}
                                    </span>
                                    <span className="ml-2 text-xs text-gray-500">
                                      {child.href}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editingItem && (
          <NavEditModal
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
function NavEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: NavigationItem;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<NavigationItem>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    label: item.label || '',
    labelKey: item.labelKey || '',
    href: item.href || '',
    children: item.children || [],
    showInHeader: item.showInHeader ?? true,
    showInFooter: item.showInFooter ?? false,
    showInMobile: item.showInMobile ?? true,
    authRequired: item.authRequired ?? false,
    guestOnly: item.guestOnly ?? false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const addChild = () => {
    setFormData((prev) => ({
      ...prev,
      children: [...prev.children, { label: '', labelKey: '', href: '', order: prev.children.length }],
    }));
  };

  const updateChild = (index: number, updates: Partial<NavigationChild>) => {
    setFormData((prev) => ({
      ...prev,
      children: prev.children.map((child, i) => (i === index ? { ...child, ...updates } : child)),
    }));
  };

  const removeChild = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      children: prev.children.filter((_, i) => i !== index),
    }));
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
            {isCreating ? 'Add Nav Item' : 'Edit Nav Item'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Label & Href */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Label *
              </label>
              <input
                type="text"
                value={formData.label}
                onChange={(e) => setFormData((prev) => ({ ...prev, label: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Programs"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                URL Path *
              </label>
              <input
                type="text"
                value={formData.href}
                onChange={(e) => setFormData((prev) => ({ ...prev, href: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="/programs"
                required
              />
            </div>
          </div>

          {/* i18n Key */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Translation Key (i18n)
            </label>
            <input
              type="text"
              value={formData.labelKey}
              onChange={(e) => setFormData((prev) => ({ ...prev, labelKey: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="nav.programs (optional)"
            />
          </div>

          {/* Visibility Options */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Show In
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.showInHeader}
                  onChange={(e) => setFormData((prev) => ({ ...prev, showInHeader: e.target.checked }))}
                  className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Header</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.showInFooter}
                  onChange={(e) => setFormData((prev) => ({ ...prev, showInFooter: e.target.checked }))}
                  className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Footer</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.showInMobile}
                  onChange={(e) => setFormData((prev) => ({ ...prev, showInMobile: e.target.checked }))}
                  className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Mobile Menu</span>
              </label>
            </div>
          </div>

          {/* Auth Options */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Visibility Rules
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.authRequired}
                  onChange={(e) => setFormData((prev) => ({ ...prev, authRequired: e.target.checked, guestOnly: false }))}
                  className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Logged In Only</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.guestOnly}
                  onChange={(e) => setFormData((prev) => ({ ...prev, guestOnly: e.target.checked, authRequired: false }))}
                  className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Guests Only</span>
              </label>
            </div>
          </div>

          {/* Dropdown Children */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Dropdown Items
              </label>
              <button
                type="button"
                onClick={addChild}
                className="text-sm text-brand-primary hover:underline"
              >
                + Add Dropdown Item
              </button>
            </div>
            {formData.children.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 italic">
                No dropdown items. This will be a simple link.
              </p>
            ) : (
              <div className="space-y-3">
                {formData.children.map((child, index) => (
                  <div
                    key={index}
                    className="p-3 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={child.label}
                          onChange={(e) => updateChild(index, { label: e.target.value })}
                          className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                          placeholder="Label"
                        />
                        <input
                          type="text"
                          value={child.href}
                          onChange={(e) => updateChild(index, { href: e.target.value })}
                          className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                          placeholder="/path"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeChild(index)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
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
              disabled={saving || !formData.label || !formData.href}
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
