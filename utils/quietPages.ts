// Pages where paid-ad visitors decide to buy: no pop-ups there (the workshop card, the app banner, the floating
// offer chip). The chat button stays. Owner decision, 20 Dec 2026, for the DYH ad campaign.

const QUIET_PATHS: readonly string[] = ['/programs/dyh', '/programs/dyh/enroll', '/programs/dyh/enroll/success'];

/** True on a quiet page. Ignores case, a trailing slash and anything after the path. */
export function isQuietPage(pathname: string): boolean {
  const path = (pathname || '').split(/[?#]/)[0].toLowerCase().replace(/\/+$/, '') || '/';
  return QUIET_PATHS.includes(path);
}
