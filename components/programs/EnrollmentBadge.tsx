import React, { useEffect, useState } from "react";
import { Calendar, Play, Phone, MapPin } from "lucide-react";
import { useKyhCampDates } from "../../hooks/useKyhCampDates";
import { Program } from "../../types/program";
import { ProgramSchedule } from "../../types/programSchedule";
import { firestoreSchedulesApi } from "../../services/firestoreSchedules";
import { useHoldPage } from "@/hooks/usePageLoading";

interface EnrollmentBadgeProps {
  program: Program;
  size?: 'sm' | 'md';
  className?: string;
}

function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatShortDate(dateStr: string): string {
  const date = parseISODate(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  });
}

export default function EnrollmentBadge({
  program,
  size = 'sm',
  className = ''
}: EnrollmentBadgeProps) {
  const [nextSchedule, setNextSchedule] = useState<ProgramSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);

  const config = program.enrollmentConfig;
  const model = config?.model || (program.type === 'residential' ? 'contact' : 'payment');

  const { camps: kyhCamps, loading: kyhLoading } = useKyhCampDates();

  useEffect(() => {
    const fetchNextSchedule = async () => {
      if (model === 'scheduled') {
        try {
          const programIdentifier = program.slug || program.id;
          const schedules = await firestoreSchedulesApi.getUpcomingByProgram(programIdentifier, 1);
          if (schedules.length > 0) {
            setNextSchedule(schedules[0]);
          }
        } catch (error) {
          console.error('Error fetching next schedule:', error);
        }
      }
      setLoading(false);
    };

    fetchNextSchedule();
  }, [program.id, program.slug, model]);

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-3 py-1',
  };

  const iconSize = size === 'sm' ? 'w-3 h-3' : 'w-4 h-4';

  // Payment model - Start Anytime
  if (model === 'payment') {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-medium
          bg-brand-accent/10 text-brand-accent dark:bg-brand-accent/20
          ${sizeClasses[size]} ${className}`}
      >
        <Play className={iconSize} />
        Start Anytime
      </span>
    );
  }

  // Scheduled model - Show next date or enquiry option
  if (model === 'scheduled') {
    if (loading) {
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full font-medium
            bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400 animate-pulse
            ${sizeClasses[size]} ${className}`}
        >
          <Calendar className={iconSize} />
          Loading...
        </span>
      );
    }

    if (nextSchedule) {
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full font-medium
            bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400
            ${sizeClasses[size]} ${className}`}
        >
          <Calendar className={iconSize} />
          Next: {formatShortDate(nextSchedule.startDate)}
        </span>
      );
    }

    // No schedules - show enquiry badge
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-medium
          bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400
          ${sizeClasses[size]} ${className}`}
      >
        <Phone className={iconSize} />
        Enquire for Dates
      </span>
    );
  }

  // KYH Booking model - Show next camp or enquiry
  if (model === 'kyh-booking') {
    if (kyhLoading) {
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full font-medium
            bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400 animate-pulse
            ${sizeClasses[size]} ${className}`}
        >
          <MapPin className={iconSize} />
          Loading...
        </span>
      );
    }

    if (kyhCamps.length > 0) {
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full font-medium
            bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400
            ${sizeClasses[size]} ${className}`}
        >
          <MapPin className={iconSize} />
          Next Camp: {formatShortDate(kyhCamps[0].date)}
        </span>
      );
    }

    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-medium
          bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400
          ${sizeClasses[size]} ${className}`}
      >
        <Phone className={iconSize} />
        Enquire for Dates
      </span>
    );
  }

  // Contact model - Contact for Dates
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium
        bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400
        ${sizeClasses[size]} ${className}`}
    >
      <Phone className={iconSize} />
      Contact for Dates
    </span>
  );
}
