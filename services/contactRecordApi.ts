/** Contact page client. Talks to /api/contact-record/* (the contactRecord function); auth injected by services/api.ts. */
import { apiRequest } from "@/services/api";
import type { ContactOverview, OverviewTask, SectionName, SectionView } from "@/types/contactRecord";

export type CheckupType = "first" | "start" | "end" | "other";

export interface CheckupReadings {
  weightLbs?: number;
  bmi?: number;
  bpSys?: number;
  bpDia?: number;
  glucose?: number;
  energy?: number;
  notes?: string;
}

export interface Checkup {
  id: string;
  type: CheckupType;
  takenAt: string;
  readings: CheckupReadings;
  enteredByName: string;
}

export interface ExistingReading {
  label: string;
  value: string;
  source: string;
  at?: string;
}

export interface TextStatus {
  canText: boolean;
  reason?: string;
  optedOut: boolean;
  /** The person replied STOP themselves: staff can't turn texts back on. */
  optedOutByReply?: boolean;
  quietNow?: boolean;
  zoneKnown?: boolean;
  sendAfterWords?: string;
}

export type LinkChannel = "sms" | "email" | "copy";
export type SendResult =
  | { status: "sent" }
  | { status: "copied"; link: string }
  | { status: "queued"; sendAfter: string; words: string };

export type AskField = "language" | "healthConcerns" | "allergies" | "birthday" | "gender" | "zip";

export interface InfoRequestStatus {
  createdAt?: string;
  answered?: boolean;
  live?: boolean;
  sendsLeft?: number;
  fields?: AskField[];
}

export interface BookingCalendar {
  profileId: string;
  name: string;
  slug: string;
  associateDocId?: string;
  events: Array<{ id: string; name: string; slug: string }>;
}

export interface FormQuestion {
  key: AskField;
  label: string;
  type: "choice" | "multi" | "date" | "zip";
  options?: Array<{ value: string; label: string }>;
}

export interface StaffAlert {
  id: string;
  kind: "task-assigned" | "task-due" | "sms-reply";
  text: string;
  leadId: string;
  taskId?: string;
  createdAt: string;
  read: boolean;
}

const base = (leadId: string) => `/contact-record/${encodeURIComponent(leadId)}`;

/** A random id for one click, so a double click or a retry is done once by the server. */
export function newRequestId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const contactRecordApi = {
  /** Ask the server to load its shared lists ahead of the first contact (fire and forget). */
  warm: () => apiRequest<void>(`/contact-record/warm`, { requireAuth: true }),
  overview: (leadId: string) => apiRequest<ContactOverview>(`${base(leadId)}/overview`, { requireAuth: true }),
  section: (leadId: string, name: SectionName) => apiRequest<SectionView>(`${base(leadId)}/section/${name}`, { requireAuth: true }),
  leadForClientId: (n: string) => apiRequest<{ leadId: string }>(`/contact-record/client-id/${encodeURIComponent(n)}`, { requireAuth: true }),
  tasks: (leadId: string) => apiRequest<{ tasks: OverviewTask[] }>(`${base(leadId)}/tasks`, { requireAuth: true }),
  addTask: (leadId: string, body: { title: string; dueAt?: string; assignedTo?: string; clientRequestId: string }) =>
    apiRequest<{ id: string; created: boolean }>(`${base(leadId)}/tasks`, { method: "POST", body, requireAuth: true }),
  setTaskDone: (leadId: string, taskId: string, done: boolean) =>
    apiRequest<{ id: string; status: string }>(`${base(leadId)}/tasks/${encodeURIComponent(taskId)}`, { method: "PUT", body: { done }, requireAuth: true }),
  checkups: (leadId: string) => apiRequest<{ checkups: Checkup[]; existing: ExistingReading[] }>(`${base(leadId)}/checkups`, { requireAuth: true }),
  addCheckup: (leadId: string, body: { type: CheckupType; takenAt: string; readings: CheckupReadings; clientRequestId: string }) =>
    apiRequest<{ id: string; created: boolean }>(`${base(leadId)}/checkups`, { method: "POST", body, requireAuth: true }),
  removeCheckup: (leadId: string, id: string) =>
    apiRequest<{ ok: boolean }>(`${base(leadId)}/checkups/${encodeURIComponent(id)}`, { method: "DELETE", requireAuth: true }),
  textStatus: (leadId: string) => apiRequest<TextStatus>(`${base(leadId)}/text-status`, { requireAuth: true }),
  sendText: (leadId: string, body: string, clientRequestId: string) =>
    apiRequest<SendResult>(`${base(leadId)}/text`, { method: "POST", body: { body, clientRequestId }, requireAuth: true }),
  setTextOptOut: (leadId: string, optedOut: boolean) =>
    apiRequest<{ optedOut: boolean }>(`${base(leadId)}/text-optout`, { method: "POST", body: { optedOut }, requireAuth: true }),
  infoRequestStatus: (leadId: string) => apiRequest<InfoRequestStatus>(`${base(leadId)}/info-request`, { requireAuth: true }),
  sendInfoRequest: (leadId: string, body: { fields: AskField[]; channel: LinkChannel; clientRequestId: string; resend?: boolean }) =>
    apiRequest<SendResult>(`${base(leadId)}/info-request`, { method: "POST", body, requireAuth: true }),
  bookingCalendars: (leadId: string) =>
    apiRequest<{ calendars: BookingCalendar[]; defaultProfileId?: string; lastLink?: { sentAt: string; bookedAt?: string } }>(`${base(leadId)}/booking-calendars`, { requireAuth: true }),
  sendBookingLink: (leadId: string, body: { profileId: string; eventTypeId: string; channel: LinkChannel; clientRequestId: string }) =>
    apiRequest<SendResult>(`${base(leadId)}/booking-link`, { method: "POST", body, requireAuth: true }),
  reports: (leadId: string) =>
    apiRequest<{ reports: Array<{ id: string; type: string; label: string; completedAt: string }> }>(`${base(leadId)}/reports`, { requireAuth: true }),
  reportPdf: (leadId: string, reportId: string) =>
    apiRequest<{ filename: string; pdfBase64: string }>(`${base(leadId)}/reports/${encodeURIComponent(reportId)}/pdf`, { requireAuth: true }),
  myAlerts: () => apiRequest<{ alerts: StaffAlert[] }>(`/contact-record/alerts/mine`, { requireAuth: true }),
  markAlertRead: (id: string) => apiRequest<{ ok: boolean }>(`/contact-record/alerts/${encodeURIComponent(id)}/read`, { method: "POST", requireAuth: true }),
};

/** Public calls made by the links customers get (no sign-in). */
export const infoFormApi = {
  form: (token: string) => apiRequest<{ lang: "en" | "es"; from: string; questions: FormQuestion[] }>(`/info/form`, { method: "POST", body: { token } }),
  submit: (token: string, answers: Record<string, unknown>) => apiRequest<{ ok: boolean }>(`/info/submit`, { method: "POST", body: { token, answers } }),
  bookingPrefill: (code: string) => apiRequest<{ name?: string; email?: string; phone?: string }>(`/info/booking-prefill`, { method: "POST", body: { code } }),
};
