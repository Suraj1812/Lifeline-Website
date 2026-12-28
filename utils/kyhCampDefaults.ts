/**
 * Starting values for a new KYH camp, shared with the Care Partner app.
 *
 * They live on the KYH program record (lifeline_programs/{slug 'kyh'}.campDefaults) so
 * the Website admin form and the app start a camp the same way, and a change is made
 * once. The US price is not repeated there: it is the program's own
 * enrollmentConfig.priceInCents.
 *
 * Every value is checked against what this form can show; anything missing or odd is
 * skipped and today's built-in value stays. No block at all = the form exactly as before.
 * Pure, no imports — tested against the same fixture as the app.
 */

const LOCATION_TYPES = ['google-meet', 'in-person', 'phone', 'custom'] as const;
const QUESTION_TYPES = ['text', 'textarea', 'select', 'phone', 'email'];

interface CampDraft {
  name?: string;
  duration?: number;
  slotIncrement?: number;
  minNotice?: number;
  maxAdvance?: number;
  bufferBefore?: number;
  bufferAfter?: number;
  locationType?: string;
  requiresPayment?: boolean;
  price?: number;
  currency?: string;
  autoCreateLead?: boolean;
  leadTags?: string[];
  customQuestions?: unknown[];
}

export interface KyhCampContext {
  country?: string;             // the Care Partner profile's ISO country
  programPriceInCents?: number; // KYH enrollmentConfig.priceInCents (US price)
  durations: number[];          // session lengths this form offers
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const wholeIn = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function questions(raw: unknown) {
  if (!Array.isArray(raw)) return null;
  const qs = raw.filter(q => isObj(q)
    && typeof q.id === 'string' && q.id
    && typeof q.label === 'string' && q.label.trim()
    && QUESTION_TYPES.includes(q.type as string)
    && typeof q.required === 'boolean'
    && wholeIn(q.order, 0, 100));
  if (qs.length !== raw.length || qs.length === 0) return null;
  return qs.map(q => ({ id: q.id, label: q.label, type: q.type, required: q.required, order: q.order }));
}

export function applyKyhCampDefaults<T extends CampDraft>(base: T, raw: unknown, ctx: KyhCampContext): T {
  if (!isObj(raw)) return base;
  const out: T = { ...base };

  if (typeof raw.name === 'string' && raw.name.trim()) out.name = raw.name.trim();
  if (typeof raw.durationMinutes === 'number' && ctx.durations.includes(raw.durationMinutes)) {
    out.duration = raw.durationMinutes;
    out.slotIncrement = raw.durationMinutes; // one session after another, as the app does
  }
  if (wholeIn(raw.maxAdvanceDays, 1, 365)) out.maxAdvance = raw.maxAdvanceDays;
  if (wholeIn(raw.minNoticeMinutes, 0, 60 * 24 * 14)) out.minNotice = raw.minNoticeMinutes;
  if (wholeIn(raw.bufferBeforeMinutes, 0, 120)) out.bufferBefore = raw.bufferBeforeMinutes;
  if (wholeIn(raw.bufferAfterMinutes, 0, 120)) out.bufferAfter = raw.bufferAfterMinutes;
  if ((LOCATION_TYPES as readonly unknown[]).includes(raw.locationType)) out.locationType = raw.locationType as string;
  if (typeof raw.autoCreateLead === 'boolean') out.autoCreateLead = raw.autoCreateLead;
  if (Array.isArray(raw.leadTags) && raw.leadTags.every(t => typeof t === 'string' && t)) out.leadTags = [...raw.leadTags];
  const qs = questions(raw.questions);
  if (qs) out.customQuestions = qs;

  if (raw.requiresPayment === true) {
    const listed = isObj(raw.pricesByCountry) && ctx.country ? raw.pricesByCountry[ctx.country.toUpperCase()] : undefined;
    const price = isObj(listed) && wholeIn(listed.amount, 1, 1e9) && typeof listed.currency === 'string'
      ? { amount: listed.amount, currency: listed.currency.toLowerCase() }
      : wholeIn(ctx.programPriceInCents, 1, 1e9) ? { amount: ctx.programPriceInCents, currency: 'usd' } : null;
    if (price) {
      out.requiresPayment = true;
      out.price = price.amount;
      out.currency = price.currency;
    }
  } else if (raw.requiresPayment === false) {
    out.requiresPayment = false;
  }
  return out;
}
