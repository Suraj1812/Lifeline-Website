/**
 * Testimonials Editor
 *
 * Manage customer testimonials with drag-and-drop reordering.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  Quote,
  X,
  Star,
  Play,
} from 'lucide-react';
import { testimonialsApi } from '@/services/firestoreSiteContent';
import { Testimonial } from '@/types/siteContent';
import SingleImageUpload from '@/components/admin/SingleImageUpload';
import { useToast } from '@/contexts/ToastContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import { STORY_PROGRAM_LABELS } from '@/utils/stories';

const DEFAULT_TESTIMONIAL: Omit<Testimonial, 'id' | 'createdAt' | 'updatedAt'> = {
  order: 0,
  isActive: true,
  name: '',
  location: '',
  image: '',
  text: '',
  rating: 5,
  program: '',
  outcome: '',
  duration: '',
  videoUrl: '',
  tags: [],
};

// The value of the last choice in the Program pick list. It is never saved.
const OTHER_PROGRAM = '__other__';

// How long the editor waits after the last change before it refreshes the site's own list.
const REFRESH_DELAY_MS = 500;

/**
 * The site keeps its own copy of the testimonial list (in this tab, for five minutes). After a
 * change in the editor, that copy is dropped and the list is loaded again, so this tab shows
 * the change at once.
 *
 * A drag saves a new order on every swap, so the refresh runs once, half a second after the
 * last change. Only one refresh runs at a time: a change that comes while one is running starts
 * one more when it ends, so an older answer cannot land on top of a newer one. Leaving the
 * page while a refresh is still waiting runs it at once.
 */
function useSiteTestimonialsRefresh(): () => void {
  const { invalidateCache, refetchTestimonials } = useSiteContent();
  const timer = useRef<number | null>(null);
  const isRunning = useRef(false);
  const isWantedAgain = useRef(false);

  const run = useCallback(async () => {
    if (isRunning.current) {
      isWantedAgain.current = true;
      return;
    }
    isRunning.current = true;
    try {
      do {
        isWantedAgain.current = false;
        invalidateCache('testimonials');
        await refetchTestimonials();
      } while (isWantedAgain.current);
    } catch (error: unknown) {
      console.error('Error refreshing the site testimonials:', error);
    } finally {
      isRunning.current = false;
    }
  }, [invalidateCache, refetchTestimonials]);

  useEffect(() => {
    return () => {
      if (timer.current === null) return;
      window.clearTimeout(timer.current);
      timer.current = null;
      void run();
    };
  }, [run]);

  return useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void run();
    }, REFRESH_DELAY_MS);
  }, [run]);
}

