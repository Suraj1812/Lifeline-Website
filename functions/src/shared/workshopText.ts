/**
 * Site-made text on a workshop's public page, in English and Spanish (6 Nov 2026).
 *
 * One table for the page (components/workshops/*, via WorkshopTextContext) and the page server
 * (shared/workshopFirstScreen.ts). No imports, so both sides can use it. The English values are the
 * page's text before this table existed: an English workshop page reads exactly as before.
 * Spanish wording was approved by Aditya (tú, the tone of the posters and the confirmation email).
 * Values saved to Firestore or sent to analytics (option values, event names) never come from here.
 */

export type WorkshopLanguage = "en" | "es";

/** Firestore rules are open: only exactly 'es' turns Spanish on. */
export function toWorkshopLanguage(raw: unknown): WorkshopLanguage {
  return raw === "es" ? "es" : "en";
}

/** es-US keeps "CST" and US date order; es-419 / es-PR print "GMT-6". */
export function workshopLocale(lang: WorkshopLanguage): string {
  return lang === "es" ? "es-US" : "en-US";
}

export interface WorkshopText {
  homeAria: string;
  breadcrumbAria: string;
  workshops: string;
  statusLive: string;
  statusUpcoming: string;
  statusPast: string;
  minutes: (n: number) => string;
  ends: (time: string) => string;
  seeWhatsInside: string;
  ctaRegister: string;
  ctaJoinLive: string;
  ctaWatchRecording: string;
  stickyRegister: string;
  bandRegister: string;
  bandLive: string;
  bandEnded: string;
  seeUpcoming: string;
  hostOne: string;
  hostMany: string;
  share: string;
  linkCopied: string;
  allWorkshops: string;
  aboutWorkshop: string;
  designFrameTitle: string;
  loadingWorkshop: string;
  openingForm: string;
  form: {
    heading: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    whatsapp: string;
    hearAbout: string;
    submit: string;
    submitting: string;
    errorSummary: string;
    firstNameRequired: string;
    hearAboutRequired: string;
    phoneForWhatsapp: string;
    full: string;
    fullDetail: (n: number) => string;
    fullOnSubmit: string;
    failed: string;
    tryAgain: string;
    successTitle: string;
    alreadyTitle: string;
    sentTo: (email: string) => string;
    googleCalendar: string;
    appleCalendar: string;
  };
  register: {
    with: (hosts: string) => string;
    min: (n: number) => string;
    hostedBy: (hosts: string) => string;
    timesShownIn: (tz: string) => string;
    endedTitle: string;
    endedDetail: string;
    browseUpcoming: string;
    browseOther: string;
    liveTitle: string;
    liveDetail: string;
  };
  hearAboutLabels: Record<string, string>;
}

