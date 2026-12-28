import { useCallback, useEffect, useState } from 'react';
import { getSessionStorage, readStoredAck, writeStoredAck } from '@/utils/kyhPrepFlow';

/**
 * Remembers that the guest confirmed the KYH prep boxes for this event type, in page state and in
 * sessionStorage, so the pop-up re-opens pre-ticked after an error or a return from Stripe.
 * Works without storage (state only).
 */
export function useKyhPrepAck(eventTypeId: string | null) {
  const [acceptedAt, setAcceptedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!eventTypeId) return;
    const stored = readStoredAck(getSessionStorage(), eventTypeId);
    if (stored) setAcceptedAt(prev => prev ?? stored);
  }, [eventTypeId]);

  /** Records the first confirm and returns its time; later confirms keep the first time. */
  const remember = useCallback((): string => {
    const at = acceptedAt ?? new Date().toISOString();
    if (!acceptedAt) setAcceptedAt(at);
    if (eventTypeId) writeStoredAck(getSessionStorage(), eventTypeId, at);
    return at;
  }, [acceptedAt, eventTypeId]);

  return { acceptedAt, remember };
}
