/**
 * What a program page says about its start day.
 *
 * An admin can type a short Schedule text on an At Home program ("Starts every Sunday").
 * When that text exists, the page also looks up the next batch a visitor can still join,
 * so the wording beside each Enroll button can name a real date and a real deadline.
 * A program with no Schedule text makes no extra read and its page stays as it was.
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { firestoreSchedulesApi } from '@/services/firestoreSchedules';
import type { Program } from '@/types/program';
import type { ProgramSchedule } from '@/types/programSchedule';
import { toLocalDateKey } from '@/utils/campDates';
import { getPublicScheduleText, type BatchLike } from '@/utils/programSchedule';

export interface ProgramScheduleInfo {
  /** The public Schedule text, e.g. "Starts every Sunday". */
  text: string;
  /** The next batch a visitor can still join. Null while loading and when none is open. */
  nextBatch: BatchLike | null;
  /** The viewer's own calendar day, the same day the checkout uses for its cut-off rule. */
  todayKey: string;
}

const ProgramScheduleContext = createContext<ProgramScheduleInfo | null>(null);

export const ProgramScheduleProvider = ProgramScheduleContext.Provider;

/** Null on any page that is not inside a program page with Schedule text. */
export function useProgramSchedule(): ProgramScheduleInfo | null {
  return useContext(ProgramScheduleContext);
}

/**
 * The first batch the checkout would also offer: still open (the service applies the
 * cut-off rule) and not full (the checkout hides full batches, ProgramEnrollPage). A batch
 * that has already started is skipped, so the page never says "starts" about a past day.
 */
export function pickNextOpenBatch(schedules: ProgramSchedule[], todayKey: string): ProgramSchedule | null {
  return (
    schedules.find((s) => s.startDate >= todayKey && (s.enrolledCount || 0) < (s.capacity || 999)) ?? null
  );
}

export function useProgramScheduleInfo(program: Program): ProgramScheduleInfo | null {
  const text = getPublicScheduleText(program);
  const programKey = program.slug || program.id;
  const [nextBatch, setNextBatch] = useState<BatchLike | null>(null);

  useEffect(() => {
    if (!text || !programKey) {
      setNextBatch(null);
      return;
    }
    let cancelled = false;
    firestoreSchedulesApi
      .getUpcomingByProgram(programKey, 5)
      .then((schedules) => {
        if (!cancelled) setNextBatch(pickNextOpenBatch(schedules, toLocalDateKey(new Date())));
      })
      .catch((error: unknown) => {
        console.error('Error loading the next batch:', error);
        if (!cancelled) setNextBatch(null);
      });
    return () => {
      cancelled = true;
    };
  }, [text, programKey]);

  return useMemo(
    () => (text ? { text, nextBatch, todayKey: toLocalDateKey(new Date()) } : null),
    [text, nextBatch],
  );
}
