/**
 * FAQs Editor
 *
 * Manage FAQs with category filtering and drag-and-drop reordering.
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
  HelpCircle,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { faqsApi } from '@/services/firestoreSiteContent';
import { FAQ, FAQCategory } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';

const FAQ_CATEGORIES: { value: FAQCategory; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'programs', label: 'Programs' },
  { value: 'pricing', label: 'Pricing' },
  { value: 'technical', label: 'Technical' },
  { value: 'policies', label: 'Policies' },
];

const DEFAULT_FAQ: Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  question: '',
  answer: '',
  category: 'general',
  pages: ['/'],
};

export default function FAQsEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [editingItem, setEditingItem] = useState<FAQ | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<FAQCategory | 'all'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items } = await faqsApi.list();
      setFaqs(items.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading FAQs:', error);
      showToast('Failed to load FAQs', 'error');
    } finally {
      setLoading(false);
    }
  };

  const filteredFaqs = selectedCategory === 'all'
    ? faqs
    : faqs.filter((faq) => faq.category === selectedCategory);

  const handleReorder = async (newOrder: FAQ[]) => {
    // Update local state
    const updatedFaqs = [...faqs];
    newOrder.forEach((item, index) => {
      const idx = updatedFaqs.findIndex((f) => f.id === item.id);
      if (idx !== -1) {
        updatedFaqs[idx] = { ...updatedFaqs[idx], order: index };
      }
    });
    updatedFaqs.sort((a, b) => a.order - b.order);
    setFaqs(updatedFaqs);

    try {
      await faqsApi.reorder(
        newOrder.map((item, index) => ({ id: item.id, order: index }))
      );
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: FAQ) => {
    try {
      await faqsApi.toggleActive(item.id, !item.isActive);
      setFaqs((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, isActive: !f.isActive } : f))
      );
      showToast(`FAQ ${item.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: FAQ) => {
    if (!confirm('Delete this FAQ? This cannot be undone.')) return;
    try {
      await faqsApi.delete(item.id);
      setFaqs((prev) => prev.filter((f) => f.id !== item.id));
      showToast('FAQ deleted', 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<FAQ>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await faqsApi.create({
          ...DEFAULT_FAQ,
          ...data,
          order: faqs.length,
        } as Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'>);
        setFaqs((prev) => [...prev, newItem]);
        showToast('FAQ created', 'success');
      } else if (editingItem) {
        const updated = await faqsApi.update(editingItem.id, data);
        setFaqs((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
        showToast('FAQ updated', 'success');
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
      ...DEFAULT_FAQ,
      id: '',
      order: faqs.length,
      category: selectedCategory === 'all' ? 'general' : selectedCategory,
      createdAt: '',
      updatedAt: '',
    } as FAQ);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">FAQs</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage frequently asked questions
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add FAQ
        </button>
      </div>

      {/* Category Filter */}
      <div className="mb-6">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-brand-primary text-white'
                : 'bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border'
            }`}
          >
            All ({faqs.length})
          </button>
          {FAQ_CATEGORIES.map((cat) => {
            const count = faqs.filter((f) => f.category === cat.value).length;
            return (
              <button
                key={cat.value}
                onClick={() => setSelectedCategory(cat.value)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  selectedCategory === cat.value
                    ? 'bg-brand-primary text-white'
                    : 'bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* List */}
      {filteredFaqs.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <HelpCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
            {selectedCategory === 'all' ? 'No FAQs yet' : `No ${selectedCategory} FAQs`}
          </h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add your first FAQ to get started
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add FAQ
          </button>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={filteredFaqs}
          onReorder={handleReorder}
          className="space-y-3"
        >
          {filteredFaqs.map((item) => (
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
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`px-2 py-0.5 text-xs rounded ${
                            item.category === 'general' ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' :
                            item.category === 'programs' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                            item.category === 'pricing' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                            item.category === 'technical' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' :
                            'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                          }`}>
                            {FAQ_CATEGORIES.find((c) => c.value === item.category)?.label}
                          </span>
                          {!item.isActive && (
                            <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                              Hidden
                            </span>
                          )}
                        </div>
                        <h3 className="font-medium text-gray-900 dark:text-white pr-4">
                          {item.question || 'Untitled Question'}
                        </h3>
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
                        {expandedId === item.id ? (
                          <ChevronUp className="w-5 h-5 text-gray-400" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-gray-400" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Answer */}
                  <AnimatePresence>
                    {expandedId === item.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 pt-0">
                          <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
                            <p className="text-gray-600 dark:text-gray-300 whitespace-pre-wrap">
                              {item.answer}
                            </p>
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
          <FAQEditModal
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
function FAQEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: FAQ;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<FAQ>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    question: item.question || '',
    answer: item.answer || '',
    category: item.category || 'general',
    pages: item.pages || ['/'],
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const PAGE_OPTIONS = [
    { value: '/', label: 'Homepage' },
    { value: '/programs', label: 'Programs' },
    { value: '/pricing', label: 'Pricing' },
    { value: '/about', label: 'About' },
    { value: '/contact', label: 'Contact' },
    { value: '/facilities', label: 'Facilities' },
  ];

  const togglePage = (page: string) => {
    setFormData((prev) => ({
      ...prev,
      pages: prev.pages.includes(page)
        ? prev.pages.filter((p) => p !== page)
        : [...prev.pages, page],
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
            {isCreating ? 'Add FAQ' : 'Edit FAQ'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Category
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value as FAQCategory }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            >
              {FAQ_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          {/* Question */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Question *
            </label>
            <input
              type="text"
              value={formData.question}
              onChange={(e) => setFormData((prev) => ({ ...prev, question: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="What is the question?"
              required
            />
          </div>

          {/* Answer */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Answer *
            </label>
            <textarea
              value={formData.answer}
              onChange={(e) => setFormData((prev) => ({ ...prev, answer: e.target.value }))}
              rows={6}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              placeholder="The answer to the question..."
              required
            />
          </div>

          {/* Show on Pages */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Show on Pages
            </label>
            <div className="flex flex-wrap gap-2">
              {PAGE_OPTIONS.map((page) => (
                <button
                  key={page.value}
                  type="button"
                  onClick={() => togglePage(page.value)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                    formData.pages.includes(page.value)
                      ? 'bg-brand-primary text-white'
                      : 'bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border'
                  }`}
                >
                  {page.label}
                </button>
              ))}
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
              disabled={saving || !formData.question || !formData.answer}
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
