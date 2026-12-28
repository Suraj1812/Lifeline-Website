/**
 * useCalendarSchedules Hook
 * Fetches and manages program schedules for the calendar component
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { firestoreSchedulesApi } from '@/services/firestoreSchedules';
import { ProgramSchedule } from '@/types/programSchedule';
import { filterUpcomingSchedules, sortSchedulesByDate, addMonths, formatDateToISO } from '@/components/calendar/calendarUtils';
import { useHoldPage } from '@/hooks/usePageLoading';

export interface UseCalendarSchedulesOptions {
  /** Filter by program type */
  programType?: 'residential' | 'digital';
  /** Filter by specific program ID */
  programId?: string;
  /** Filter by multiple program IDs (prefix match: 'tyh' matches 'tyh-residential') */
  programIds?: string[];
  /** Number of months ahead to fetch */
  monthsAhead?: number;
  /** Skip the initial fetch */
  skip?: boolean;
}

export interface UseCalendarSchedulesResult {
  /** All fetched schedules */
  schedules: ProgramSchedule[];
  /** Schedules filtered by current options */
  filteredSchedules: ProgramSchedule[];
  /** Loading state */
  loading: boolean;
  /** Error message if any */
  error: string | null;
  /** Refetch schedules */
  refetch: () => Promise<void>;
  /** Count by program type */
  counts: {
    all: number;
    residential: number;
    digital: number;
  };
}

// Cache for schedules with 5-minute expiry
let schedulesCache: {
  data: ProgramSchedule[] | null;
  timestamp: number;
} = {
  data: null,
  timestamp: 0,
};

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

/**
 * Hook for fetching and filtering program schedules
 */
export function useCalendarSchedules(
  options: UseCalendarSchedulesOptions = {}
): UseCalendarSchedulesResult {
  const { programType, programId, programIds, monthsAhead = 6, skip = false } = options;

  const [schedules, setSchedules] = useState<ProgramSchedule[]>([]);
  const [loading, setLoading] = useState(!skip);
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);

  const fetchSchedules = useCallback(async () => {
    if (skip) return;

    try {
      setLoading(true);
      setError(null);

      // Check cache first
      const now = Date.now();
      if (schedulesCache.data && now - schedulesCache.timestamp < CACHE_DURATION) {
        setSchedules(schedulesCache.data);
        setLoading(false);
        return;
      }

      // Fetch all visible upcoming schedules
      const data = await firestoreSchedulesApi.getUpcoming();

      // Filter to only upcoming/in-progress and visible
      const upcomingSchedules = filterUpcomingSchedules(data);

      // Filter by date range (monthsAhead)
      const maxDate = formatDateToISO(addMonths(new Date(), monthsAhead));
      const filteredByDate = upcomingSchedules.filter(
        schedule => schedule.startDate <= maxDate
      );

      // Sort by start date
      const sortedSchedules = sortSchedulesByDate(filteredByDate);

      // Update cache
      schedulesCache = {
        data: sortedSchedules,
        timestamp: now,
      };

      setSchedules(sortedSchedules);
    } catch (err) {
      console.error('Error fetching calendar schedules:', err);
      setError('Failed to load program schedules. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [skip, monthsAhead]);

  // Initial fetch
  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  // Apply filters (programType, programId, programIds)
  const filteredSchedules = useMemo(() => {
    let result = schedules;

    if (programType) {
      result = result.filter(s => s.programType === programType);
    }

    if (programId) {
      result = result.filter(s => s.programId === programId);
    }

    if (programIds && programIds.length > 0) {
      result = result.filter(s =>
        programIds.some(id => s.programId.startsWith(id))
      );
    }

    return result;
  }, [schedules, programType, programId, programIds]);

  // Calculate counts
  const counts = useMemo(() => ({
    all: schedules.length,
    residential: schedules.filter(s => s.programType === 'residential').length,
    digital: schedules.filter(s => s.programType === 'digital').length,
  }), [schedules]);

  return {
    schedules,
    filteredSchedules,
    loading,
    error,
    refetch: fetchSchedules,
    counts,
  };
}

/**
 * Clear the schedules cache
 * Call this when admin updates schedules
 */
export function clearSchedulesCache(): void {
  schedulesCache = {
    data: null,
    timestamp: 0,
  };
}

export default useCalendarSchedules;
