/**
 * Health Condition Form
 *
 * Multi-tab form for editing all sections of a health condition landing page.
 * Tabs: Basic Info, Hero, Empathy, Symptoms, Programs, FAQs, Lead Capture, Final CTA, SEO
 */

import React, { useState } from 'react';
import {
  ArrowLeft,
  Save,
  Loader,
  Settings,
  Image,
  Heart,
  Stethoscope,
  GraduationCap,
  HelpCircle,
  Mail,
  Megaphone,
  Search,
  Plus,
  Trash2,
  GripVertical,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Reorder } from 'framer-motion';
import { HealthCondition, HealthConditionSymptom, HealthConditionPainPoint, HealthConditionFAQ, HealthConditionProgram } from '@/types/siteContent';

interface HealthConditionFormProps {
  condition: HealthCondition;
  onSave: (data: Partial<HealthCondition>) => Promise<void>;
  onCancel: () => void;
}

type TabId = 'basic' | 'hero' | 'empathy' | 'symptoms' | 'programs' | 'faqs' | 'lead' | 'cta' | 'seo';

interface Tab {
  id: TabId;
  label: string;
  icon: React.ReactNode;
}

const TABS: Tab[] = [
  { id: 'basic', label: 'Basic Info', icon: <Settings className="w-4 h-4" /> },
  { id: 'hero', label: 'Hero', icon: <Image className="w-4 h-4" /> },
  { id: 'empathy', label: 'Empathy', icon: <Heart className="w-4 h-4" /> },
  { id: 'symptoms', label: 'Symptoms', icon: <Stethoscope className="w-4 h-4" /> },
  { id: 'programs', label: 'Programs', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'faqs', label: 'FAQs', icon: <HelpCircle className="w-4 h-4" /> },
  { id: 'lead', label: 'Lead Capture', icon: <Mail className="w-4 h-4" /> },
  { id: 'cta', label: 'Final CTA', icon: <Megaphone className="w-4 h-4" /> },
  { id: 'seo', label: 'SEO', icon: <Search className="w-4 h-4" /> },
];

const COLOR_PRESETS = [
  '#7BC7B3', '#E8B44D', '#D27B9E', '#9B8FD9', '#5DADE2', '#2D8B6F', '#F97316', '#EF4444',
];

