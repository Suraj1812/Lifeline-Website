/**
 * Workshops Page Editor
 *
 * Manage hero section content for the public /workshops page.
 * Single-document editor using lifeline_page_content/workshops in Firestore.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Loader,
  ExternalLink,
} from 'lucide-react';
import { doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import { db } from '@/services/firebase';
import SingleImageUpload from '@/components/admin/SingleImageUpload';
import { useToast } from '@/contexts/ToastContext';

interface WorkshopsHeroContent {
  title: string;
  subtitle: string;
  description: string;
  backgroundImage: string;
}

const DEFAULTS: WorkshopsHeroContent = {
  title: 'Workshops',
  subtitle: 'Live & Interactive Sessions',
  description:
    'Join our expert-led workshops to deepen your wellness journey. Learn practical techniques, ask questions, and connect with our community.',
  backgroundImage: '',
};

export default function WorkshopsPageEditor() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [form, setForm] = useState<WorkshopsHeroContent>(DEFAULTS);

  useEffect(() => {
    loadContent();
  }, []);

  const loadContent = async () => {
    setLoading(true);
    try {
      if (!db) return;
      const snap = await getDoc(doc(db, 'lifeline_page_content', 'workshops'));
      if (snap.exists()) {
        const data = snap.data();
        setForm({
          title: data.title || DEFAULTS.title,
          subtitle: data.subtitle || DEFAULTS.subtitle,
          description: data.description || DEFAULTS.description,
          backgroundImage: data.backgroundImage || DEFAULTS.backgroundImage,
        });
      }
    } catch (error: unknown) {
      console.error('Error loading workshops page content:', error);
      showToast('Failed to load content', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!db) return;
    setSaving(true);
    try {
      await setDoc(
        doc(db, 'lifeline_page_content', 'workshops'),
        {
          ...form,
          updatedAt: Timestamp.now(),
        },
        { merge: true }
      );
      setHasChanges(false);
      showToast('Workshops page content saved', 'success');
    } catch (error: unknown) {
      console.error('Error saving workshops page content:', error);
      showToast('Failed to save content', 'error');
    } finally {
      setSaving(false);
    }
  };

  const update = (updates: Partial<WorkshopsHeroContent>) => {
    setForm((prev) => ({ ...prev, ...updates }));
    setHasChanges(true);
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Workshops Page</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Hero banner content for the workshops listing page
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/workshops"
            target="_blank"
            className="flex items-center gap-2 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors text-sm"
          >
            <ExternalLink className="w-4 h-4" />
            Preview
          </Link>
          <button
            onClick={handleSave}
            disabled={saving || !hasChanges}
            className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Changes
          </button>
        </div>
      </div>

      {/* Hero Content Form */}
      <div className="space-y-6">
        {/* Text Fields */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Hero Text</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Title
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => update({ title: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Workshops"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Subtitle
              </label>
              <input
                type="text"
                value={form.subtitle}
                onChange={(e) => update({ subtitle: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                placeholder="Live & Interactive Sessions"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description
              </label>
              <textarea
                value={form.description}
                onChange={(e) => update({ description: e.target.value })}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
                placeholder="Join our expert-led workshops..."
              />
            </div>
          </div>
        </div>

        {/* Background Image */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 border border-gray-200 dark:border-dark-border">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Background Image
          </h3>
          <SingleImageUpload
            value={form.backgroundImage || undefined}
            onChange={(url) => update({ backgroundImage: url || '' })}
            folder="site-content/workshops"
            aspectRatio="video"
          />
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Recommended: 1920x1080 or wider. Falls back to the default site hero image if left empty.
          </p>
        </div>
      </div>
    </div>
  );
}
