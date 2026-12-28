/**
 * Policy Page Editor
 *
 * Edit policy pages (Terms of Use, Privacy Policy, Shipping & Returns).
 * Note: This uses dangerouslySetInnerHTML for admin content preview which is
 * safe here since content is admin-authored. For public display, ensure
 * content is sanitized with DOMPurify.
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
  FileText,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { policiesApi } from '@/services/firestoreSiteContent';
import { PolicyPage, PolicySection } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';

interface PolicyPageEditorProps {
  policyType: 'terms' | 'privacy' | 'shipping';
}

const POLICY_CONFIG = {
  terms: {
    slug: 'terms-of-use',
    title: 'Terms of Use',
    description: 'Website terms and conditions',
  },
  privacy: {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    description: 'Data privacy information',
  },
  shipping: {
    slug: 'shipping-returns',
    title: 'Shipping & Returns',
    description: 'Shipping and return policies',
  },
};

export default function PolicyPageEditor({ policyType }: PolicyPageEditorProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [policy, setPolicy] = useState<PolicyPage | null>(null);
  const [editingSection, setEditingSection] = useState<PolicySection | null>(null);
  const [isCreatingSection, setIsCreatingSection] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const config = POLICY_CONFIG[policyType];

  useEffect(() => {
    loadData();
  }, [policyType]);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await policiesApi.getBySlug(config.slug);
      setPolicy(data);
    } catch (error) {
      console.error('Error loading policy:', error);
      // Initialize with default if not found
      setPolicy({
        id: '',
        slug: config.slug,
        title: config.title,
        isPublished: true,
        lastUpdated: new Date().toISOString().split('T')[0],
        sections: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSavePolicy = async () => {
    if (!policy) return;
    setSaving(true);
    try {
      if (policy.id) {
        await policiesApi.update(policy.id, {
          ...policy,
          lastUpdated: new Date().toISOString().split('T')[0],
        });
      } else {
        const created = await policiesApi.create({
          ...policy,
          lastUpdated: new Date().toISOString().split('T')[0],
        });
        setPolicy(created);
      }
      showToast('Policy saved', 'success');
    } catch (error) {
      console.error('Error saving policy:', error);
      showToast('Failed to save policy', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReorderSections = (newOrder: PolicySection[]) => {
    if (!policy) return;
    const updatedSections = newOrder.map((section, index) => ({
      ...section,
      order: index,
    }));
    setPolicy({ ...policy, sections: updatedSections });
  };

  const handleAddSection = () => {
    setIsCreatingSection(true);
    setEditingSection({
      id: `section-${Date.now()}`,
      order: policy?.sections.length || 0,
      heading: '',
      content: '',
    });
  };

  const handleSaveSection = (sectionData: PolicySection) => {
    if (!policy) return;

    if (isCreatingSection) {
      setPolicy({
        ...policy,
        sections: [...policy.sections, sectionData],
      });
    } else {
      setPolicy({
        ...policy,
        sections: policy.sections.map((s) => (s.id === sectionData.id ? sectionData : s)),
      });
    }
    setEditingSection(null);
    setIsCreatingSection(false);
  };

  const handleDeleteSection = (sectionId: string) => {
    if (!policy) return;
    if (!confirm('Delete this section? This cannot be undone.')) return;
    setPolicy({
      ...policy,
      sections: policy.sections.filter((s) => s.id !== sectionId),
    });
  };

  // Safe text preview without HTML rendering
  const getPlainText = (html: string): string => {
    // A DOMParser document runs nothing; a div does (an <img onerror> fires even off the page).
    return new DOMParser().parseFromString(html, 'text/html').body.textContent || '';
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{config.title}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {config.description}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleAddSection}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-dark-border transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Section
          </button>
          <button
            onClick={handleSavePolicy}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50"
          >
            {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Policy
          </button>
        </div>
      </div>

      {/* Policy Info */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-4 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Page Title
            </label>
            <input
              type="text"
              value={policy?.title || ''}
              onChange={(e) => policy && setPolicy({ ...policy, title: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="Terms of Use"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Last Updated
            </label>
            <input
              type="date"
              value={policy?.lastUpdated || ''}
              onChange={(e) => policy && setPolicy({ ...policy, lastUpdated: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={policy?.isPublished || false}
                onChange={(e) => policy && setPolicy({ ...policy, isPublished: e.target.checked })}
                className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
              />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Published
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Sections */}
      {policy?.sections.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No sections yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Add your first section to this policy
          </p>
          <button
            onClick={handleAddSection}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Section
          </button>
        </div>
      ) : (
        <Reorder.Group
          axis="y"
          values={policy?.sections || []}
          onReorder={handleReorderSections}
          className="space-y-3"
        >
          {policy?.sections.map((section) => (
            <Reorder.Item
              key={section.id}
              value={section}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden"
            >
              <div
                className="p-4 cursor-pointer"
                onClick={() => setExpandedId(expandedId === section.id ? null : section.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="cursor-grab active:cursor-grabbing">
                      <GripVertical className="w-5 h-5 text-gray-400" />
                    </div>
                    <h3 className="font-medium text-gray-900 dark:text-white">
                      {section.heading || 'Untitled Section'}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => { e.stopPropagation(); setEditingSection(section); }}
                      className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteSection(section.id); }}
                      className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {expandedId === section.id ? (
                      <ChevronUp className="w-5 h-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-gray-400" />
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded Content (plain text preview) */}
              <AnimatePresence>
                {expandedId === section.id && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="px-4 pb-4">
                      <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg text-sm text-gray-600 dark:text-gray-300">
                        {getPlainText(section.content || 'No content').substring(0, 300)}
                        {(section.content?.length || 0) > 300 && '...'}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      )}

      {/* Section Edit Modal */}
      <AnimatePresence>
        {editingSection && (
          <SectionEditModal
            section={editingSection}
            isCreating={isCreatingSection}
            onSave={handleSaveSection}
            onClose={() => {
              setEditingSection(null);
              setIsCreatingSection(false);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Section Edit Modal
function SectionEditModal({
  section,
  isCreating,
  onSave,
  onClose,
}: {
  section: PolicySection;
  isCreating: boolean;
  onSave: (section: PolicySection) => void;
  onClose: () => void;
}) {
  const [formData, setFormData] = useState({
    heading: section.heading || '',
    content: section.content || '',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...section,
      heading: formData.heading,
      content: formData.content,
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
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-dark-bgSecondary rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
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
          {/* Heading */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Section Heading *
            </label>
            <input
              type="text"
              value={formData.heading}
              onChange={(e) => setFormData((prev) => ({ ...prev, heading: e.target.value }))}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              placeholder="1. Introduction"
              required
            />
          </div>

          {/* Content */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Content * (HTML supported)
            </label>
            <textarea
              value={formData.content}
              onChange={(e) => setFormData((prev) => ({ ...prev, content: e.target.value }))}
              rows={12}
              className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none font-mono text-sm"
              placeholder="<p>Section content here...</p>"
              required
            />
            <p className="mt-1 text-xs text-gray-500">
              You can use HTML tags like &lt;p&gt;, &lt;ul&gt;, &lt;li&gt;, &lt;strong&gt;, &lt;a href=&quot;...&quot;&gt;
            </p>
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
              disabled={!formData.heading || !formData.content}
              className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              {isCreating ? 'Add Section' : 'Save Section'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
