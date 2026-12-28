import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Users,
  MapPin,
  Eye,
  Star,
  FileText,
  Home,
  Laptop,
  Loader2,
} from 'lucide-react';
import { ProgramSchedule, ProgramScheduleFormData } from '../../../types/programSchedule';
import { usePrograms } from '../../../hooks/usePrograms';

interface ScheduleFormProps {
  initialData?: ProgramSchedule;
  onSubmit: (data: ProgramScheduleFormData) => Promise<void>;
  isLoading?: boolean;
}

const ScheduleForm: React.FC<ScheduleFormProps> = ({
  initialData,
  onSubmit,
  isLoading = false,
}) => {
  // Program type toggle
  const [programType, setProgramType] = useState<'residential' | 'digital'>(
    initialData?.programType || 'residential'
  );

  // Form state
  const [formData, setFormData] = useState<Omit<ProgramScheduleFormData, 'programType'>>({
    programId: initialData?.programId || '',
    programName: initialData?.programName || '',
    startDate: initialData?.startDate || '',
    endDate: initialData?.endDate || '',
    lastEnrollmentDate: initialData?.lastEnrollmentDate || '',
    capacity: initialData?.capacity || 20,
    enrolledCount: initialData?.enrolledCount || 0,
    status: initialData?.status || 'upcoming',
    location: initialData?.location || 'Knoxville, IL',
    isVisible: initialData?.isVisible ?? true,
    isFeatured: initialData?.isFeatured ?? false,
    notes: initialData?.notes || '',
  });

  // Fetch programs from Firestore based on type
  const { programs, loading: programsLoading } = usePrograms({
    type: programType,
    published: true,
  });

  // Update program name when programId changes
  useEffect(() => {
    if (formData.programId && programs.length > 0) {
      const program = programs.find((p) => p.slug === formData.programId || p.id === formData.programId);
      if (program) {
        setFormData((prev) => ({ ...prev, programName: program.name }));
      }
    }
  }, [formData.programId, programs]);

  // Reset programId when type changes if current program doesn't exist in new type
  useEffect(() => {
    if (programs.length > 0) {
      const programExists = programs.some((p) => p.slug === formData.programId || p.id === formData.programId);
      if (!programExists && formData.programId) {
        setFormData((prev) => ({ ...prev, programId: '', programName: '' }));
      }
    }
  }, [programType, programs, formData.programId]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? Number(value) : value,
    }));
  };

  const handleToggle = (name: 'isVisible' | 'isFeatured') => {
    setFormData((prev) => ({
      ...prev,
      [name]: !prev[name],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      ...formData,
      programType,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Program Type Toggle */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-dark-border">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
          Program Type
        </label>
        <div className="flex gap-2 p-1 bg-gray-100 dark:bg-dark-bgTertiary rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setProgramType('residential')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-all ${
              programType === 'residential'
                ? 'bg-brand-primary text-white shadow-md'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-bg'
            }`}
          >
            <Home className="w-4 h-4" />
            Residential
          </button>
          <button
            type="button"
            onClick={() => setProgramType('digital')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-all ${
              programType === 'digital'
                ? 'bg-brand-accent text-brand-text shadow-md'
                : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-dark-bg'
            }`}
          >
            <Laptop className="w-4 h-4" />
            Digital
          </button>
        </div>
      </div>

      {/* Program Selection */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-brand-primary" />
          Program Details
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Program Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Select Program *
            </label>
            <div className="relative">
              <select
                name="programId"
                value={formData.programId}
                onChange={handleChange}
                required
                disabled={programsLoading}
                className="w-full px-4 py-2.5 border border-gray-200 dark:border-dark-border rounded-xl
                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                         focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary
                         disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="">
                  {programsLoading ? 'Loading programs...' : '-- Select Program --'}
                </option>
                {programs.map((program) => (
                  <option key={program.id} value={program.slug || program.id}>
                    {program.name}
                  </option>
                ))}
              </select>
              {programsLoading && (
                <Loader2 className="absolute right-10 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-gray-400" />
              )}
            </div>
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Status *
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              required
              className="w-full px-4 py-2.5 border border-gray-200 dark:border-dark-border rounded-xl
                       bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                       focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
            >
              <option value="upcoming">Upcoming</option>
              <option value="in-progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Dates */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-brand-primary" />
          Schedule Dates
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Start Date *
            </label>
            <input
              type="date"
              name="startDate"
              value={formData.startDate}
              onChange={handleChange}
              required
              className="w-full px-4 py-2.5 border border-gray-200 dark:border-dark-border rounded-xl
                       bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                       focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              End Date *
            </label>
            <input
              type="date"
              name="endDate"
              value={formData.endDate}
              onChange={handleChange}
              required
              className="w-full px-4 py-2.5 border border-gray-200 dark:border-dark-border rounded-xl
                       bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                       focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
            />
          </div>
        </div>

        {/* Last Enrollment Date */}
        <div className="mt-6">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            Last Enrollment Date
          </label>
          <input
            type="date"
            name="lastEnrollmentDate"
            value={formData.lastEnrollmentDate || ''}
            onChange={handleChange}
            max={formData.startDate || undefined}
            className="w-full px-4 py-2.5 border border-gray-200 dark:border-dark-border rounded-xl
                     bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                     focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
          />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Enrollment cutoff date. After this date, the schedule won't appear for new enrollments. Defaults to start date if not set.
          </p>
        </div>
      </div>

      {/* Capacity & Location */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <Users className="w-5 h-5 text-brand-primary" />
          Capacity & Location
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Total Capacity *
            </label>
            <input
              type="number"
              name="capacity"
              value={formData.capacity}
              onChange={handleChange}
              required
              min={1}
              className="w-full px-4 py-2.5 border border-gray-200 dark:border-dark-border rounded-xl
                       bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                       focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
            />
          </div>

          <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                <MapPin className="w-4 h-4 inline mr-1" />
                Location (Camp/Venue)
              </label>
              <input
                type="text"
                name="location"
                value={formData.location || ''}
                onChange={handleChange}
                placeholder="e.g., Knoxville, IL or Online"
                className="w-full px-4 py-2.5 border border-gray-200 dark:border-dark-border rounded-xl
                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                         focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                For camps/retreats, enter the city/venue. Leave blank for online-only.
              </p>
            </div>
        </div>

        {/* Enrolled count (read-only display if editing) */}
        {initialData && (
          <div className="mt-4 p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Current Enrollment</span>
              <span className="font-semibold text-gray-900 dark:text-white">
                {formData.enrolledCount} / {formData.capacity}
              </span>
            </div>
            <div className="mt-2 w-full bg-gray-200 dark:bg-dark-border rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all ${
                  formData.enrolledCount / formData.capacity >= 0.8
                    ? 'bg-amber-500'
                    : 'bg-brand-primary'
                }`}
                style={{ width: `${Math.min((formData.enrolledCount / formData.capacity) * 100, 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Visibility Options */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <Eye className="w-5 h-5 text-brand-primary" />
          Visibility Options
        </h3>

        <div className="space-y-4">
          {/* Is Visible Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
            <div className="flex items-center gap-3">
              <Eye className="w-5 h-5 text-gray-500" />
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Visible on Website</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Show this schedule on public pages
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleToggle('isVisible')}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                formData.isVisible ? 'bg-brand-primary' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <motion.div
                className="absolute top-1 w-4 h-4 bg-white rounded-full shadow"
                animate={{ left: formData.isVisible ? '28px' : '4px' }}
                transition={{ duration: 0.2 }}
              />
            </button>
          </div>

          {/* Is Featured Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
            <div className="flex items-center gap-3">
              <Star className="w-5 h-5 text-gray-500" />
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Featured Schedule</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Show on homepage "Upcoming Programs" section
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleToggle('isFeatured')}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                formData.isFeatured ? 'bg-brand-accent' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <motion.div
                className="absolute top-1 w-4 h-4 bg-white rounded-full shadow"
                animate={{ left: formData.isFeatured ? '28px' : '4px' }}
                transition={{ duration: 0.2 }}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-dark-border">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-brand-primary" />
          Internal Notes
        </h3>

        <textarea
          name="notes"
          value={formData.notes || ''}
          onChange={handleChange}
          rows={3}
          placeholder="Add any internal notes about this schedule..."
          className="w-full px-4 py-3 border border-gray-200 dark:border-dark-border rounded-xl
                   bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                   focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary
                   resize-none"
        />
      </div>

      {/* Submit Button */}
      <div className="flex justify-end gap-4">
        <button
          type="submit"
          disabled={isLoading}
          className="px-8 py-3 bg-brand-primary text-white rounded-xl font-semibold
                   hover:bg-brand-primaryDark transition-colors disabled:opacity-50
                   disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Saving...
            </>
          ) : (
            <>{initialData ? 'Update Schedule' : 'Create Schedule'}</>
          )}
        </button>
      </div>
    </form>
  );
};

export default ScheduleForm;
