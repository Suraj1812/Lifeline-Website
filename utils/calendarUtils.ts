/**
 * Calendar Utilities
 * Generate .ics files and Google Calendar URLs for workshop events
 */

export interface CalendarEvent {
  title: string;
  description?: string;
  location?: string;
  startDate: Date;
  endDate: Date;
  url?: string;
}

function formatDateUTC(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return (
    date.getUTCFullYear().toString() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    'T' +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    'Z'
  );
}

function escapeICS(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

/** Generate a valid iCalendar (.ics) string for an event */
export function generateICS(event: CalendarEvent): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lifeline Wellness//Workshop//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `DTSTART:${formatDateUTC(event.startDate)}`,
    `DTEND:${formatDateUTC(event.endDate)}`,
    `SUMMARY:${escapeICS(event.title)}`,
  ];

  if (event.description) {
    lines.push(`DESCRIPTION:${escapeICS(event.description)}`);
  }
  if (event.location) {
    lines.push(`LOCATION:${escapeICS(event.location)}`);
  }
  if (event.url) {
    lines.push(`URL:${event.url}`);
  }

  lines.push(
    `DTSTAMP:${formatDateUTC(new Date())}`,
    `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@lifelinewellness`,
    'END:VEVENT',
    'END:VCALENDAR',
  );

  return lines.join('\r\n');
}

/** Generate a Google Calendar "add event" URL */
export function getGoogleCalendarUrl(event: CalendarEvent): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${formatDateUTC(event.startDate)}/${formatDateUTC(event.endDate)}`,
  });

  if (event.description) {
    params.set('details', event.description);
  }
  if (event.location) {
    params.set('location', event.location);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Build a CalendarEvent from a Workshop object */
export function getWorkshopCalendarEvent(workshop: {
  title: string;
  shortDescription?: string;
  description?: string;
  meetingLink?: string;
  scheduledDate: Date;
  durationMinutes: number;
}): CalendarEvent {
  const startDate = new Date(workshop.scheduledDate);
  const endDate = new Date(startDate.getTime() + workshop.durationMinutes * 60 * 1000);
  return {
    title: workshop.title,
    description: workshop.shortDescription || workshop.description?.slice(0, 200) || '',
    location: workshop.meetingLink || '',
    startDate,
    endDate,
  };
}

/** Trigger download of an .ics file in the browser */
export function downloadICS(event: CalendarEvent): void {
  const content = generateICS(event);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${event.title.replace(/[^a-zA-Z0-9]/g, '_')}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
