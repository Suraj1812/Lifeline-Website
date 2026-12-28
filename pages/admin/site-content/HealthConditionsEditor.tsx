/**
 * Health Conditions Editor
 *
 * Manage full health condition landing pages with all 8+ sections.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  Save,
  Loader,
  Edit,
  Eye,
  EyeOff,
  Stethoscope,
  ExternalLink,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { healthConditionsApi } from '@/services/firestoreSiteContent';
import { HealthCondition } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';
import HealthConditionForm from '@/components/admin/site-content/HealthConditionForm';

// Color styling based on condition color
const getColorStyle = (color: string) => ({
  backgroundColor: `${color}15`,
  borderColor: `${color}40`,
});

export default function HealthConditionsEditor() {
  const navigate = useNavigate();
  const { conditionId } = useParams<{ conditionId?: string }>();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [conditions, setConditions] = useState<HealthCondition[]>([]);
  const [editingCondition, setEditingCondition] = useState<HealthCondition | null>(null);

  useEffect(() => {
    loadConditions();
  }, []);

  useEffect(() => {
    if (conditionId && conditions.length > 0) {
      const condition = conditions.find((c) => c.id === conditionId || c.slug === conditionId);
      if (condition) {
        setEditingCondition(condition);
      }
    }
  }, [conditionId, conditions]);

  const loadConditions = async () => {
    setLoading(true);
    try {
      const { items } = await healthConditionsApi.list();
      setConditions(items.sort((a, b) => a.order - b.order));
    } catch (error) {
      console.error('Error loading health conditions:', error);
      showToast('Failed to load health conditions', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (condition: HealthCondition) => {
    try {
      await healthConditionsApi.toggleActive(condition.id, !condition.isActive);
      setConditions((prev) =>
        prev.map((c) => (c.id === condition.id ? { ...c, isActive: !c.isActive } : c))
      );
      showToast(`Condition ${condition.isActive ? 'hidden' : 'shown'}`, 'success');
    } catch (error) {
      console.error('Error toggling:', error);
      showToast('Failed to update', 'error');
    }
  };

  const handleSaveCondition = async (data: Partial<HealthCondition>) => {
    if (!editingCondition) return;

    try {
      const updated = await healthConditionsApi.update(editingCondition.id, data);
      setConditions((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      showToast('Condition updated successfully', 'success');
      setEditingCondition(null);
      navigate('/admin/site-content/health-conditions');
    } catch (error) {
      console.error('Error saving:', error);
      showToast('Failed to save', 'error');
      throw error;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="w-8 h-8 text-brand-primary animate-spin" />
      </div>
    );
  }

  // If editing a specific condition, show the form
  if (editingCondition) {
    return (
      <HealthConditionForm
        condition={editingCondition}
        onSave={handleSaveCondition}
        onCancel={() => {
          setEditingCondition(null);
          navigate('/admin/site-content/health-conditions');
        }}
      />
    );
  }

  // Otherwise show the list view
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Health Conditions</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Manage full landing pages for each health condition
            </p>
          </div>
        </div>
      </div>

      {/* Info Banner */}
      <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm text-blue-800 dark:text-blue-200">
            Each health condition has 8+ sections including Hero, Empathy, Symptoms, Programs, FAQs, and more.
            Click on a condition to edit all its content.
          </p>
        </div>
      </div>

      {/* Conditions List */}
      {conditions.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <Stethoscope className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
            No health conditions found
          </h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Health conditions can be seeded from the Site Content dashboard.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {conditions.map((condition) => (
            <div
              key={condition.id}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden hover:shadow-md transition-shadow"
              style={getColorStyle(condition.color)}
            >
              <div className="flex items-stretch">
                {/* Color Strip */}
                <div
                  className="w-2 flex-shrink-0"
                  style={{ backgroundColor: condition.color }}
                />

                {/* Content */}
                <div className="flex-1 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: `${condition.color}30` }}
                        >
                          <Stethoscope className="w-5 h-5" style={{ color: condition.color }} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-gray-900 dark:text-white">
                              {condition.title}
                            </h3>
                            {!condition.isActive && (
                              <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-500 rounded">
                                Hidden
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            /health/{condition.slug}
                          </p>
                        </div>
                      </div>

                      {/* Section Summary */}
                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="px-2 py-1 bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 rounded">
                          {condition.symptoms?.length || 0} symptoms
                        </span>
                        <span className="px-2 py-1 bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 rounded">
                          {condition.painPoints?.length || 0} pain points
                        </span>
                        <span className="px-2 py-1 bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 rounded">
                          {condition.faqs?.length || 0} FAQs
                        </span>
                        <span className="px-2 py-1 bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 rounded">
                          {(condition.secondaryPrograms?.length || 0) + 1} programs
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <a
                        href={`/health/${condition.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                        title="View page"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                      <button
                        onClick={() => handleToggleActive(condition)}
                        className={`p-2 rounded-lg transition-colors ${
                          condition.isActive
                            ? 'text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20'
                            : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary'
                        }`}
                        title={condition.isActive ? 'Hide' : 'Show'}
                      >
                        {condition.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => {
                          setEditingCondition(condition);
                          navigate(`/admin/site-content/health-conditions/${condition.id}`);
                        }}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-dark-bgTertiary hover:bg-gray-200 dark:hover:bg-dark-border text-gray-700 dark:text-gray-300 rounded-lg transition-colors"
                      >
                        <Edit className="w-4 h-4" />
                        Edit
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
