/**
 * Workshop Types
 */

// `import type` is erased at build time. This matters: types/workshop.ts is
// imported by ~20 modules (cards, banner, hooks, both admin pages, the service),
// and a value import here would pull normalizeWorkshopSections into every one.
import type { WorkshopSection } from './workshopSection';

export type WorkshopStatus = 'live' | 'upcoming' | 'past';

export interface WorkshopInstructor {
  name: string;
  title?: string;
  avatarUrl?: string;
  bio?: string;
}

export interface WorkshopEmailConfig {
  confirmationSubject?: string;
  confirmationBody?: string;
  reminderEnabled?: boolean;
  reminderSubject?: string;
  reminderBody?: string;
  postWorkshopEnabled?: boolean;
  postWorkshopSubject?: string;
  postWorkshopBody?: string;
}

export interface Workshop {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  thumbnailUrl?: string;
  scheduledDate: Date;
  durationMinutes: number;
  instructor: WorkshopInstructor;
  /** Optional second host. Absent/null on workshops with a single host. */
  coInstructor?: WorkshopInstructor;
  tags: string[];
  registrationUrl?: string;
  meetingLink?: string;
  videoUrl?: string;
  registeredCount: number;
  maxCapacity?: number;
  /** Manual status override — if set, takes priority over time-based computation */
  statusOverride?: WorkshopStatus;
  isPublished: boolean;
  emailConfig?: WorkshopEmailConfig;
  /** Hero pill, e.g. "Free Workshop". Cosmetic free text; hidden when blank. */
  heroBadge?: string;
  /** Hero format pill, e.g. "Zoom" or "In person". Cosmetic; hidden when blank. */
  formatLabel?: string;
  /** Language of the site-made text on the public page (functions/src/shared/workshopText.ts). Missing = 'en'. */
  language?: 'en' | 'es';
  /**
   * Authored CMS body for the middle band of the detail page.
   *   undefined -> never authored; the page derives a body from this record.
   *   []        -> the author deleted every section; the page shows an empty band.
   * Those are different states. Do not collapse them.
   */
  sections?: WorkshopSection[];
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkshopRegistration {
  id: string;
  workshopId: string;
  workshopTitle: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  whatsappOptIn?: boolean;
  hearAboutUs?: string;
  leadId?: string;
  timezone?: string;
  sessionId?: string;
  status: 'registered' | 'attended' | 'cancelled';
  registeredAt: Date;
  /** Raw tracking snapshot written at registration; read only via trackedSourceLabel. */
  attribution?: unknown;
  env?: unknown;
}

export type CreateWorkshopData = Omit<Workshop, 'id' | 'createdAt' | 'updatedAt' | 'registeredCount'>;
export type UpdateWorkshopData = Partial<Omit<Workshop, 'id' | 'createdAt'>>;