export default function TestimonialsEditor() {
  const navigate = useNavigate();
  const { showToast, error: showErrorToast } = useToast();
  const refreshSiteTestimonials = useSiteTestimonialsRefresh();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [editingItem, setEditingItem] = useState<Testimonial | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  // The record whose id was copied a moment ago. Its button says "Copied".
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const { items } = await testimonialsApi.list();
      setTestimonials(items.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading testimonials:', error);
      showToast('Failed to load testimonials', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: Testimonial[]) => {
    setTestimonials(newOrder);
    try {
      await testimonialsApi.reorder(
        newOrder.map((item, index) => ({ id: item.id, order: index }))
      );
      refreshSiteTestimonials();
    } catch (error) {
      console.error('Error reordering:', error);
      showToast('Failed to save order', 'error');
      loadData();
    }
  };

  const handleToggleActive = async (item: Testimonial) => {
    try {
      await testimonialsApi.toggleActive(item.id, !item.isActive);
      setTestimonials((prev) =>
        prev.map((t) => (t.id === item.id ? { ...t, isActive: !t.isActive } : t))
      );
      showToast(`Testimonial ${item.isActive ? 'hidden' : 'shown'}`, 'success');
      refreshSiteTestimonials();
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleDelete = async (item: Testimonial) => {
    if (!confirm(`Delete testimonial from "${item.name}"? This cannot be undone.`)) return;
    try {
      await testimonialsApi.delete(item.id);
      setTestimonials((prev) => prev.filter((t) => t.id !== item.id));
      showToast('Testimonial deleted', 'success');
      refreshSiteTestimonials();
    } catch (error) {
      console.error('Error deleting:', error);
      showToast('Failed to delete', 'error');
    }
  };

  const handleSave = async (data: Partial<Testimonial>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newItem = await testimonialsApi.create({
          ...DEFAULT_TESTIMONIAL,
          ...data,
          order: testimonials.length,
        } as Omit<Testimonial, 'id' | 'createdAt' | 'updatedAt'>);
        setTestimonials((prev) => [...prev, newItem]);
        showToast('Testimonial created', 'success');
        refreshSiteTestimonials();
      } else if (editingItem) {
        const updated = await testimonialsApi.update(editingItem.id, data);
        setTestimonials((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
        showToast('Testimonial updated', 'success');
        refreshSiteTestimonials();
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

  // Staff need a story's id to pin the story on a program page.
  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 2000);
    } catch (error: unknown) {
      console.error('Error copying id:', error);
      showErrorToast('Could not copy the id', 'Select the id and copy it by hand.');
    }
  };

  const startCreate = () => {
    setIsCreating(true);
    setEditingItem({
      ...DEFAULT_TESTIMONIAL,
      id: '',
      order: testimonials.length,
      createdAt: '',
      updatedAt: '',
    } as Testimonial);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Testimonials</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage customer success stories
            </p>
          </div>
        </div>
        <button
          onClick={startCreate}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Testimonial
        </button>
      </div>

      {/* List */}
      {testimonials.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Quote className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No testimonials yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add your first testimonial to get started
          </p>
          <button
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Testimonial
          </button>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={testimonials}
          onReorder={handleReorder}
          className="space-y-4"
        >
          {testimonials.map((item) => (
            <Reorder.Item
              key={item.id}
              value={item}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden"
            >
              <div className="flex items-stretch">
                {/* Drag Handle */}
                <div className="flex items-center px-3 bg-gray-50 dark:bg-dark-bgTertiary cursor-grab active:cursor-grabbing">
                  <GripVertical className="w-5 h-5 text-gray-400" />
                </div>

                {/* Avatar */}
                <div className="w-20 h-20 flex-shrink-0 bg-gray-100 dark:bg-dark-bgTertiary m-3 rounded-full overflow-hidden">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400 text-2xl font-semibold">
                      {(typeof item.name === 'string' ? item.name : '').charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 p-4 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-gray-900 dark:text-white">
                          {item.name || 'Unnamed'}
                        </h3>
                        {!item.isActive && (
                          <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                            Hidden
                          </span>
                        )}
                        {item.videoUrl && (
                          <Play className="w-4 h-4 text-brand-primary" />
                        )}
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {item.location} • {item.program}
                      </p>
                      <div className="flex items-center gap-2 mt-1 text-xs text-gray-500 dark:text-gray-400">
                        <span>
                          Id: <code className="select-all">{item.id}</code>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyId(item.id)}
                          className="px-2 py-0.5 border border-gray-300 dark:border-dark-border rounded text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors"
                        >
                          {copiedId === item.id ? 'Copied' : 'Copy id'}
                        </button>
                      </div>
                      <div className="flex items-center gap-1 mt-1">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3 h-3 ${i < item.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
                          />
                        ))}
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 line-clamp-2">
                        "{item.text}"
                      </p>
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
          <TestimonialEditModal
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
function TestimonialEditModal({
  item,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  item: Testimonial;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<Testimonial>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    name: item.name || '',
    location: item.location || '',
    image: item.image || '',
    text: item.text || '',
    rating: item.rating || 5,
    program: item.program || '',
    outcome: item.outcome || '',
    duration: item.duration || '',
    videoUrl: item.videoUrl || '',
    tags: item.tags || [],
  });
  const [tagInput, setTagInput] = useState('');
  // True when the program is typed by hand: "Other…" was chosen, or the record holds a name
  // that is not in the pick list.
  const [isOtherProgram, setIsOtherProgram] = useState(
    () => Boolean(item.program) && !STORY_PROGRAM_LABELS.includes(item.program)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const addTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData((prev) => ({ ...prev, tags: [...prev.tags, tagInput.trim()] }));
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setFormData((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }));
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
            {isCreating ? 'Add Testimonial' : 'Edit Testimonial'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Photo */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Photo
            </label>
            <SingleImageUpload
              value={formData.image}
              onChange={(url) => setFormData((prev) => ({ ...prev, image: url || '' }))}
              folder="site-content/testimonials"
              aspectRatio="square"
              maxDimension={720}
              maxBytes={100 * 1024}
            />
          </div>

          {/* Name & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="John Doe"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Location
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData((prev) => ({ ...prev, location: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="New York, NY"
              />
            </div>
          </div>

          {/* Testimonial Text */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Testimonial Text *
            </label>
            <textarea
              value={formData.text}
              onChange={(e) => setFormData((prev) => ({ ...prev, text: e.target.value }))}
              rows={4}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              placeholder="Their testimonial..."
              required
            />
          </div>

          {/* Rating */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Rating
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, rating: star }))}
                  className="p-1"
                >
                  <Star
                    className={`w-6 h-6 ${star <= formData.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Program Details */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Program
              </label>
              <select
                value={isOtherProgram ? OTHER_PROGRAM : formData.program}
                onChange={(e) => {
                  const choice = e.target.value;
                  setIsOtherProgram(choice === OTHER_PROGRAM);
                  setFormData((prev) => ({ ...prev, program: choice === OTHER_PROGRAM ? '' : choice }));
                }}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              >
                <option value="">Choose a program</option>
                {STORY_PROGRAM_LABELS.map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
                <option value={OTHER_PROGRAM}>Other…</option>
              </select>
              {isOtherProgram && (
                <input
                  type="text"
                  value={formData.program}
                  onChange={(e) => setFormData((prev) => ({ ...prev, program: e.target.value }))}
                  className="w-full mt-2 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="TYH Residential"
                  aria-label="Other program name"
                />
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Outcome
              </label>
              <input
                type="text"
                value={formData.outcome}
                onChange={(e) => setFormData((prev) => ({ ...prev, outcome: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Lost 20 lbs"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Duration
              </label>
              <input
                type="text"
                value={formData.duration}
                onChange={(e) => setFormData((prev) => ({ ...prev, duration: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="14 days"
              />
            </div>
          </div>

          {/* Video URL */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Video URL (optional)
            </label>
            <input
              type="url"
              value={formData.videoUrl}
              onChange={(e) => setFormData((prev) => ({ ...prev, videoUrl: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="https://youtube.com/..."
            />
          </div>

          {/* Tags */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Tags
            </label>
            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Add tag..."
              />
              <button
                type="button"
                onClick={addTag}
                className="px-4 py-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-dark-border transition-colors"
              >
                Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {formData.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-brand-primary/10 text-brand-primary text-sm rounded-full"
                >
                  {tag}
                  <button type="button" onClick={() => removeTag(tag)}>
                    <X className="w-3 h-3" />
                  </button>
                </span>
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
              disabled={saving || !formData.name || !formData.text}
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
