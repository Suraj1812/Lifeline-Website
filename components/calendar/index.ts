/**
 * Calendar Components
 * Barrel export for the Upcoming Programs Calendar
 */

// Main component
export { UpcomingProgramsCalendar } from './UpcomingProgramsCalendar';
export type { UpcomingProgramsCalendarProps } from './UpcomingProgramsCalendar';

// Sub-components
export { CalendarGrid } from './CalendarGrid';
export { CalendarTimeline } from './CalendarTimeline';
export { CalendarFilters } from './CalendarFilters';
export type { FilterType } from './CalendarFilters';
export { SchedulePreviewModal } from './SchedulePreviewModal';

// Utilities
export * from './calendarUtils';

// Default export
export { UpcomingProgramsCalendar as default } from './UpcomingProgramsCalendar';