export const WORKSHOP_TEXT: Record<WorkshopLanguage, WorkshopText> = {
  en: {
    homeAria: "Home",
    breadcrumbAria: "Breadcrumb",
    workshops: "Workshops",
    statusLive: "LIVE NOW",
    statusUpcoming: "UPCOMING",
    statusPast: "PAST",
    minutes: (n) => `${n} minutes`,
    ends: (time) => ` · ends ${time}`,
    seeWhatsInside: "See what’s inside",
    ctaRegister: "Register for the workshop",
    ctaJoinLive: "Join Live",
    ctaWatchRecording: "Watch Recording",
    stickyRegister: "Register",
    bandRegister: "Save your seat",
    bandLive: "This workshop is happening now",
    bandEnded: "This workshop has ended",
    seeUpcoming: "See upcoming workshops",
    hostOne: "Your host",
    hostMany: "Your hosts",
    share: "Share",
    linkCopied: "Link copied!",
    allWorkshops: "All Workshops",
    aboutWorkshop: "About this workshop",
    designFrameTitle: "Workshop details",
    loadingWorkshop: "Loading workshop",
    // English pages keep their bilingual texts (owner, 6 Nov 2026).
    openingForm: "Abriendo el formulario… · Opening the form…",
    form: {
      heading: "Register for this Workshop",
      firstName: "First Name *",
      lastName: "Last Name",
      email: "Email Address *",
      phone: "Phone (optional)",
      whatsapp: "Receive updates via WhatsApp",
      hearAbout: "Where did you hear about us? *",
      submit: "Register Now",
      submitting: "Registering...",
      errorSummary: "Revisa los campos en rojo · Check the fields in red",
      firstNameRequired: "Escribe tu nombre · First name is required",
      hearAboutRequired: "Elige cómo nos conociste · Please select how you heard about us",
      phoneForWhatsapp: "Escribe tu teléfono para WhatsApp · Add your phone for WhatsApp updates",
      full: "Workshop Full",
      fullDetail: (n) => `All ${n} spots have been taken.`,
      fullOnSubmit: "Sorry, this workshop is now full.",
      failed: "Something went wrong. Please try again.",
      tryAgain: "Try again",
      successTitle: "You're Registered!",
      alreadyTitle: "You're already registered",
      sentTo: (email) => `We just sent a confirmation email to ${email}. If you don't see it, check Promotions or Spam.`,
      googleCalendar: "Add to Google Calendar",
      appleCalendar: "Download .ics",
    },
    register: {
      with: (hosts) => `with ${hosts}`,
      min: (n) => `${n} min`,
      hostedBy: (hosts) => `Hosted by ${hosts}`,
      timesShownIn: (tz) => `Times shown in ${tz}`,
      endedTitle: "This workshop has ended",
      endedDetail: "Registration is no longer available.",
      browseUpcoming: "Browse upcoming workshops",
      browseOther: "Browse Other Workshops",
      liveTitle: "Registration Unavailable",
      liveDetail: "This workshop is currently live.",
    },
    hearAboutLabels: {},
  },
  es: {
    homeAria: "Inicio",
    breadcrumbAria: "Ruta de navegación",
    workshops: "Talleres",
    statusLive: "EN VIVO",
    statusUpcoming: "PRÓXIMO",
    statusPast: "FINALIZADO",
    minutes: (n) => `${n} minutos`,
    ends: (time) => ` · termina ${time}`,
    seeWhatsInside: "Ver qué incluye",
    ctaRegister: "Regístrate gratis",
    ctaJoinLive: "Unirme en vivo",
    ctaWatchRecording: "Ver la grabación",
    stickyRegister: "Regístrate gratis",
    bandRegister: "Reserva tu lugar",
    bandLive: "El taller está en vivo",
    bandEnded: "Este taller ya terminó",
    seeUpcoming: "Ver próximos talleres",
    hostOne: "Presentado por",
    hostMany: "Presentado por",
    share: "Compartir",
    linkCopied: "¡Enlace copiado!",
    allWorkshops: "Todos los talleres",
    aboutWorkshop: "Sobre este taller",
    designFrameTitle: "Detalles del taller",
    loadingWorkshop: "Cargando el taller",
    openingForm: "Abriendo el formulario…",
    form: {
      heading: "Reserva tu lugar gratis",
      firstName: "Nombre *",
      lastName: "Apellido",
      email: "Correo electrónico *",
      phone: "Teléfono (opcional)",
      whatsapp: "Quiero recordatorios por WhatsApp",
      hearAbout: "¿Cómo te enteraste? *",
      submit: "Reservar mi lugar gratis",
      submitting: "Reservando…",
      errorSummary: "Revisa los campos en rojo",
      firstNameRequired: "Escribe tu nombre",
      hearAboutRequired: "Elige cómo te enteraste",
      phoneForWhatsapp: "Escribe tu teléfono para recibir los recordatorios por WhatsApp",
      full: "Taller lleno",
      fullDetail: (n) => `Ya se ocuparon los ${n} lugares.`,
      fullOnSubmit: "Lo sentimos, este taller ya está lleno.",
      failed: "Algo salió mal. Inténtalo de nuevo.",
      tryAgain: "Intentar de nuevo",
      successTitle: "¡Listo! Tu lugar está reservado",
      alreadyTitle: "Ya tienes tu lugar reservado",
      sentTo: (email) => `Te acabamos de enviar un correo de confirmación a ${email}. Si no lo ves, revisa Promociones o Spam.`,
      googleCalendar: "Agregar a Google Calendar",
      appleCalendar: "Agregar al calendario del iPhone",
    },
    register: {
      with: (hosts) => `con ${hosts}`,
      min: (n) => `${n} min`,
      hostedBy: (hosts) => `Presentado por ${hosts}`,
      timesShownIn: (tz) => `Horario en ${tz}`,
      endedTitle: "Este taller ya terminó",
      endedDetail: "Ya no es posible inscribirse.",
      browseUpcoming: "Ver próximos talleres",
      browseOther: "Ver otros talleres",
      liveTitle: "Inscripción no disponible",
      liveDetail: "El taller está en vivo ahora.",
    },
    // Labels only; the stored values (constants/hearAboutUs.ts) never change.
    hearAboutLabels: {
      email: "Correo electrónico",
      facebook: "Facebook",
      whatsapp: "WhatsApp",
      instagram: "Instagram",
      friend: "Un amigo o familiar",
      website: "Sitio web",
      google: "Búsqueda en Google",
      ai_assistant: "ChatGPT u otra IA",
      blog: "Blog de Lifeline",
      care_partner: "Un Care Partner de Lifeline",
    },
  },
};

