import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Pencil,
  Trash2,
  X,
  Check,
  Loader2,
  Eye,
  EyeOff,
  Plane,
  Train,
  Car,
  Bus,
} from 'lucide-react';
import { transportationApi } from '../../../services/firestorePricing';
import { clearTransportationCache } from '../../../hooks/usePricing';
import {
  TransportationOption,
  TransportationOptionInput,
  createEmptyTransportationOption,
} from '../../../types/pricing';

const iconOptions = [
  { value: 'plane', label: 'Plane', icon: Plane },
  { value: 'train', label: 'Train', icon: Train },
  { value: 'car', label: 'Car', icon: Car },
  { value: 'bus', label: 'Bus', icon: Bus },
];

export default function TransportationEditor() {
  const [options, setOptions] = useState<TransportationOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState<TransportationOptionInput>(
    createEmptyTransportationOption()
  );
  const [newDetail, setNewDetail] = useState('');

  // Fetch options
  const fetchOptions = async () => {
    setLoading(true);
    try {
      const { options: data } = await transportationApi.list();
      setOptions(data);
    } catch (error) {
      console.error('Error fetching options:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOptions();
  }, []);

  // Start editing an option
  const handleEdit = (option: TransportationOption) => {
    setEditingId(option.id);
    setFormData({
      name: option.name,
      description: option.description,
      price: option.price,
      outsideWindowPrice: option.outsideWindowPrice || '',
      details: [...option.details],
      icon: option.icon,
      isPublished: option.isPublished,
      order: option.order,
    });
    setIsCreating(false);
  };

  // Start creating a new option
  const handleCreate = () => {
    setIsCreating(true);
    setEditingId(null);
    setFormData({
      ...createEmptyTransportationOption(),
      order: options.length,
      isPublished: true,
    });
  };

  // Cancel editing
  const handleCancel = () => {
    setEditingId(null);
    setIsCreating(false);
    setFormData(createEmptyTransportationOption());
    setNewDetail('');
  };

  // Save option
  const handleSave = async () => {
    if (!formData.name.trim()) {
      alert('Please enter a name');
      return;
    }
    if (!formData.price.trim()) {
      alert('Please enter a price');
      return;
    }

    setSaving(true);
    try {
      if (isCreating) {
        await transportationApi.create(formData);
      } else if (editingId) {
        await transportationApi.update(editingId, formData);
      }
      clearTransportationCache();
      await fetchOptions();
      handleCancel();
    } catch (error: any) {
      alert(error.message || 'Failed to save option');
    } finally {
      setSaving(false);
    }
  };

  // Delete option
  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this option?')) {
      return;
    }

    try {
      await transportationApi.delete(id);
      clearTransportationCache();
      await fetchOptions();
    } catch (error: any) {
      alert(error.message || 'Failed to delete option');
    }
  };

  // Toggle published status
  const handleTogglePublished = async (id: string, published: boolean) => {
    try {
      await transportationApi.togglePublished(id, published);
      clearTransportationCache();
      await fetchOptions();
    } catch (error: any) {
      alert(error.message || 'Failed to update option');
    }
  };

  // Add detail
  const addDetail = () => {
    if (newDetail.trim()) {
      setFormData({
        ...formData,
        details: [...formData.details, newDetail.trim()],
      });
      setNewDetail('');
    }
  };

  // Remove detail
  const removeDetail = (index: number) => {
    setFormData({
      ...formData,
      details: formData.details.filter((_, i) => i !== index),
    });
  };

  const getIconComponent = (iconType: string) => {
    const found = iconOptions.find((o) => o.value === iconType);
    return found ? found.icon : Plane;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Add Button */}
      {!isCreating && !editingId && (
        <button
          onClick={handleCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Transportation
        </button>
      )}

      {/* Create/Edit Form */}
      <AnimatePresence>
        {(isCreating || editingId) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              {isCreating ? 'Create New Transportation Option' : 'Edit Transportation Option'}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="Chicago O'Hare (ORD)"
                />
              </div>

              {/* Icon */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Icon
                </label>
                <div className="flex gap-2">
                  {iconOptions.map((option) => {
                    const IconComponent = option.icon;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setFormData({ ...formData, icon: option.value as 'plane' | 'train' | 'car' | 'bus' })}
                        className={`p-3 rounded-lg border transition-colors ${
                          formData.icon === option.value
                            ? 'border-brand-primary bg-brand-primaryLight text-brand-primary'
                            : 'border-gray-300 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bgTertiary'
                        }`}
                      >
                        <IconComponent className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Description */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="This trip is 3 hours drive each way."
                />
              </div>

              {/* Price */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Price *
                </label>
                <input
                  type="text"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="$120 per person each way"
                />
              </div>

              {/* Outside Window Price */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Outside Window Price
                </label>
                <input
                  type="text"
                  value={formData.outsideWindowPrice || ''}
                  onChange={(e) => setFormData({ ...formData, outsideWindowPrice: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  placeholder="$220"
                />
              </div>
            </div>

            {/* Details */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Details/Notes
              </label>
              <div className="space-y-2">
                {formData.details.map((detail, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={detail}
                      onChange={(e) => {
                        const newDetails = [...formData.details];
                        newDetails[idx] = e.target.value;
                        setFormData({ ...formData, details: newDetails });
                      }}
                      className="flex-1 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    />
                    <button
                      onClick={() => removeDetail(idx)}
                      className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newDetail}
                    onChange={(e) => setNewDetail(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addDetail()}
                    placeholder="Add a note..."
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  />
                  <button
                    onClick={addDetail}
                    className="p-2 text-brand-primary hover:bg-brand-primaryLight rounded-lg"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Toggles */}
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isPublished}
                  onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                  className="w-4 h-4 text-brand-primary rounded focus:ring-brand-primary"
                />
                <span className="text-sm text-gray-700 dark:text-gray-300">Published</span>
              </label>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-4 border-t border-gray-200 dark:border-dark-border">
              <button
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                Save
              </button>
              <button
                onClick={handleCancel}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Options List */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden">
        {options.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">
              No transportation options yet. Click "Add Transportation" to create one.
            </p>
          </div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 dark:bg-dark-bgTertiary text-left">
                <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-400">
                  Option
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-400">
                  Price
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-400">
                  Status
                </th>
                <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-400 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
              {options.map((option) => {
                const IconComponent = getIconComponent(option.icon);
                return (
                  <tr
                    key={option.id}
                    className={`hover:bg-gray-50 dark:hover:bg-dark-bgTertiary ${
                      editingId === option.id ? 'bg-brand-primaryLight/20' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center">
                          <IconComponent className="w-5 h-5 text-brand-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {option.name}
                          </p>
                          {option.description && (
                            <p className="text-sm text-gray-500 dark:text-gray-400 truncate max-w-xs">
                              {option.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-medium ${
                        option.price.toLowerCase().includes('free')
                          ? 'text-green-600 dark:text-green-400'
                          : 'text-gray-900 dark:text-white'
                      }`}>
                        {option.price}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => handleTogglePublished(option.id, !option.isPublished)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                          option.isPublished
                            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                            : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                        }`}
                      >
                        {option.isPublished ? (
                          <>
                            <Eye className="w-3 h-3" />
                            Published
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" />
                            Draft
                          </>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleEdit(option)}
                          className="p-2 text-gray-600 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(option.id)}
                          className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
