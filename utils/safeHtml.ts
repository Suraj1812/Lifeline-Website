// Programme HTML is stored in Firestore, and anyone can write it there (the rules are open
// by decision). Drawn as it is stored, a handler in it (<img onerror>, <iframe srcdoc>, a
// javascript: link) runs on this site, where staff are signed in to the admin pages. So no
// stored HTML is drawn before it has passed an allow-list: anything not listed is dropped.
//
// The cleaner (sanitize-html) is heavy, so it is loaded on demand and stays out of the first
// chunk. Until it is there the stored HTML is drawn as plain text. It is never drawn raw,
// also not when the load fails.
import { useCallback, useEffect, useState } from 'react';
import type sanitizeHtml from 'sanitize-html';

type Sanitizer = typeof sanitizeHtml;

/** `richText`: description and story text. `custom`: the custom HTML section and its admin preview. */
export type StoredHtmlProfile = 'richText' | 'custom';

const RICH_TEXT_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'small', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'span', 'div', 'a'];
// `class` is kept everywhere: the site styles classes at run time. `style` and `id` are not.
const RICH_TEXT_ATTRIBUTES = { '*': ['class'], a: ['href', 'target', 'rel'] };

const shared: sanitizeHtml.IOptions = {
  // A link with no scheme (a path on this site, `#anchor`) is kept; `//host` is not.
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['https'], iframe: ['https'] },
  allowProtocolRelative: false,
  allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com'],
  allowIframeRelativeUrls: false,
  // No `style` attribute is allowed, so there is nothing to parse (and the parser is Node-only).
  parseStyleAttributes: false,
  transformTags: {
    a: (tagName, { target, ...attribs }) => ({
      tagName,
      attribs: { ...attribs, ...(target?.toLowerCase() === '_blank' ? { target: '_blank' } : {}), rel: 'noopener noreferrer' },
    }),
  },
  // A frame whose address was refused has nothing left to show: drop the tag too. The same
  // for an image, which also needs a full https address (a path is not enough).
  exclusiveFilter: (frame) =>
    (frame.tag === 'iframe' && !frame.attribs.src) || (frame.tag === 'img' && !/^https:\/\//i.test(frame.attribs.src ?? '')),
};

const PROFILES: Record<StoredHtmlProfile, sanitizeHtml.IOptions> = {
  richText: { ...shared, allowedTags: RICH_TEXT_TAGS, allowedAttributes: RICH_TEXT_ATTRIBUTES },
  custom: {
    ...shared,
    allowedTags: [...RICH_TEXT_TAGS, 'img', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'colgroup', 'col', 'figure', 'figcaption', 'iframe'],
    allowedAttributes: {
      ...RICH_TEXT_ATTRIBUTES,
      img: ['src', 'alt', 'width', 'height', 'loading'],
      iframe: ['src', 'width', 'height', 'allow', 'allowfullscreen', 'title', 'loading'],
      th: ['colspan', 'rowspan', 'scope'],
      td: ['colspan', 'rowspan'],
    },
  },
};

/** Stored HTML with everything outside the profile's allow-list dropped. */
export function cleanStoredHtml(sanitize: Sanitizer, html: unknown, profile: StoredHtmlProfile): string {
  return typeof html === 'string' ? sanitize(html, PROFILES[profile]) : '';
}

/**
 * The text of stored HTML, escaped so that it is drawn as text. A DOMParser document runs
 * nothing and loads nothing. The text is escaped again because it can itself spell a tag
 * (stored `&lt;img onerror=…&gt;` reads back as `<img onerror=…>`).
 */
export function storedHtmlAsText(html: unknown): string {
  if (typeof html !== 'string') return '';
  const text = new DOMParser().parseFromString(html, 'text/html').body.textContent || '';
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

let sanitizer: Sanitizer | null = null;
let loading: Promise<Sanitizer> | null = null;

function loadSanitizer(): Promise<Sanitizer> {
  loading ??= import('sanitize-html').then(
    (module) => {
      // Anything but the cleaner itself counts as a failed load: the page stays on plain text.
      if (typeof module.default !== 'function') throw new Error('sanitize-html did not load');
      return (sanitizer = module.default);
    },
    (error) => {
      // This page stays on plain text. A later mount may try again; Chrome keeps the
      // failed load until the page is reloaded.
      loading = null;
      throw error;
    },
  );
  return loading;
}

/**
 * Gives a function that turns stored HTML into a string that is safe for
 * `dangerouslySetInnerHTML`: plain text first, the cleaned HTML once the cleaner has loaded.
 */
export function useSafeHtml(): (html: unknown, profile: StoredHtmlProfile) => string {
  const [sanitize, setSanitize] = useState<Sanitizer | null>(() => sanitizer);

  useEffect(() => {
    if (sanitize) return;
    let mounted = true;
    loadSanitizer().then(
      (loaded) => { if (mounted) setSanitize(() => loaded); },
      () => {},
    );
    return () => { mounted = false; };
  }, [sanitize]);

  return useCallback(
    (html, profile) => (sanitize ? cleanStoredHtml(sanitize, html, profile) : storedHtmlAsText(html)),
    [sanitize],
  );
}
