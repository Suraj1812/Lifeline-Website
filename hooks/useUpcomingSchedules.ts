import { useState, useEffect } from 'react';
import { firestoreSchedulesApi } from '../services/firestoreSchedules';
import { ProgramSchedule } from '../types/programSchedule';
import { useHoldPage } from '@/hooks/usePageLoading';

// Cache to avoid redundant Firestore queries
let schedulesCache: Map<string, ProgramSchedule> | null = null;
let cacheTimestamp = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

/**
 * Returns a map of programId -> nearest upcoming ProgramSchedule (within 30 days)
 */
export function useUpcomingSchedules(): {
  scheduleMap: Map<string, ProgramSchedule>;
  loading: boolean;
} {
  const [scheduleMap, setScheduleMap] = useState<Map<string, ProgramSchedule>>(new Map());
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);

  useEffect(() => {
    const fetch = async () => {
      const now = Date.now();

      // Check cache
      if (schedulesCache && now - cacheTimestamp < CACHE_DURATION) {
        setScheduleMap(schedulesCache);
        setLoading(false);
        return;
      }

      try {
        const upcoming = await firestoreSchedulesApi.getUpcoming();

        const thirtyDaysFromNow = new Date();
        thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
        const cutoffDate = thirtyDaysFromNow.toISOString().split('T')[0];
        const today = new Date().toISOString().split('T')[0];

        const map = new Map<string, ProgramSchedule>();

        for (const schedule of upcoming) {
          if (schedule.startDate > cutoffDate || schedule.startDate < today) continue;

          const existing = map.get(schedule.programId);
          if (!existing || schedule.startDate < existing.startDate) {
            map.set(schedule.programId, schedule);
          }
        }

        schedulesCache = map;
        cacheTimestamp = Date.now();
        setScheduleMap(map);
      } catch (error) {
        console.error('Error fetching upcoming schedules:', error);
      } finally {
        setLoading(false);
      }
    };

    fetch();
  }, []);

  return { scheduleMap, loading };
}
