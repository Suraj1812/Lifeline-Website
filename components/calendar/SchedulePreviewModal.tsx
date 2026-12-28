/**
 * SchedulePreviewModal Component
 * Quick preview modal showing program schedule details with CTAs
 */

import React from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  Users,
  Clock,
  DollarSign,
  Home,
  Laptop,
  ArrowRight,
  X,
  AlertCircle,
} from 'lucide-react';
import Modal from '@/components/ui/Modal';
import { ProgramSchedule } from '@/types/programSchedule';
import {
  formatDateRange,
  getSpotsRemaining,
  isFullyBooked,
  isAlmostFull,
  isEnrollmentOpen,
  formatEnrollmentCutoff,
  getTimeUntilStart,
} from './calendarUtils';
import { lightPhoto } from '@/utils/lightPhoto';

// Program images mapping
const PROGRAM_IMAGES: Record<string, string> = {
  'tyh-residential': '/photos/three-friends.webp',
  'cancer-wellness': '/photos/hug.webp',
  'life-refresh': '/photos/walk.webp',
  '4-day-boost': '/photos/stretching.webp',
  'dyh-residential': '/photos/walk.webp',
  'dyh': '/photos/stretching.webp',
  'kyh': '/photos/walk.webp',
};

// Default program taglines
const PROGRAM_TAGLINES: Record<string, string> = {
  'tyh-residential': 'Transform your life with our comprehensive wellness program',
  'cancer-wellness': 'Holistic support for cancer patients and survivors',
  'life-refresh': 'Reset and revitalize your health journey',
  'dyh-residential': 'One week at Lifeline. We do the detox with you',
  '4-day-boost': 'Quick wellness boost to jumpstart your health',
  'dyh': 'Detoxify and rejuvenate from home',
  'kyh': 'Know Your Health - Understand your body better',
};

interface SchedulePreviewModalProps {
  /** The schedule to display */
  schedule: ProgramSchedule | null;
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback to close the modal */
  onClose: () => void;
  /** Optional callback when reserve is clicked */
  onReserve?: (schedule: ProgramSchedule) => void;
}

