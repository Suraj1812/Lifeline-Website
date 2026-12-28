/**
 * Page Sections Editor
 *
 * Generic editor for managing page sections (hero, content sections) for any page.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
  FileText,
  X,
  Image,
  Link as LinkIcon,
} from 'lucide-react';
import { pageSectionsApi } from '@/services/firestorePageContent';
import { PageSection } from '@/types/pageContent';
import SingleImageUpload from '@/components/admin/SingleImageUpload';
import { useToast } from '@/contexts/ToastContext';

const PAGE_CONFIGS: Record<string, { title: string; description: string }> = {
  facilities: {
    title: 'Facilities Page Sections',
    description: 'Manage hero and content sections for the Facilities page',
  },
  about: {
    title: 'About Page Sections',
    description: 'Manage hero, origins, philosophy, impact, and digitisation sections',
  },
  contact: {
    title: 'Contact Page Sections',
    description: 'Manage hero and content sections for the Contact page',
  },
  testimonials: {
    title: 'Testimonials Page Sections',
    description: 'Manage hero, video, written, honesty, and CTA sections',
  },
  app: {
    title: 'App Page Sections',
    description: 'Manage hero and content sections for the App page',
  },
};

const DEFAULT_ITEM: Omit<PageSection, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  pageId: '',
  sectionId: '',
  title: '',
  subtitle: '',
  description: '',
  content: '',
  imageUrl: '',
  buttonText: '',
  buttonLink: '',
};

export default function PageSectionsEditor() {
  const navigate = useNavigate();
  const { pageId = 'facilities' } = useParams<{ pageId: string }>();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [items, setItems] = useState<PageSection[]>([]);
  const [editingItem, setEditingItem] = useState<PageSection | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const pageConfig = PAGE_CONFIGS[pageId] || {
    title: `${pageId.charAt(0).toUpperCase() + pageId.slice(1)} Page Sections`,
    description: `Manage sections for the ${pageId} page`,
  };

  useEffect(() => {
    loadData();
  }, [pageId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items: data } = await pageSectionsApi.list();
      // Filter by pageId and sort by order
      const filteredItems = data
        .filter((item) => item.pageId === pageId)
        .sort((a, b) => a.order - b.order);
      setItems(filteredItems);
    } catch (error) {
      console.error('Error loading page sections:', error);
      showToast('Failed to load sections', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: PageSection[]) => {
    setItems(newOrder);
    try {
      await pageSectionsApi.reorder(
        newOrder.map((item, index) => ({ id: item.id, order: index }))
      );
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: PageSection) => {
    try {
      await pageSectionsApi.toggleActive(item.id, !item.isActive);
      setItems((prev) =>
        prev.map((s) => (s.id === item.id ? { ...s, isActive: !s.isActive } : s))
      );
      showToast(`Section ${item.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: PageSection) => {
    if (!confirm(`Delete "${item.sectionId}" section? This cannot be undone.`)) return;
    try {
      await pageSectionsApi.delete(item.id);
      setItems((prev) => prev.filter((s) => s.id !== item.id));
      showToast('Section deleted', 'success');
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<PageSection>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await pageSectionsApi.create({
          ...DEFAULT_ITEM,
          ...data,
          pageId,
          order: items.length,
        } as Omit<PageSection, 'id' | 'createdAt' | 'updatedAt'>);
        setItems((prev) => [...prev, newItem]);
        showToast('Section created', 'success');
      } else if (editingItem) {
        const updated = await pageSectionsApi.update(editingItem.id, data);
        setItems((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        showToast('Section updated', 'success');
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
      pageId,
      order: items.length,
      createdAt: '',
      updatedAt: '',
    } as PageSection);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{pageConfig.title}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {pageConfig.description}
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Section
        </button>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No sections yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add your first page section to get started, or seed from the dashboard.
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Section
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

                {/* Preview Image or Icon */}
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="w-16 h-12 rounded-lg object-cover mr-4"
                  />
                ) : (
                  <div className="w-16 h-12 flex-shrink-0 bg-brand-primary/10 text-brand-primary rounded-lg flex items-center justify-center mr-4">
                    <FileText className="w-6 h-6" />
                  </div>
                )}

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-xs bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary rounded font-medium">
                      {item.sectionId}
                    </span>
                    {!item.isActive && (
                      <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                        Hidden
                      </span>
                    )}
                  </div>
                  <h3 className="font-medium text-gray-900 dark:text-white mt-1">
                    {item.title || 'Untitled'}
                  </h3>
                  {item.subtitle && (
                    <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-1">
                      {item.subtitle}
                    </p>
                  )}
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
          <SectionEditModal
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
function SectionEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: PageSection;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<PageSection>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    sectionId: item.sectionId || '',
    title: item.title || '',
    subtitle: item.subtitle || '',
    description: item.description || '',
    content: item.content || '',
    imageUrl: item.imageUrl || '',
    buttonText: item.buttonText || '',
    buttonLink: item.buttonLink || '',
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
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary z-10">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {isCreating ? 'Add Section' : 'Edit Section'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Section ID */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Section ID *
            </label>
            <input
              type="text"
              value={formData.sectionId}
              onChange={(e) => setFormData((prev) => ({ ...prev, sectionId: e.target.value.toLowerCase().replace(/\s+/g, '-') }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="e.g., hero, origins, philosophy"
              required
            />
            <p className="text-xs text-gray-500 mt-1">Unique identifier for this section (lowercase, no spaces)</p>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Title
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Section title"
            />
          </div>

          {/* Subtitle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Subtitle / Badge Text
            </label>
            <input
              type="text"
              value={formData.subtitle}
              onChange={(e) => setFormData((prev) => ({ ...prev, subtitle: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Subtitle or badge text"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              rows={3}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              placeholder="Main description text..."
            />
          </div>

          {/* Additional Content */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Additional Content
            </label>
            <textarea
              value={formData.content}
              onChange={(e) => setFormData((prev) => ({ ...prev, content: e.target.value }))}
              rows={4}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              placeholder="Additional content or second paragraph..."
            />
          </div>

          {/* Image */}
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              <Image className="w-4 h-4" />
              Background / Section Image
            </label>
            <SingleImageUpload
              value={formData.imageUrl}
              onChange={(url) => setFormData((prev) => ({ ...prev, imageUrl: url || '' }))}
              folder="site-content/page-sections"
              aspectRatio="video"
            />
          </div>

          {/* Button Text & Link */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                <LinkIcon className="w-4 h-4" />
                Button Text
              </label>
              <input
                type="text"
                value={formData.buttonText}
                onChange={(e) => setFormData((prev) => ({ ...prev, buttonText: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="e.g., Learn More"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Button Link
              </label>
              <input
                type="text"
                value={formData.buttonLink}
                onChange={(e) => setFormData((prev) => ({ ...prev, buttonLink: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="e.g., /contact"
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
              disabled={saving || !formData.sectionId}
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
