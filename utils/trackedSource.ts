/** Admin label for where a workshop registration came from (from tracked attribution). Total: never throws. */

interface Touch {
  tokens: string[];
  content: string;
  hasFbclid: boolean;
  hasGclid: boolean;
}

const SAFE_CONTENT = /^[\w -]{1,40}$/;
const PAID = ['paid_social', 'paid', 'cpc', 'ppc', 'paid_search'];

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const clean = (v: unknown): string => {
  if (typeof v !== 'string') return '';
  const s = v.trim().toLowerCase();
  return s === '(empty)' || s === '(none)' || s === 'null' || s === 'undefined' ? '' : s.slice(0, 80);
};

const hasValue = (v: unknown): boolean => (typeof v === 'string' ? v.trim() !== '' : typeof v === 'number' || v === true);

/** Normalise a touch (string, {channel,source,medium,utm_content} or raw client snapshot) to tokens. */
const toTouch = (raw: unknown): Touch | null => {
  if (typeof raw === 'string') {
    const t = clean(raw);
    return t ? { tokens: [t], content: '', hasFbclid: false, hasGclid: false } : null;
  }
  if (!isRecord(raw)) return null;
  const utm = isRecord(raw.utm) ? raw.utm : {};
  const clickIds = isRecord(raw.clickIds) ? raw.clickIds : {};
  const tokens = [
    raw.channel, raw.source, raw.medium, utm.source, utm.medium,
    raw.utm_source, raw.utm_medium,
  ].map(clean).filter(Boolean);
  const host = clean(raw.referrerHost);
  if (host.includes('facebook')) tokens.push('facebook');
  else if (host.includes('instagram')) tokens.push('instagram');
  else if (host.includes('google')) tokens.push('google');
  const content = typeof raw.utm_content === 'string' ? raw.utm_content
    : typeof raw.content === 'string' ? raw.content
    : typeof utm.content === 'string' ? utm.content : '';
  const hasFbclid = hasValue(clickIds.fbclid) || hasValue(raw.fbclid);
  const hasGclid = hasValue(clickIds.gclid) || hasValue(raw.gclid);
  if (!tokens.length && !hasFbclid && !hasGclid) return null;
  return { tokens, content: content.trim(), hasFbclid, hasGclid };
};

const classify = (t: Touch): string | null => {
  const has = (...names: string[]) => t.tokens.some(x => names.includes(x));
  const isPaid = t.tokens.some(x => PAID.includes(x));
  if (t.hasGclid || (has('google') && isPaid)) return 'Google ad';
  if (has('fb', 'facebook', 'meta') || (t.hasFbclid && !has('ig', 'instagram'))) {
    if (!isPaid && !t.hasFbclid) return 'Facebook';
    const c = t.content.toLowerCase();
    if (c === 'reel_ad') return 'Facebook ad · reel';
    if (c === 'static_ad') return 'Facebook ad · static';
    if (SAFE_CONTENT.test(t.content)) return `Facebook ad · ${t.content}`;
    return 'Facebook ad';
  }
  if (has('ig', 'instagram')) return isPaid || t.hasFbclid ? 'Instagram ad' : 'Instagram';
  if (has('google')) return 'Google search';
  if (has('mailgun', 'email')) return 'Email';
  if (has('direct')) return 'Direct visit';
  return null;
};

export function trackedSourceLabel(reg: { attribution?: unknown; hearAboutUs?: unknown; env?: unknown }): string {
  try {
    const attr = isRecord(reg?.attribution) ? reg.attribution : null;
    let label: string | null = null;
    if (attr) {
      for (const raw of [attr.lastTouch, attr.firstTouch, attr.client]) {
        const touch = toTouch(raw);
        label = touch ? classify(touch) : null;
        if (label) break;
      }
    }
    if (!label) {
      const hasHear = typeof reg?.hearAboutUs === 'string' && reg.hearAboutUs.trim() !== '';
      label = !attr && !hasHear ? 'App' : 'Not tracked';
    }
    return reg?.env === 'staging' ? `${label} (staging)` : label;
  } catch {
    return 'Not tracked';
  }
}

/** Neutralise spreadsheet formulas: = @ tab CR, or +/- followed by a non-digit, get a leading '. */
export function csvSafeCell(value: unknown): string {
  const s = String(value ?? '');
  if (/^[=@\t\r]/.test(s) || /^[+-]\D/.test(s) || /^[+-]$/.test(s)) return `'${s}`;
  return s;
}
