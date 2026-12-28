/**
 * The batch (dates and rooms) a residential stay page offers.
 *
 * - A batch named in the link is used when it belongs to this program.
 * - The test site uses the program's stagingOnly test batch, because the real batch is shared
 *   with the live site and a test booking must never take a real room.
 * - Otherwise: the next visible batch that still has a room.
 */
import type { ProgramSchedule } from '@/types/programSchedule';
import { isStagingMode } from '@/services/collectionNames';
import { firestoreSchedulesApi } from '@/services/firestoreSchedules';

export async function loadStayBatch(programSlug: string, requestedId?: string | null): Promise<ProgramSchedule | null> {
  if (requestedId) {
    const named = await firestoreSchedulesApi.get(requestedId);
    if (named && named.programId === programSlug) return named;
  }
  if (isStagingMode) {
    // The test batch only: when it is full the test site says "closed", it never falls back to the real batch.
    const testBatch = await firestoreSchedulesApi.getStagingTestBatch(programSlug);
    if (testBatch) return !testBatch.capacity || (testBatch.enrolledCount || 0) < testBatch.capacity ? testBatch : null;
  }
  const upcoming = await firestoreSchedulesApi.getUpcomingByProgram(programSlug, 5);
  return upcoming.find((s) => !s.capacity || (s.enrolledCount || 0) < s.capacity) ?? null;
}
