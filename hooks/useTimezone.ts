import { useState, useEffect, useCallback } from 'react';
import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import { format } from 'date-fns';

const COMMON_TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'America/Toronto',
  'America/Vancouver',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Kolkata',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export function useTimezone(initialTimezone?: string) {
  const [timezone, setTimezone] = useState<string>(
    initialTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone
  );

  const detectTimezone = useCallback(() => {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }, []);

  useEffect(() => {
    if (!initialTimezone) {
      setTimezone(detectTimezone());
    }
  }, [initialTimezone, detectTimezone]);

  const formatTime = useCallback((isoTime: string, formatStr: string = 'h:mm a') => {
    try {
      return formatInTimeZone(new Date(isoTime), timezone, formatStr);
    } catch {
      return format(new Date(isoTime), formatStr);
    }
  }, [timezone]);

  const formatDate = useCallback((isoTime: string, formatStr: string = 'EEEE, MMMM d, yyyy') => {
    try {
      return formatInTimeZone(new Date(isoTime), timezone, formatStr);
    } catch {
      return format(new Date(isoTime), formatStr);
    }
  }, [timezone]);

  const toLocalTime = useCallback((isoTime: string) => {
    try {
      return toZonedTime(new Date(isoTime), timezone);
    } catch {
      return new Date(isoTime);
    }
  }, [timezone]);

  const getTimezoneAbbr = useCallback(() => {
    try {
      return formatInTimeZone(new Date(), timezone, 'zzz');
    } catch {
      return '';
    }
  }, [timezone]);

  return {
    timezone,
    setTimezone,
    detectTimezone,
    formatTime,
    formatDate,
    toLocalTime,
    getTimezoneAbbr,
    commonTimezones: COMMON_TIMEZONES,
  };
}
