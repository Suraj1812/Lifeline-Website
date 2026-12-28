// An address that the code did not write itself (a stored form setting, a chatbot answer)
// must not go to `window.location` or `window.open` as it is: `javascript:…` there runs on
// this site. Only two shapes pass: an `https://` address, and a path on this site.

/** The address, trimmed, when the browser may be sent to it. Otherwise null. */
export function safeNavigationUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  // The browser drops tabs and line breaks from an address and reads `\` as `/`, so either
  // could hide a `javascript:` or a `//other-site` from the checks below.
  if (/[\x00-\x20\\]/.test(url)) return null;
  // A path on this site starts with one `/`. `//host` is another site.
  if (url.startsWith('/')) return url.startsWith('//') ? null : url;
  if (!/^https:\/\//i.test(url)) return null;
  try {
    return new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}