export const SchedulePreviewModal: React.FC<SchedulePreviewModalProps> = ({
  schedule,
  isOpen,
  onClose,
  onReserve,
}) => {
  const navigate = useNavigate();

  if (!schedule) return null;

  const spotsLeft = getSpotsRemaining(schedule);
  const isFull = isFullyBooked(schedule);
  const almostFull = isAlmostFull(schedule);
  const enrollmentOpen = isEnrollmentOpen(schedule);
  const spotsPercentage = Math.min(100, (schedule.enrolledCount / schedule.capacity) * 100);
  const isResidential = schedule.programType === 'residential';
  const timeUntil = getTimeUntilStart(schedule);

  const programImage = PROGRAM_IMAGES[schedule.programId] || PROGRAM_IMAGES['tyh-residential'];
  const tagline = PROGRAM_TAGLINES[schedule.programId] || 'Join us for a transformative wellness experience';

  const handleReserve = () => {
    if (onReserve) {
      onReserve(schedule);
    } else {
      navigate(`/programs/${schedule.programId}?scheduleId=${schedule.id}`);
    }
    onClose();
  };

  const handleViewDetails = () => {
    navigate(`/programs/${schedule.programId}`);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" showClose={false}>
      <div className="space-y-5">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors z-10"
        >
          <X size={20} className="text-gray-500" />
        </button>

        {/* Header with image */}
        <div className="flex gap-4">
          <div className="relative w-24 h-24 flex-shrink-0 rounded-xl overflow-hidden">
            <img
              src={lightPhoto(programImage)}
              alt={schedule.programName}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
          </div>

          <div className="flex-1 min-w-0">
            {/* Program type badge */}
            <span
              className={`
                inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold mb-2
                ${isResidential
                  ? 'bg-brand-primary text-white'
                  : 'bg-brand-accent text-brand-text'
                }
              `}
            >
              {isResidential ? <Home size={12} /> : <Laptop size={12} />}
              {isResidential ? 'Residential' : 'At Home'}
            </span>

            <h3 className="text-xl font-bold text-brand-text dark:text-dark-text leading-tight">
              {schedule.programName}
            </h3>

            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 italic line-clamp-2">
              "{tagline}"
            </p>
          </div>
        </div>

        {/* Enrollment closed warning */}
        {!enrollmentOpen && (
          <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
            <AlertCircle size={18} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-800 dark:text-amber-200">
                Enrollment has closed
              </p>
              <p className="text-amber-700 dark:text-amber-300">
                The deadline was {formatEnrollmentCutoff(schedule)}
              </p>
            </div>
          </div>
        )}

        {/* Details grid */}
        <div className="grid grid-cols-2 gap-3 p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-xl">
          <InfoRow
            icon={<Calendar size={16} />}
            label="Dates"
            value={formatDateRange(schedule.startDate, schedule.endDate)}
          />
          <InfoRow
            icon={<MapPin size={16} />}
            label="Location"
            value={schedule.location || (isResidential ? 'Knoxville, IL' : 'Online')}
          />
          <InfoRow
            icon={<Clock size={16} />}
            label="Starts"
            value={timeUntil}
          />
          <InfoRow
            icon={<Users size={16} />}
            label="Spots"
            value={isFull ? 'Fully booked' : `${spotsLeft} available`}
            valueClassName={isFull ? 'text-red-500' : almostFull ? 'text-amber-500' : ''}
          />
        </div>

        {/* Capacity progress bar - only show when at least 1 enrolled */}
        {schedule.enrolledCount > 0 && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {schedule.enrolledCount} enrolled
              </span>
              <span
                className={`text-sm font-semibold ${
                  isFull
                    ? 'text-red-500'
                    : almostFull
                      ? 'text-amber-500'
                      : 'text-brand-accent'
                }`}
              >
                {spotsLeft} spots left
              </span>
            </div>
            <div className="h-2.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${spotsPercentage}%` }}
                transition={{ duration: 0.5 }}
                className={`h-full rounded-full ${
                  isFull
                    ? 'bg-red-500'
                    : almostFull
                      ? 'bg-amber-500'
                      : 'bg-brand-primary'
                }`}
              />
            </div>
          </div>
        )}

        {/* CTAs */}
        <div className="space-y-3 pt-2">
          <motion.button
            onClick={handleReserve}
            disabled={isFull || !enrollmentOpen}
            whileHover={(isFull || !enrollmentOpen) ? undefined : { scale: 1.02 }}
            whileTap={(isFull || !enrollmentOpen) ? undefined : { scale: 0.98 }}
            className={`
              w-full py-3.5 rounded-xl font-semibold text-base transition-all
              ${isFull || !enrollmentOpen
                ? 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                : isResidential
                  ? 'bg-brand-primary text-white hover:bg-brand-primary/90 shadow-lg shadow-brand-primary/25'
                  : 'bg-brand-accent text-brand-text hover:bg-brand-accent/90 shadow-lg shadow-brand-accent/25'
              }
            `}
          >
            {isFull ? 'Fully Booked' : !enrollmentOpen ? 'Enrollment Closed' : 'Reserve Your Spot'}
          </motion.button>

          <motion.button
            onClick={handleViewDetails}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className={`
              w-full flex items-center justify-center gap-2 py-3 font-medium
              ${isResidential
                ? 'text-brand-primary hover:text-brand-primaryDark'
                : 'text-brand-accent hover:text-brand-accent/80'
              }
            `}
          >
            View Full Program Details
            <ArrowRight size={16} />
          </motion.button>
        </div>
      </div>
    </Modal>
  );
};

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  valueClassName?: string;
}

const InfoRow: React.FC<InfoRowProps> = ({ icon, label, value, valueClassName = '' }) => (
  <div className="flex flex-col">
    <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 mb-1">
      {icon}
      <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
    </div>
    <span className={`text-sm font-semibold text-brand-text dark:text-dark-text ${valueClassName}`}>
      {value}
    </span>
  </div>
);

export default SchedulePreviewModal;
