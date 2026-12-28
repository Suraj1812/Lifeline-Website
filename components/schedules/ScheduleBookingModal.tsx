import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Users,
  MapPin,
  User,
  Mail,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import Modal from '../ui/Modal';
import PhoneInput from '../ui/PhoneInput';
import { firestoreSchedulesApi } from '../../services/firestoreSchedules';
import { firestoreLeadsApi } from '../../services/firestoreLeads';
import { captureUTMParams } from '@/services/journeySession';
import { ProgramSchedule } from '../../types/programSchedule';
import { leadAttributionField } from '@/services/attributionSnapshot';

interface ScheduleBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  schedule: ProgramSchedule;
  onSuccess?: () => void;
}

// Parse ISO date string to Date object in local timezone
const parseISODate = (dateStr: string): Date => {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
};

// Format date range for display
const formatDateRange = (startDate: string, endDate: string): string => {
  const start = parseISODate(startDate);
  const end = parseISODate(endDate);
  const options: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' };

  return `${start.toLocaleDateString('en-US', options)} – ${end.toLocaleDateString('en-US', options)}`;
};

const ScheduleBookingModal: React.FC<ScheduleBookingModalProps> = ({
  isOpen,
  onClose,
  schedule,
  onSuccess,
}) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Basic validation
    if (!formData.name.trim()) {
      setError('Please enter your name');
      return;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }
    if (!formData.phone.trim()) {
      setError('Please enter your phone number');
      return;
    }

    setSubmitting(true);

    try {
      await firestoreSchedulesApi.addRegistration({
        scheduleId: schedule.id,
        programId: schedule.programId,
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        source: 'website',
      });

      // Create/update CRM lead
      const nameParts = formData.name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      const utmParams = captureUTMParams();
      await firestoreLeadsApi.createOrUpdate({
        ...leadAttributionField(), // G1b-1: where this person first came from (set once)
        firstName,
        lastName,
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        source: 'program-enrollment',
        sourceDetail: schedule.programName,
        programInterest: schedule.programId,
        pageUrl: window.location.href,
        ...utmParams,
        stage: 'new',
        stageChangedAt: new Date().toISOString(),
        temperature: 'hot',
        score: 80,
        tags: ['source:program-enrollment', `program:${schedule.programId}`, 'type:scheduled'],
        followUpCount: 0,
      }).catch(console.error);

      setSuccess(true);
      onSuccess?.();
    } catch (err: any) {
      console.error('Registration failed:', err);
      setError(err.message || 'Failed to submit registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    // Reset form state
    setFormData({ name: '', email: '', phone: '' });
    setError(null);
    setSuccess(false);
    onClose();
  };

  const spotsLeft = schedule.capacity - schedule.enrolledCount;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={success ? undefined : 'Reserve Your Spot'}
      size="md"
    >
      {success ? (
        // Success State
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center py-8"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.1, type: 'spring', stiffness: 200 }}
            className="w-20 h-20 bg-brand-primary/10 rounded-full flex items-center justify-center mx-auto mb-6"
          >
            <CheckCircle className="w-10 h-10 text-brand-primary" />
          </motion.div>
          <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Registration Submitted!
          </h3>
          <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-sm mx-auto">
            Thank you for your interest in {schedule.programName}. We'll contact you shortly to
            confirm your reservation.
          </p>
          <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-4 mb-6 text-left">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">Program Details</p>
            <p className="font-semibold text-gray-900 dark:text-white">{schedule.programName}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {formatDateRange(schedule.startDate, schedule.endDate)}
            </p>
          </div>
          <button
            onClick={handleClose}
            className="px-6 py-3 bg-brand-primary text-white rounded-xl font-semibold hover:bg-brand-primaryDark transition-all"
          >
            Done
          </button>
        </motion.div>
      ) : (
        // Form State
        <div className="space-y-6">
          {/* Schedule Summary */}
          <div className="bg-brand-bg dark:bg-dark-bg rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-brand-primary/10 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-brand-primary" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 dark:text-white">
                  {schedule.programName}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {formatDateRange(schedule.startDate, schedule.endDate)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-dark-border">
              {schedule.location && (
                <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                  <MapPin className="w-4 h-4" />
                  {schedule.location}
                </div>
              )}
              <div className="flex items-center gap-2 text-sm">
                <Users className="w-4 h-4 text-brand-accent" />
                <span className={spotsLeft <= 3 ? 'text-amber-600 font-semibold' : 'text-gray-600 dark:text-gray-400'}>
                  {spotsLeft} spots left
                </span>
              </div>
            </div>
          </div>

          {/* Error Alert */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg"
            >
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </motion.div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Full Name *
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="John Doe"
                  required
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 dark:border-dark-border rounded-xl
                           bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                           focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="john@example.com"
                  required
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 dark:border-dark-border rounded-xl
                           bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                           focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
                />
              </div>
            </div>

            {/* Phone */}
            <PhoneInput
              value={formData.phone}
              onChange={(phone) => setFormData((prev) => ({ ...prev, phone }))}
              required
              label="Phone Number"
            />

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-brand-primary text-white rounded-xl font-semibold
                       hover:bg-brand-primaryDark transition-all disabled:opacity-50 disabled:cursor-not-allowed
                       flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Submitting...
                </>
              ) : (
                'Reserve My Spot'
              )}
            </button>

            {/* Note */}
            <p className="text-xs text-center text-gray-500 dark:text-gray-400">
              By submitting, you agree to be contacted about this program. A team member will reach
              out to confirm your reservation and provide next steps.
            </p>
          </form>
        </div>
      )}
    </Modal>
  );
};

export default ScheduleBookingModal;
