/**
 * Email check for the workshop sign-up forms.
 *
 * Why it exists: the forms used `<input type="email">` without `noValidate`, so when the phone's
 * browser disliked an email (an accent, a space, a comma) it silently blocked the form and our own
 * check never ran. The forms now set `noValidate` and use this check instead, which:
 *   - accepts what the browser's own `type="email"` rule accepts (so `o'brien@…` still works),
 *   - names the exact problem and, where it can, offers a corrected address,
 *   - reuses the shared domain lists (typos, throwaway providers, reserved TLDs) in validateEmail().
 *
 * Messages are Spanish first, then English: the workshop ads reach many Spanish speakers.
 */
import { validateEmail } from '@/services/validateEmailAddress';

export type WorkshopEmailProblem =
  | 'empty'
  | 'accent'
  | 'space'
  | 'comma'
  | 'typo'
  | 'disposable'
  | 'tld'
  | 'syntax';

export type WorkshopEmailCheck =
  | { ok: true; email: string }
  | { ok: false; reason: WorkshopEmailProblem; suggestion?: string };

// The browser's rule for a valid `type="email"` value (WHATWG HTML), plus at least one dot in the
// domain, as the forms required before.
const BROWSER_EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

const NON_ASCII = /[^\x00-\x7F]/;

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Apply every automatic fix we know; return the result only if it is a valid address. */
function fixedSuggestion(value: string): string | undefined {
  const fixed = stripAccents(value).replace(/\s+/g, '').replace(/,/g, '.');
  return BROWSER_EMAIL.test(fixed) ? fixed : undefined;
}

export function checkWorkshopEmail(raw: string): WorkshopEmailCheck {
  const value = (raw ?? '').trim().toLowerCase();
  if (!value) return { ok: false, reason: 'empty' };

  if (NON_ASCII.test(value)) {
    const accentFree = stripAccents(value);
    // Only call it an accent problem if removing accents leaves plain ASCII.
    if (!NON_ASCII.test(accentFree)) return { ok: false, reason: 'accent', suggestion: fixedSuggestion(value) };
    return { ok: false, reason: 'syntax' };
  }
  if (/\s/.test(value)) return { ok: false, reason: 'space', suggestion: fixedSuggestion(value) };
  if (value.includes(',')) return { ok: false, reason: 'comma', suggestion: fixedSuggestion(value) };
  if (!BROWSER_EMAIL.test(value)) return { ok: false, reason: 'syntax' };

  const at = value.lastIndexOf('@');
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  // validateEmail's syntax rule rejects some characters browsers allow (e.g. an apostrophe), so ask
  // it about the domain only.
  const domainCheck = validateEmail(`x@${domain}`);
  if (!domainCheck.valid) {
    if (domainCheck.reason === 'typo' && domainCheck.suggestion) {
      const canonicalDomain = domainCheck.suggestion.slice(domainCheck.suggestion.indexOf('@') + 1);
      return { ok: false, reason: 'typo', suggestion: `${local}@${canonicalDomain}` };
    }
    if (domainCheck.reason === 'disposable') return { ok: false, reason: 'disposable' };
    if (domainCheck.reason === 'tld') return { ok: false, reason: 'tld' };
    return { ok: false, reason: 'syntax' };
  }

  return { ok: true, email: value };
}

/** Spanish pages show only the Spanish half of a bilingual "es · en" message (owner, 6 Nov 2026). */
function pick(text: string, lang: 'en' | 'es'): string {
  return lang === 'es' ? text.split(' · ')[0] : text;
}

export function workshopEmailMessage(reason: WorkshopEmailProblem, suggestion?: string, lang: 'en' | 'es' = 'en'): string {
  return pick(workshopEmailMessageBoth(reason, suggestion), lang);
}

/** One message per problem, Spanish first then English. */
function workshopEmailMessageBoth(reason: WorkshopEmailProblem, suggestion?: string): string {
  switch (reason) {
    case 'empty':
      return 'Escribe tu correo · Email is required';
    case 'accent':
      return 'Quita los acentos del correo · Remove accents from the email';
    case 'space':
      return 'El correo no puede tener espacios · Email can’t contain spaces';
    case 'comma':
      return 'Usa un punto, no una coma · Use a dot, not a comma';
    case 'typo':
      return suggestion
        ? `¿Quisiste decir ${suggestion}? · Did you mean ${suggestion}?`
        : 'Revisa tu correo · Check your email';
    case 'disposable':
      return 'Usa un correo permanente · Please use a permanent email';
    case 'tld':
    case 'syntax':
    default:
      return 'Revisa tu correo · Check your email';
  }
}

/** Label for the tap-to-use button next to a suggested address. */
export function workshopEmailSuggestionLabel(suggestion: string, lang: 'en' | 'es' = 'en'): string {
  return pick(workshopEmailSuggestionLabelBoth(suggestion), lang);
}

function workshopEmailSuggestionLabelBoth(suggestion: string): string {
  return `Usar ${suggestion} · Use ${suggestion}`;
}

/** Shown above the submit button whenever any field has a problem. */
export const WORKSHOP_FORM_ERROR_SUMMARY = 'Revisa los campos en rojo · Check the fields in red';
