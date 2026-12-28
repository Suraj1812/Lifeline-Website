/**
 * Program Schedule Types
 * For managing upcoming program dates (residential & digital)
 */

export interface ProgramSchedule {
  id: string;

  // Program reference
  programId: string;           // e.g., 'tyh-residential', 'kyh', 'dyh'
  programType: 'residential' | 'digital';
  programName: string;         // Denormalized for display

  // Date/Time
  startDate: string;           // ISO date: '2026-01-20'
  endDate: string;             // ISO date: '2026-02-02'
  lastEnrollmentDate?: string; // ISO date: enrollment cutoff date (defaults to startDate)

  // Capacity
  capacity: number;
  enrolledCount: number;

  // Status
  status: 'upcoming' | 'in-progress' | 'completed' | 'cancelled';

  // Location (residential only)
  location?: string;           // e.g., 'Knoxville, IL'

  // Display options
  isVisible: boolean;
  isFeatured: boolean;

  // Notes
  notes?: string;

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

export interface ProgramRegistration {
  id: string;
  scheduleId: string;
  programId: string;

  // Contact info
  name: string;
  email: string;
  phone?: string;

  // Status
  status: 'pending' | 'confirmed' | 'cancelled';
  source: string;              // 'website', 'admin', 'phone'

  createdAt: string;
}

// Form data types (without id and timestamps)
export type ProgramScheduleFormData = Omit<ProgramSchedule, 'id' | 'createdAt' | 'updatedAt'>;
export type ProgramRegistrationFormData = Omit<ProgramRegistration, 'id' | 'createdAt'>;

// Filter types for list queries
export interface ProgramScheduleFilters {
  programType?: 'residential' | 'digital';
  status?: ProgramSchedule['status'];
  programId?: string;
  startDateFrom?: string;
  startDateTo?: string;
  isVisible?: boolean;
  isFeatured?: boolean;
}

// Status badge color mapping
export const STATUS_COLORS: Record<ProgramSchedule['status'], { bg: string; text: string; label: string }> = {
  upcoming: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300', label: 'Upcoming' },
  'in-progress': { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-300', label: 'In Progress' },
  completed: { bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-600 dark:text-gray-400', label: 'Completed' },
  cancelled: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-300', label: 'Cancelled' },
};

// Program type badge colors
export const PROGRAM_TYPE_COLORS: Record<ProgramSchedule['programType'], { bg: string; text: string }> = {
  residential: { bg: 'bg-brand-primary', text: 'text-white' },
  digital: { bg: 'bg-brand-accent', text: 'text-brand-text' },
};
