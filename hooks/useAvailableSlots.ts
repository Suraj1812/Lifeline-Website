import { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '@/services/api';
import type { AvailableSlot } from '@/types/scheduling';

interface UseAvailableSlotsOptions {
  eventTypeId: string;
  date: string; // ISO date YYYY-MM-DD
  timezone: string;
  enabled?: boolean;
}

export function useAvailableSlots({ eventTypeId, date, timezone, enabled = true }: UseAvailableSlotsOptions) {
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSlots = useCallback(async () => {
    if (!eventTypeId || !date || !timezone || !enabled) {
      setSlots([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ date, tz: timezone });
      const data = await apiRequest<{ slots: AvailableSlot[] }>(
        `/scheduling/event-types/${eventTypeId}/slots?${params.toString()}`
      );
      setSlots(data.slots || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load available times');
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }, [eventTypeId, date, timezone, enabled]);

  useEffect(() => {
    fetchSlots();
  }, [fetchSlots]);

  return { slots, loading, error, refetch: fetchSlots };
}