const CENTRAL = "America/Chicago";

function fmt(date: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(locale, options).format(date);
}

/** "5:30 p.m." style time in a zone (es) or "5:30 PM" (en). */
export function workshopTime(date: Date, lang: WorkshopLanguage, timeZone?: string): string {
  return fmt(date, workshopLocale(lang), { hour: "numeric", minute: "2-digit", hour12: true, ...(timeZone ? { timeZone } : {}) });
}

/**
 * Spanish pages show the poster's time (US Central) and, when it differs, the visitor's own time:
 * "mié, 11 de nov de 2026 · 5:30 p.m. hora del centro" + " (3:30 p.m. en tu hora)".
 * `visitorZone` is the visitor's IANA zone (omit on the server: the page adds it in the browser).
 */
export function spanishWhen(date: Date, visitorZone?: string): { main: string; local: string } {
  // Built from parts: Safari formats es-US dates as "lun, nov 9, 2026", Chrome and Node as "lun, 9 de nov de 2026".
  // One shape everywhere, so the server copy and the page read the same.
  const parts = new Intl.DateTimeFormat("es-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: CENTRAL }).formatToParts(date);
  const part = (type: string) => (parts.find((x) => x.type === type)?.value || "").replace(/\.$/, "");
  const day = `${part("weekday")}, ${part("day")} de ${part("month")} de ${part("year")}`;
  const central = workshopTime(date, "es", CENTRAL);
  const main = `${day} · ${central} hora del centro`;
  if (!visitorZone) return { main, local: "" };
  let own = "";
  try {
    own = workshopTime(date, "es", visitorZone);
  } catch {
    return { main, local: "" };
  }
  return { main, local: own && own !== central ? ` (${own} en tu hora)` : "" };
}

// Spanish words for the US zones, keyed by the en-US short name (so every alias of a zone matches).
const SPANISH_ZONE_WORDS: Record<string, string> = {
  CST: "hora del centro",
  CDT: "hora del centro",
  PST: "hora del Pacífico",
  PDT: "hora del Pacífico",
  MST: "hora de la montaña",
  MDT: "hora de la montaña",
  EST: "hora del este",
  EDT: "hora del este",
  AKST: "hora de Alaska",
  AKDT: "hora de Alaska",
  HST: "hora de Hawái",
  HDT: "hora de Hawái",
  AST: "hora del Atlántico",
  ADT: "hora del Atlántico",
};

/**
 * "hora del centro" for a US zone; any other zone keeps its short name ("GMT+5:30").
 * Throws on an unknown IANA zone, like Intl does (callers fall back to US Central).
 */
export function spanishZoneWords(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "short", timeZone }).formatToParts(date);
  const abbr = parts.find((p) => p.type === "timeZoneName")?.value || "";
  return SPANISH_ZONE_WORDS[abbr] || abbr;
}