export default function HealthConditionForm({ condition, onSave, onCancel }: HealthConditionFormProps) {
  const [activeTab, setActiveTab] = useState<TabId>('basic');
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Partial<HealthCondition>>({
    ...condition,
    painPoints: condition.painPoints || [],
    symptoms: condition.symptoms || [],
    faqs: condition.faqs || [],
    secondaryPrograms: condition.secondaryPrograms || [],
  });

  const updateField = <K extends keyof HealthCondition>(field: K, value: HealthCondition[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(formData);
    } finally {
      setSaving(false);
    }
  };

  // Pain Points Management
  const addPainPoint = () => {
    updateField('painPoints', [...(formData.painPoints || []), { text: '' }]);
  };

  const updatePainPoint = (index: number, text: string) => {
    const updated = [...(formData.painPoints || [])];
    updated[index] = { text };
    updateField('painPoints', updated);
  };

  const removePainPoint = (index: number) => {
    const updated = [...(formData.painPoints || [])];
    updated.splice(index, 1);
    updateField('painPoints', updated);
  };

  // Symptoms Management
  const addSymptom = () => {
    updateField('symptoms', [...(formData.symptoms || []), { name: '', description: '', icon: 'heart' }]);
  };

  const updateSymptom = (index: number, updates: Partial<HealthConditionSymptom>) => {
    const updated = [...(formData.symptoms || [])];
    updated[index] = { ...updated[index], ...updates };
    updateField('symptoms', updated);
  };

  const removeSymptom = (index: number) => {
    const updated = [...(formData.symptoms || [])];
    updated.splice(index, 1);
    updateField('symptoms', updated);
  };

  // FAQs Management
  const addFAQ = () => {
    updateField('faqs', [...(formData.faqs || []), { question: '', answer: '' }]);
  };

  const updateFAQ = (index: number, updates: Partial<HealthConditionFAQ>) => {
    const updated = [...(formData.faqs || [])];
    updated[index] = { ...updated[index], ...updates };
    updateField('faqs', updated);
  };

  const removeFAQ = (index: number) => {
    const updated = [...(formData.faqs || [])];
    updated.splice(index, 1);
    updateField('faqs', updated);
  };

  // Secondary Programs Management
  const addSecondaryProgram = () => {
    updateField('secondaryPrograms', [
      ...(formData.secondaryPrograms || []),
      { id: '', name: '', shortName: '', description: '', whyItWorks: '', link: '' },
    ]);
  };

  const updateSecondaryProgram = (index: number, updates: Partial<HealthConditionProgram>) => {
    const updated = [...(formData.secondaryPrograms || [])];
    updated[index] = { ...updated[index], ...updates };
    updateField('secondaryPrograms', updated);
  };

  const removeSecondaryProgram = (index: number) => {
    const updated = [...(formData.secondaryPrograms || [])];
    updated.splice(index, 1);
    updateField('secondaryPrograms', updated);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-dark-bg">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-white dark:bg-dark-bgSecondary border-b border-gray-200 dark:border-dark-border">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={onCancel}
                className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: formData.color }}
                  />
                  <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                    {formData.title || 'Health Condition'}
                  </h1>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Editing /health/{formData.slug}
                </p>
              </div>
            </div>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="flex items-center gap-2 px-6 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50"
            >
              {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex gap-1 overflow-x-auto pb-px">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-brand-primary text-brand-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <form onSubmit={handleSubmit} className="max-w-6xl mx-auto px-6 py-8">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
          {/* Basic Info Tab */}
          {activeTab === 'basic' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Basic Information</h2>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    value={formData.title || ''}
                    onChange={(e) => updateField('title', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    placeholder="Digestive & Gut Health"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Short Title
                  </label>
                  <input
                    type="text"
                    value={formData.shortTitle || ''}
                    onChange={(e) => updateField('shortTitle', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    placeholder="Digestive"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  URL Slug
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-gray-500 dark:text-gray-400">/health/</span>
                  <input
                    type="text"
                    value={formData.slug || ''}
                    onChange={(e) => updateField('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                    className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    placeholder="digestive-gut-health"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Brand Color
                </label>
                <div className="flex items-center gap-4">
                  <div className="flex gap-2">
                    {COLOR_PRESETS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => updateField('color', color)}
                        className={`w-8 h-8 rounded-full border-2 transition-all ${
                          formData.color === color ? 'border-gray-900 dark:border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <input
                    type="color"
                    value={formData.color || '#7BC7B3'}
                    onChange={(e) => updateField('color', e.target.value)}
                    className="w-10 h-10 rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={formData.color || ''}
                    onChange={(e) => updateField('color', e.target.value)}
                    className="w-24 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Icon (Lucide icon name)
                </label>
                <input
                  type="text"
                  value={formData.icon || ''}
                  onChange={(e) => updateField('icon', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="stomach, heart, ribbon, etc."
                />
              </div>
            </div>
          )}

          {/* Hero Tab */}
          {activeTab === 'hero' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Hero Section</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Headline *
                </label>
                <input
                  type="text"
                  value={formData.heroHeadline || ''}
                  onChange={(e) => updateField('heroHeadline', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="Reclaim Your Digestive Comfort"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Subheadline
                </label>
                <textarea
                  value={formData.heroSubheadline || ''}
                  onChange={(e) => updateField('heroSubheadline', e.target.value)}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
                  placeholder="Struggling with bloating, acidity, or unpredictable digestion?"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Hero Image URL
                </label>
                <input
                  type="url"
                  value={formData.heroImage || ''}
                  onChange={(e) => updateField('heroImage', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="https://images.unsplash.com/..."
                />
                {formData.heroImage && (
                  <img
                    src={formData.heroImage}
                    alt="Hero preview"
                    className="mt-2 w-full h-48 object-cover rounded-lg"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    CTA Button Text
                  </label>
                  <input
                    type="text"
                    value={formData.heroCTA?.text || ''}
                    onChange={(e) => updateField('heroCTA', { ...formData.heroCTA, text: e.target.value, href: formData.heroCTA?.href || '' })}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    placeholder="Start Your Journey"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    CTA Button Link
                  </label>
                  <input
                    type="text"
                    value={formData.heroCTA?.href || ''}
                    onChange={(e) => updateField('heroCTA', { ...formData.heroCTA, text: formData.heroCTA?.text || '', href: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    placeholder="/programs/dyh"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Empathy Tab */}
          {activeTab === 'empathy' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Empathy Section</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Headline
                </label>
                <input
                  type="text"
                  value={formData.empathyHeadline || ''}
                  onChange={(e) => updateField('empathyHeadline', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="We Understand What You're Going Through"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.empathyDescription || ''}
                  onChange={(e) => updateField('empathyDescription', e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Empathy Image URL
                </label>
                <input
                  type="url"
                  value={formData.empathyImage || ''}
                  onChange={(e) => updateField('empathyImage', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
              </div>

              {/* Pain Points */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Pain Points
                  </label>
                  <button
                    type="button"
                    onClick={addPainPoint}
                    className="flex items-center gap-1 text-sm text-brand-primary hover:text-brand-primaryDark"
                  >
                    <Plus className="w-4 h-4" />
                    Add Pain Point
                  </button>
                </div>
                <div className="space-y-2">
                  {(formData.painPoints || []).map((point, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={point.text}
                        onChange={(e) => updatePainPoint(index, e.target.value)}
                        className="flex-1 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        placeholder="Describe a pain point..."
                      />
                      <button
                        type="button"
                        onClick={() => removePainPoint(index)}
                        className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Symptoms Tab */}
          {activeTab === 'symptoms' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Symptoms Grid</h2>
                <button
                  type="button"
                  onClick={addSymptom}
                  className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add Symptom
                </button>
              </div>

              <div className="space-y-4">
                {(formData.symptoms || []).map((symptom, index) => (
                  <div
                    key={index}
                    className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg border border-gray-200 dark:border-dark-border"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-sm font-medium text-gray-500">Symptom {index + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeSymptom(index)}
                        className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={symptom.name}
                        onChange={(e) => updateSymptom(index, { name: e.target.value })}
                        className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                        placeholder="Name"
                      />
                      <input
                        type="text"
                        value={symptom.description}
                        onChange={(e) => updateSymptom(index, { description: e.target.value })}
                        className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                        placeholder="Description"
                      />
                      <input
                        type="text"
                        value={symptom.icon}
                        onChange={(e) => updateSymptom(index, { icon: e.target.value })}
                        className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                        placeholder="Icon (lucide name)"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Programs Tab */}
          {activeTab === 'programs' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Program Recommendations</h2>

              {/* Primary Program */}
              <div className="p-4 bg-brand-primary/5 border border-brand-primary/20 rounded-lg">
                <h3 className="font-medium text-gray-900 dark:text-white mb-4">Primary Program</h3>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Program ID</label>
                      <input
                        type="text"
                        value={formData.primaryProgram?.id || ''}
                        onChange={(e) => updateField('primaryProgram', { ...formData.primaryProgram!, id: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm"
                        placeholder="dyh"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Short Name</label>
                      <input
                        type="text"
                        value={formData.primaryProgram?.shortName || ''}
                        onChange={(e) => updateField('primaryProgram', { ...formData.primaryProgram!, shortName: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm"
                        placeholder="DYH"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Name</label>
                    <input
                      type="text"
                      value={formData.primaryProgram?.name || ''}
                      onChange={(e) => updateField('primaryProgram', { ...formData.primaryProgram!, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm"
                      placeholder="Detox Your Health"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Description</label>
                    <textarea
                      value={formData.primaryProgram?.description || ''}
                      onChange={(e) => updateField('primaryProgram', { ...formData.primaryProgram!, description: e.target.value })}
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Why It Works</label>
                    <textarea
                      value={formData.primaryProgram?.whyItWorks || ''}
                      onChange={(e) => updateField('primaryProgram', { ...formData.primaryProgram!, whyItWorks: e.target.value })}
                      rows={2}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Link</label>
                    <input
                      type="text"
                      value={formData.primaryProgram?.link || ''}
                      onChange={(e) => updateField('primaryProgram', { ...formData.primaryProgram!, link: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm"
                      placeholder="/programs/dyh"
                    />
                  </div>
                </div>
              </div>

              {/* Secondary Programs */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-medium text-gray-900 dark:text-white">Secondary Programs</h3>
                  <button
                    type="button"
                    onClick={addSecondaryProgram}
                    className="flex items-center gap-1 text-sm text-brand-primary hover:text-brand-primaryDark"
                  >
                    <Plus className="w-4 h-4" />
                    Add Program
                  </button>
                </div>
                <div className="space-y-4">
                  {(formData.secondaryPrograms || []).map((program, index) => (
                    <div
                      key={index}
                      className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg border border-gray-200 dark:border-dark-border"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-sm font-medium text-gray-500">Secondary Program {index + 1}</span>
                        <button
                          type="button"
                          onClick={() => removeSecondaryProgram(index)}
                          className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-3">
                          <input
                            type="text"
                            value={program.id}
                            onChange={(e) => updateSecondaryProgram(index, { id: e.target.value })}
                            className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                            placeholder="Program ID"
                          />
                          <input
                            type="text"
                            value={program.name}
                            onChange={(e) => updateSecondaryProgram(index, { name: e.target.value })}
                            className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                            placeholder="Name"
                          />
                          <input
                            type="text"
                            value={program.shortName}
                            onChange={(e) => updateSecondaryProgram(index, { shortName: e.target.value })}
                            className="px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                            placeholder="Short Name"
                          />
                        </div>
                        <textarea
                          value={program.description}
                          onChange={(e) => updateSecondaryProgram(index, { description: e.target.value })}
                          rows={2}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm resize-none"
                          placeholder="Description"
                        />
                        <textarea
                          value={program.whyItWorks}
                          onChange={(e) => updateSecondaryProgram(index, { whyItWorks: e.target.value })}
                          rows={2}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm resize-none"
                          placeholder="Why It Works"
                        />
                        <input
                          type="text"
                          value={program.link}
                          onChange={(e) => updateSecondaryProgram(index, { link: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                          placeholder="Link"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* FAQs Tab */}
          {activeTab === 'faqs' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Condition-Specific FAQs</h2>
                <button
                  type="button"
                  onClick={addFAQ}
                  className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add FAQ
                </button>
              </div>

              <div className="space-y-4">
                {(formData.faqs || []).map((faq, index) => (
                  <div
                    key={index}
                    className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg border border-gray-200 dark:border-dark-border"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <span className="text-sm font-medium text-gray-500">FAQ {index + 1}</span>
                      <button
                        type="button"
                        onClick={() => removeFAQ(index)}
                        className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => updateFAQ(index, { question: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                        placeholder="Question"
                      />
                      <textarea
                        value={faq.answer}
                        onChange={(e) => updateFAQ(index, { answer: e.target.value })}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white resize-none"
                        placeholder="Answer"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Lead Capture Tab */}
          {activeTab === 'lead' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Lead Capture Section</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Headline
                </label>
                <input
                  type="text"
                  value={formData.leadCaptureHeadline || ''}
                  onChange={(e) => updateField('leadCaptureHeadline', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="Get Personalized Guidance"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.leadCaptureDescription || ''}
                  onChange={(e) => updateField('leadCaptureDescription', e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
                />
              </div>
            </div>
          )}

          {/* Final CTA Tab */}
          {activeTab === 'cta' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Final CTA Section</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Headline
                </label>
                <input
                  type="text"
                  value={formData.finalCTAHeadline || ''}
                  onChange={(e) => updateField('finalCTAHeadline', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="Ready to Transform Your Health?"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <textarea
                  value={formData.finalCTADescription || ''}
                  onChange={(e) => updateField('finalCTADescription', e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
                />
              </div>
            </div>
          )}

          {/* SEO Tab */}
          {activeTab === 'seo' && (
            <div className="space-y-6">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">SEO Settings</h2>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Meta Title
                </label>
                <input
                  type="text"
                  value={formData.metaTitle || ''}
                  onChange={(e) => updateField('metaTitle', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="Digestive & Gut Health Programs | Lifeline Wellness Institute"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {(formData.metaTitle || '').length}/60 characters (recommended)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Meta Description
                </label>
                <textarea
                  value={formData.metaDescription || ''}
                  onChange={(e) => updateField('metaDescription', e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
                  placeholder="Find relief from acidity, IBS, bloating with our proven wellness programs..."
                />
                <p className="mt-1 text-xs text-gray-500">
                  {(formData.metaDescription || '').length}/160 characters (recommended)
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Save Bar */}
        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-8 py-3 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50"
          >
            {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save All Changes
          </button>
        </div>
      </form>
    </div>
  );
}
