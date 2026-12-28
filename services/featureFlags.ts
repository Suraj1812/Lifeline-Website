/**
 * Feature flags for the Lifeline admin.
 *
 * The new Ontraport-style CRM ("Contacts") is built in parallel to the legacy
 * CRM and gated behind `new_crm`. Resolution order:
 *   1. localStorage('ff_new_crm') — per-browser override ('true' | 'false')
 *   2. import.meta.env.VITE_NEW_CRM — build-time default (staging build = 'true')
 *
 * Phase 9 will add a per-user Firestore override on top of this.
 */

import { resolveConsentCardEnabled } from "@/services/consentSheet";

const NEW_CRM_KEY = "ff_new_crm";

export function isNewCrmEnabled(): boolean {
  try {
    const override = localStorage.getItem(NEW_CRM_KEY);
    if (override === "true") return true;
    if (override === "false") return false;
  } catch {
    // localStorage unavailable (SSR/bots) — fall through to env default
  }
  return import.meta.env.VITE_NEW_CRM === "true";
}

/** Convenience setter for manual QA from the console: `setNewCrmEnabled(true)`. */
export function setNewCrmEnabled(enabled: boolean | null): void {
  try {
    if (enabled === null) localStorage.removeItem(NEW_CRM_KEY);
    else localStorage.setItem(NEW_CRM_KEY, String(enabled));
  } catch {
    // ignore
  }
}

/** Hook form for use inside components. Reads on each render (no live storage sync). */
export function useNewCrmEnabled(): boolean {
  return isNewCrmEnabled();
}

// ─────────────────────────────────────────────────────────────────────────────
// New workshop detail page (/workshops/:id redesign + section CMS)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The redesigned workshop detail page is built alongside the existing one and
 * gated behind `new_workshop_page`. Resolution order matches `new_crm`:
 *   1. localStorage('ff_new_workshop_page') — per-browser override
 *   2. import.meta.env.VITE_NEW_WORKSHOP_PAGE — build-time default
 *
 * Ship sequence: staging build = 'true', production = unset (off), verify on
 * production traffic via the localStorage override, then flip the prod env var.
 * Once the new page has soaked, delete the flag and the old render path.
 *
 * This is the rollback lever. Flipping it off restores the previous page on the
 * next build while leaving the new analytics in place, so a conversion drop can
 * still be diagnosed after reverting.
 */
const NEW_WORKSHOP_PAGE_KEY = "ff_new_workshop_page";

export function isNewWorkshopPageEnabled(): boolean {
  try {
    const override = localStorage.getItem(NEW_WORKSHOP_PAGE_KEY);
    if (override === "true") return true;
    if (override === "false") return false;
  } catch {
    // localStorage unavailable (private browsing, bots) — fall through
  }
  return import.meta.env.VITE_NEW_WORKSHOP_PAGE === "true";
}

/** Convenience setter for manual QA from the console: `setNewWorkshopPageEnabled(true)`. */
export function setNewWorkshopPageEnabled(enabled: boolean | null): void {
  try {
    if (enabled === null) localStorage.removeItem(NEW_WORKSHOP_PAGE_KEY);
    else localStorage.setItem(NEW_WORKSHOP_PAGE_KEY, String(enabled));
  } catch {
    // ignore
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Workshop host block layout (per-browser override only)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * The host block on /workshops/:id picks its layout from the workshop date
 * (`usesSplitHostLayout` in utils/workshopStatus.ts). This override forces one layout
 * in this browser, so QA and the page tests can see either layout on any workshop:
 *   localStorage('ff_workshop_host_split') = 'true' | 'false'
 * Returns null when unset, and the date rule decides. There is no build-time default.
 */
const WORKSHOP_HOST_SPLIT_KEY = "ff_workshop_host_split";

export function getWorkshopHostSplitOverride(): boolean | null {
  try {
    const override = localStorage.getItem(WORKSHOP_HOST_SPLIT_KEY);
    if (override === "true") return true;
    if (override === "false") return false;
  } catch {
    // localStorage unavailable (private browsing, bots) — fall through
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main-site cookie sheet (components/common/SiteConsent.tsx)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Resolution order matches the flags above: localStorage('ff_consent_card') 'true' | 'false', then the
 * build setting VITE_CONSENT_CARD ('all' = on, anything else = off). This is the rollback lever: a
 * build with VITE_CONSENT_CARD=off removes the sheet everywhere, and stored choices stay valid.
 */
const CONSENT_CARD_KEY = "ff_consent_card";

export function isConsentCardEnabled(): boolean {
  let override: string | null = null;
  try {
    override = localStorage.getItem(CONSENT_CARD_KEY);
  } catch {
    // localStorage unavailable — fall through to the build setting
  }
  return resolveConsentCardEnabled(override, import.meta.env.VITE_CONSENT_CARD);
}
