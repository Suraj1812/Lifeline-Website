/**
 * One of each search tag after the app renders.
 *
 * The page server (functions/src/seo/renderSEO.ts) and index.html put the description, canonical, Open Graph and
 * Twitter tags and JSON-LD in the head, so a page carries them before JavaScript runs. React Helmet then adds its
 * own copies (marked data-rh) and only ever removes its own, which left two canonicals and two descriptions.
 *
 * When Helmet adds a tag, this removes the earlier copy of the same kind (a tag without data-rh): the same meta
 * name or property, the canonical, or a JSON-LD block of the same @type. A kind Helmet does not render keeps the
 * server copy. Robots tags are never touched, so a noindex is never dropped. The title is one element already:
 * Helmet sets document.title.
 */
const HELMET = 'data-rh';
const JSON_LD = 'script[type="application/ld+json"]';

function metaKey(el: Element): string | null {
  const name = (el.getAttribute('name') || '').toLowerCase();
  if (name === 'description' || name === 'keywords' || name.startsWith('twitter:')) return `name:${name}`;
  const property = (el.getAttribute('property') || '').toLowerCase();
  if (property.startsWith('og:')) return `property:${property}`;
  return null;
}

function isCanonical(el: Element): boolean {
  return el.tagName === 'LINK' && (el.getAttribute('rel') || '').toLowerCase() === 'canonical';
}

function jsonLdTypes(el: Element): string[] {
  try {
    const data: unknown = JSON.parse(el.textContent || '');
    const items = Array.isArray(data) ? data : [data];
    return items.flatMap((item) => {
      const type = item && typeof item === 'object' ? (item as Record<string, unknown>)['@type'] : undefined;
      if (typeof type === 'string') return [type];
      return Array.isArray(type) ? type.filter((t): t is string => typeof t === 'string') : [];
    });
  } catch {
    return [];
  }
}

function removeServerCopies(head: HTMLHeadElement): void {
  const metaKeys = new Set<string>();
  const types = new Set<string>();
  let hasCanonical = false;
  for (const el of Array.from(head.querySelectorAll(`[${HELMET}]`))) {
    if (el.tagName === 'META') {
      const key = metaKey(el);
      if (key) metaKeys.add(key);
    } else if (isCanonical(el)) {
      hasCanonical = true;
    } else if (el.matches(JSON_LD)) {
      jsonLdTypes(el).forEach((type) => types.add(type));
    }
  }
  if (metaKeys.size === 0 && !hasCanonical && types.size === 0) return;
  for (const el of Array.from(head.querySelectorAll(`meta:not([${HELMET}])`))) {
    const key = metaKey(el);
    if (key && metaKeys.has(key)) el.remove();
  }
  if (hasCanonical) {
    Array.from(head.querySelectorAll(`link[rel="canonical"]:not([${HELMET}])`)).forEach((el) => el.remove());
  }
  if (types.size > 0) {
    for (const el of Array.from(head.querySelectorAll(`${JSON_LD}:not([${HELMET}])`))) {
      if (jsonLdTypes(el).some((type) => types.has(type))) el.remove();
    }
  }
}

/** Watches the head for Helmet's tags for the life of the page. Call once, before the app renders. */
export function installHeadTagDedupe(): void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined' || !document.head) return;
  const head = document.head;
  const run = () => {
    try {
      removeServerCopies(head);
    } catch {
      // A head tag is never worth breaking the page.
    }
  };
  new MutationObserver(run).observe(head, { childList: true });
  run();
}
