/**
 * usePayNow — resolves the next ENROLLABLE cohort and builds a "Pay now" deep
 * link to the existing enrollment page. Lets ready buyers enroll + pay directly
 * instead of waiting for the call. Returns { available:false } when there is no
 * enrollable batch (e.g. all upcoming cohorts past their enrollment cutoff), so
 * callers can hide the CTA — never render a button that points at nothing.
 *
 * The enroll page collects details + charges via Stripe; it also creates a lead
 * with the same journey sessionId (shared via sessionStorage), so the LP
 * Conversions dashboard attributes the direct enrollment to this LP session.
 */
import { useEffect, useState } from 'react';
import { fetchNextCohort } from '../services/landing/cohortSync';

export interface PayNowInfo {
  available: boolean;
  url?: string;
  /** Human label for the batch start, e.g. "June 21". */
  batchLabel?: string;
  startDate?: string;
}

export function usePayNow(programSlug: string, source: string): PayNowInfo {
  const [info, setInfo] = useState<PayNowInfo>({ available: false });

  useEffect(() => {
    let cancelled = false;
    fetchNextCohort(programSlug)
      .then((res) => {
        if (cancelled) return;
        const id = res.next?.id;
        const start = res.next?.startDate;
        if (!id) {
          setInfo({ available: false });
          return;
        }
        const batchLabel = start
          ? new Date(`${start}T12:00:00-04:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
          : undefined;
        const url = `/programs/${encodeURIComponent(programSlug)}/enroll?scheduleId=${encodeURIComponent(id)}&source=${encodeURIComponent(source)}`;
        setInfo({ available: true, url, batchLabel, startDate: start });
      })
      .catch(() => {
        if (!cancelled) setInfo({ available: false });
      });
    return () => {
      cancelled = true;
    };
  }, [programSlug, source]);

  return info;
}
