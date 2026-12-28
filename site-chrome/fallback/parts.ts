// Shared by the Node generator (generate.ts) and the server-side render (render.tsx), so the generator never
// imports the React component graph.
import type { SiteNavItem } from './navMarkup';

// Filled in per request by blog/server/siteChrome.ts, so the fallback's copyright year never goes stale.
export const YEAR_TOKEN = '%%LIFELINE_YEAR%%';

export interface ChromeFallbackParts {
  // The real Navbar and Footer, rendered to static markup.
  nav: string;
  footer: string;
  // The menus that Navbar listed (useNavbarItems): desktop pill and mobile menu.
  items: { desktop: SiteNavItem[]; mobile: SiteNavItem[] };
  icons: { moon: string; sun: string; close: string; cart: string; phone: string; user: string };
  labels: { shopProducts: string; signIn: string };
}
