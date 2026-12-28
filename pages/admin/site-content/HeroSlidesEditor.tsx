/**
 * Hero Slides Editor
 *
 * Manage homepage hero carousel slides with drag-and-drop reordering.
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
  Image,
  X,
  ExternalLink,
} from 'lucide-react';
import { heroSlidesApi } from '@/services/firestoreSiteContent';
import { HeroSlide } from '@/types/siteContent';
import SingleImageUpload from '@/components/admin/SingleImageUpload';
import { useToast } from '@/contexts/ToastContext';

export default function HeroSlidesEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Load slides on mount
  useEffect(() => {
    loadSlides();
  }, []);

  const loadSlides = async () => {
    setLoading(true);
    try {
      const { items } = await heroSlidesApi.list();
      setSlides(items.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading hero slides:', error);
      showToast('Failed to load hero slides', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (newOrder: HeroSlide[]) => {
    setSlides(newOrder);
    try {
      await heroSlidesApi.reorder(
        newOrder.map((slide, index) => ({ id: slide.id, order: index }))
      );
    } catch (error) {
      console.error('Error reordering slides:', error);
      showToast('Failed to save order', 'error');
      loadSlides(); // Reload to reset order
    }
  };

  const handleToggleActive = async (slide: HeroSlide) => {
    try {
      await heroSlidesApi.toggleActive(slide.id, !slide.isActive);
      setSlides((prev) =>
        prev.map((s) => (s.id === slide.id ? { ...s, isActive: !s.isActive } : s))
      );
      showToast(`Slide ${slide.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling slide:', error);
      showToast('Failed to update slide', 'error');
    }
  };

  const handleDelete = async (slide: HeroSlide) => {
    if (!confirm(`Delete slide "${slide.title}"? This cannot be undone.`)) return;
    try {
      await heroSlidesApi.delete(slide.id);
      setSlides((prev) => prev.filter((s) => s.id !== slide.id));
      showToast('Slide deleted', 'success');
    } catch (error) {
      console.error('Error deleting slide:', error);
      showToast('Failed to delete slide', 'error');
    }
  };

  const handleSaveSlide = async (slideData: Partial<HeroSlide>) => {
    setSaving(true);
    try {
      if (isCreating) {
        const newSlide = await heroSlidesApi.create({
          ...slideData,
          order: slides.length,
          isActive: true,
        } as Omit<HeroSlide, 'id' | 'createdAt' | 'updatedAt'>);
        setSlides((prev) => [...prev, newSlide]);
        showToast('Slide created', 'success');
      } else if (editingSlide) {
        const updated = await heroSlidesApi.update(editingSlide.id, slideData);
        setSlides((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        showToast('Slide updated', 'success');
      }
      setEditingSlide(null);
      setIsCreating(false);
    } catch (error) {
      console.error('Error saving slide:', error);
      showToast('Failed to save slide', 'error');
    } finally {
      setSaving(false);
    }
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Hero Slides</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage homepage carousel banners
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            setIsCreating(true);
            setEditingSlide({
              id: '',
              order: slides.length,
              isActive: true,
              subtitle: '',
              title: '',
              description: '',
              image: '',
              cta: { text: '', href: '' },
              createdAt: '',
              updatedAt: '',
            });
          }}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Slide
        </button>
      </div>

      {/* Slides List */}
      {slides.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Image className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No hero slides yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Create your first hero slide to get started
          </p>
          <button
            onClick={() => {
              setIsCreating(true);
              setEditingSlide({
                id: '',
                order: 0,
                isActive: true,
                subtitle: '',
                title: '',
                description: '',
                image: '',
                cta: { text: '', href: '' },
                createdAt: '',
                updatedAt: '',
              });
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Slide
          </button>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={slides}
          onReorder={handleReorder}
          className="space-y-4"
        >
          {slides.map((slide) => (
            <Reorder.Item
              key={slide.id}
              value={slide}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden"
            >
              <div className="flex items-stretch">
                {/* Drag Handle */}
                <div className="flex items-center px-3 bg-gray-50 dark:bg-dark-bgTertiary cursor-grab active:cursor-grabbing">
                  <GripVertical className="w-5 h-5 text-gray-400" />
                </div>

                {/* Thumbnail */}
                <div className="w-32 h-24 flex-shrink-0 bg-gray-100 dark:bg-dark-bgTertiary">
                  {slide.image ? (
                    <img
                      src={slide.image}
                      alt={slide.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Image className="w-8 h-8 text-gray-400" />
                    </div>
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 p-4 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-gray-900 dark:text-white truncate">
                          {slide.title || 'Untitled Slide'}
                        </h3>
                        {!slide.isActive && (
                          <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                            Hidden
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400 truncate mt-1">
                        {slide.subtitle}
                      </p>
                      {slide.cta?.href && (
                        <p className="text-xs text-brand-primary mt-1 flex items-center gap-1">
                          <ExternalLink className="w-3 h-3" />
                          {slide.cta.href}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => handleToggleActive(slide)}
                        className={`p-2 rounded-lg transition-colors ${
                          slide.isActive
                            ? 'text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20'
                            : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary'
                        }`}
                        title={slide.isActive ? 'Hide slide' : 'Show slide'}
                      >
                        {slide.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => setEditingSlide(slide)}
                        className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                        title="Edit slide"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(slide)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        title="Delete slide"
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
        {editingSlide && (
          <SlideEditModal
            slide={editingSlide}
            isCreating={isCreating}
            saving={saving}
            onSave={handleSaveSlide}
            onClose={() => {
              setEditingSlide(null);
              setIsCreating(false);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Slide Edit Modal
function SlideEditModal({
  slide,
  isCreating,
  saving,
  onSave,
  onClose,
}: {
  slide: HeroSlide;
  isCreating: boolean;
  saving: boolean;
  onSave: (data: Partial<HeroSlide>) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    subtitle: slide.subtitle || '',
    title: slide.title || '',
    secondHeading: slide.secondHeading || '',
    // Slides saved before this field existed colour Health, Lives or Work; undefined keeps that until someone types.
    accentWord: slide.accentWord,
    description: slide.description || '',
    image: slide.image || '',
    cta: slide.cta || { text: '', href: '' },
    secondaryCta: slide.secondaryCta || undefined,
  });
  const [showSecondaryCta, setShowSecondaryCta] = useState(!!slide.secondaryCta);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...formData,
      secondaryCta: showSecondaryCta ? formData.secondaryCta : undefined,
    });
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
            {isCreating ? 'Add Hero Slide' : 'Edit Hero Slide'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Image */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Background Image
            </label>
            <SingleImageUpload
              value={formData.image}
              onChange={(url) => setFormData((prev) => ({ ...prev, image: url || '' }))}
              folder="site-content/hero-slides"
              aspectRatio="video"
            />
          </div>

          {/* Subtitle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Subtitle (Badge)
            </label>
            <input
              type="text"
              value={formData.subtitle}
              onChange={(e) => setFormData((prev) => ({ ...prev, subtitle: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent uppercase"
              placeholder="SIMPLE HABITS, BIG RESULTS"
            />
            <p className="mt-1 text-xs text-gray-500">Displayed as a badge above the title</p>
          </div>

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
              placeholder="Transform Your Health"
              required
            />
            <p className="mt-1 text-xs text-gray-500">
              The first slide's title is the page's main heading (H1). On the other slides it is an H2.
            </p>
          </div>

          {/* Second heading */}
          <div>
            <label htmlFor="hero-second-heading" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Second heading
            </label>
            <input
              id="hero-second-heading"
              type="text"
              value={formData.secondHeading}
              onChange={(e) => setFormData((prev) => ({ ...prev, secondHeading: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="At-Home and Residential Wellness Programs"
            />
            <p className="mt-1 text-xs text-gray-500">
              The line under the title (H2 on the first slide, H3 on the others). Leave it empty for no line.
            </p>
          </div>

          {/* Green word */}
          <div>
            <label htmlFor="hero-accent-word" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Green word
            </label>
            <input
              id="hero-accent-word"
              type="text"
              value={formData.accentWord ?? ''}
              onChange={(e) => setFormData((prev) => ({ ...prev, accentWord: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Wellness"
            />
            <p className="mt-1 text-xs text-gray-500">One word of the title to show in green. Leave it empty for an all-white title.</p>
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
              placeholder="A brief description for the slide..."
            />
          </div>

          {/* Primary CTA */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Primary Button
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                value={formData.cta.text}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, cta: { ...prev.cta, text: e.target.value } }))
                }
                className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Button Text"
              />
              <input
                type="text"
                value={formData.cta.href}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, cta: { ...prev.cta, href: e.target.value } }))
                }
                className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="/programs"
              />
            </div>
          </div>

          {/* Secondary CTA */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Secondary Button
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowSecondaryCta(!showSecondaryCta);
                  if (!showSecondaryCta) {
                    setFormData((prev) => ({
                      ...prev,
                      secondaryCta: { text: '', href: '' },
                    }));
                  }
                }}
                className="text-sm text-brand-primary hover:underline"
              >
                {showSecondaryCta ? 'Remove' : 'Add Secondary Button'}
              </button>
            </div>
            {showSecondaryCta && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={formData.secondaryCta?.text || ''}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      secondaryCta: { ...prev.secondaryCta!, text: e.target.value },
                    }))
                  }
                  className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="Button Text"
                />
                <input
                  type="text"
                  value={formData.secondaryCta?.href || ''}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      secondaryCta: { ...prev.secondaryCta!, href: e.target.value },
                    }))
                  }
                  className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="/contact"
                />
                <div className="sm:col-span-2">
                  <label htmlFor="hero-secondary-phone" className="sr-only">Phone number to call on phones</label>
                  <input
                    id="hero-secondary-phone"
                    type="tel"
                    value={formData.secondaryCta?.phone || ''}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        secondaryCta: { ...prev.secondaryCta!, phone: e.target.value },
                      }))
                    }
                    className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    placeholder="+1-309-289-2150"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Optional. On phones the button calls this number. On laptops it opens the link above.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Preview */}
          {formData.image && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Preview
              </label>
              <div className="relative aspect-video rounded-lg overflow-hidden bg-gray-900">
                <img
                  src={formData.image}
                  alt="Preview"
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
                <div className="absolute inset-0 flex items-center p-8">
                  <div className="max-w-md">
                    {formData.subtitle && (
                      <p className="text-xs text-white/80 tracking-widest mb-2">
                        {formData.subtitle.toUpperCase()}
                      </p>
                    )}
                    <h3 className="text-2xl font-bold text-white mb-2">{formData.title || 'Title'}</h3>
                    {formData.secondHeading && (
                      <p className="text-sm font-medium text-white/90 mb-2">{formData.secondHeading}</p>
                    )}
                    <p className="text-sm text-white/80 line-clamp-2">{formData.description}</p>
                    {formData.cta.text && (
                      <div className="flex gap-3 mt-4">
                        <span className="px-4 py-2 bg-brand-primary text-white text-sm rounded-lg">
                          {formData.cta.text}
                        </span>
                        {showSecondaryCta && formData.secondaryCta?.text && (
                          <span className="px-4 py-2 border border-white/30 text-white text-sm rounded-lg">
                            {formData.secondaryCta.text}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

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
              disabled={saving || !formData.title}
              className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {isCreating ? 'Create Slide' : 'Save Changes'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
