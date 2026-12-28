// Single source of truth for KYH prep copy. Imported by BOTH Node and the browser:
// keep this file free of imports and of Node/browser-only APIs.

export const KYH_PREP_VERSION = "kyh-prep-v1";

export type KyhLang = "en" | "es";

export const KYH_PREP_DIALOG = {
  title: "Almost booked! 2 things so your assessment works",
  fastingLabel: "Fasting:",
  fastingText: "I understand that I must avoid food for 4 hours before my KYH appointment. I may drink plain water and take necessary prescribed medications as directed.",
  appLabel: "Lifeline Wellness App:",
  appText: "I understand that I must download the Lifeline Wellness app and complete all required questionnaires before my appointment to ensure a smooth and timely assessment.",
  under4hWarning: "Your appointment is less than 4 hours away. If you've eaten in the last 4 hours, go back and pick a later time.",
  confirmPaid: "I understand — continue to payment",
  confirmFree: "I understand — confirm booking",
  back: "Go back",
  helper: (ticked: number) => `Tick both boxes to continue (${ticked} of 2)`,
  progressSaving: "Saving your spot…",
  progressRedirect: "Opening secure payment…",
} as const;

export const KYH_PREVIEW_LINE = "Before your visit: no food for 4 hours before, and download the Lifeline app to finish your questionnaires.";

export const KYH_RETURN_BANNER = "Your payment wasn't finished, so your time isn't reserved yet. Pick a time to try again.";

export const KYH_FASTING_STEP: Record<KyhLang, string> = {
  en: "Do not eat for 4 hours before your appointment. Plain water and your prescribed medications are OK.",
  es: "No comas nada durante las 4 horas antes de tu cita. Puedes tomar agua sola y tus medicamentos recetados.",
};

export const KYH_APP_STEP: Record<KyhLang, string> = {
  en: "Open the Lifeline app and finish your questionnaires.",
  es: "Abre la app de Lifeline y completa tus cuestionarios.",
};

export const HSA_HINT: Record<KyhLang, string> = {
  en: "Paying with an HSA or FSA card? Enter the ZIP code your HSA/FSA provider has on file.",
  es: "¿Pagas con una tarjeta HSA o FSA? Escribe el código postal que tu proveedor de HSA/FSA tiene registrado.",
};

export const FASTING_WINDOW_MS = 4 * 60 * 60 * 1000;

/** True only for in-person KYH events. Every new KYH behaviour is gated on this. */
export function isKyhInPerson(eventType: { programSlug?: string | null; locationType?: string | null } | null | undefined): boolean {
  return !!eventType && eventType.programSlug === "kyh" && eventType.locationType === "in-person";
}

export function toKyhLang(lang: string | null | undefined): KyhLang {
  return lang === "es" ? "es" : "en";
}
