// Where the sign-in page sends someone afterwards: back to the page that asked (a `redirect`
// query or `state.from`), when that is a page on this site, else the account page.
import { safeNavigationUrl } from './safeNavigationUrl';

const DEFAULT_RETURN = '/account';
/** Pages that are the sign-in page itself, so returning there would loop. */
const SIGN_IN_PAGES = ['/login', '/signup', '/admin/login'];

export function loginReturnPath(search: string, state: unknown): string {
  let fromQuery: string | null = null;
  try {
    fromQuery = new URLSearchParams(search).get('redirect');
  } catch {
    fromQuery = null;
  }
  const fromState = (state as { from?: unknown } | null | undefined)?.from;
  for (const candidate of [fromQuery, fromState]) {
    const safe = safeNavigationUrl(candidate);
    // Same-site paths only: safeNavigationUrl also passes https:// addresses on other sites.
    if (!safe || !safe.startsWith('/')) continue;
    const pathOnly = safe.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
    if (SIGN_IN_PAGES.includes(pathOnly)) continue;
    return safe;
  }
  return DEFAULT_RETURN;
}
