/**
 * Signing of pasted workshop HTML for the mobile app — the editor's calls to the server and
 * to Firestore (contract "Workshop HTML signature v1", section 5). The rules themselves
 * (what a save may sign, what "signed" means) are in ./workshopHtmlSignatureRules, which is
 * pure and unit-tested.
 *
 * `workshops` is writable by any signed-in client, so the app renders a `custom` section
 * only when its HTML carries a signature made by the server. A failure here never undoes a
 * save: the app shows a website link for that section until it is signed.
 *
 * Imported only by the admin editor, so none of this reaches the public bundle.
 */
import { workshopsApi } from './api';
import { firestoreWorkshopsApi } from './firestoreWorkshops';
import type {
  WorkshopCustomSection,
  WorkshopHtmlSignature,
  WorkshopSection,
} from '@/types/workshopSection';
import {
  checkSections,
  htmlSignatureState,
  isCustomSection,
  verifyHtmlSignature,
} from './workshopHtmlSignatureRules';
import type { HtmlSignatureState, SigningPublicKeys } from './workshopHtmlSignatureRules';

/** The server takes at most 10 sections in one request. */
const SIGN_REQUEST_MAX_SECTIONS = 10;
/** Keeps one request well under the API's 1 MB JSON body limit (functions/src/index.ts). */
const SIGN_REQUEST_MAX_BYTES = 700 * 1024;

let publicKeysRequest: Promise<SigningPublicKeys> | null = null;

/**
 * The server's public keys, asked for once per page load. Null when they cannot be loaded
 * (no network, or signing is not set up); a failure is not kept, so the next call asks again.
 */
export async function loadSigningPublicKeys(): Promise<SigningPublicKeys | null> {
  if (!publicKeysRequest) {
    const request = workshopsApi.getSigningPublicKeys().then((answer) => {
      if (!answer || !answer.keys || typeof answer.keys !== 'object') {
        throw new Error('The server did not return its public keys.');
      }
      return answer.keys;
    });
    request.catch(() => {
      if (publicKeysRequest === request) publicKeysRequest = null;
    });
    publicKeysRequest = request;
  }
  try {
    return await publicKeysRequest;
  } catch {
    return null;
  }
}

const hasSignature = (section: WorkshopSection): boolean =>
  isCustomSection(section) && section.signature !== undefined && section.signature !== null;

/**
 * What the editor may say about one custom section. `idRepeated`: another section carries
 * the same id. The keys are loaded only when there is a signature to check.
 */
export async function htmlSignatureStateOf(
  workshopId: string | undefined,
  section: WorkshopCustomSection,
  idRepeated = false
): Promise<HtmlSignatureState> {
  const keys = !idRepeated && hasSignature(section) ? await loadSigningPublicKeys() : null;
  return htmlSignatureState(keys, workshopId, section, idRepeated);
}

/**
 * Check the custom sections of the stored copy: which count as signed for the app, which
 * do not, and which have a signature that verifies (see `checkSections`).
 */
export async function checkStoredHtml(
  workshopId: string | undefined,
  sections: WorkshopSection[] | undefined
): Promise<Awaited<ReturnType<typeof checkSections>>> {
  const keys = (sections ?? []).some(hasSignature) ? await loadSigningPublicKeys() : null;
  return checkSections(keys, workshopId, sections);
}

/** Split into requests of at most 10 sections and about 700 KB each. */
function toRequests(sections: WorkshopCustomSection[]): WorkshopCustomSection[][] {
  const encoder = new TextEncoder();
  const requests: WorkshopCustomSection[][] = [];
  let current: WorkshopCustomSection[] = [];
  let currentBytes = 0;
  for (const section of sections) {
    const bytes = encoder.encode(JSON.stringify({ id: section.id, html: section.html })).length;
    const full =
      current.length >= SIGN_REQUEST_MAX_SECTIONS ||
      (current.length > 0 && currentBytes + bytes > SIGN_REQUEST_MAX_BYTES);
    if (full) {
      requests.push(current);
      current = [];
      currentBytes = 0;
    }
    current.push(section);
    currentBytes += bytes;
  }
  if (current.length > 0) requests.push(current);
  return requests;
}

/**
 * Get signatures for `toSign` and store them.
 *
 * `sections` is the workshop's array as this page holds it stored; `toSign` are members of
 * it, chosen by the caller under the rules (`sectionsToAutoSign` for a save, or
 * `sectionsToApprove` after a person confirmed). The html sent is the html in `sections` —
 * never a fresh copy read from the database, which anyone can write — and the whole array is
 * written back with the signatures. Returns that array. Throws when two of the sections
 * share an id, the server refuses, a returned signature does not verify, or the write fails;
 * nothing is written then.
 */
export async function signWorkshopHtmlForApp(
  workshopId: string,
  sections: WorkshopSection[],
  toSign: WorkshopCustomSection[]
): Promise<WorkshopSection[]> {
  // One signature is for one section id. The rules never choose two sections with one id,
  // and the server refuses them inside one request; this covers two requests as well.
  if (new Set(toSign.map((section) => section.id)).size !== toSign.length) {
    throw new Error('Two HTML sections share one id. Delete one of them before signing.');
  }
  const signatures = new Map<WorkshopSection, WorkshopHtmlSignature>();
  for (const request of toRequests(toSign)) {
    const answer = await workshopsApi.signSections(
      workshopId,
      request.map((section) => ({ id: section.id, html: section.html }))
    );
    // The server answers in the order of the request.
    request.forEach((section, i) => {
      const entry = answer?.signatures?.[i];
      if (!entry || entry.id !== section.id || !entry.signature) {
        throw new Error('The server did not return a signature for every HTML section.');
      }
      signatures.set(section, entry.signature);
    });
  }

  // Do not store a signature that will not verify. Skipped only when the keys cannot be
  // loaded; the editor then shows the section as not checked.
  const keys = await loadSigningPublicKeys();
  if (keys) {
    for (const section of toSign) {
      const valid = await verifyHtmlSignature(keys, workshopId, section.id, section.html, signatures.get(section));
      if (!valid) throw new Error('The server returned a signature that does not match the HTML.');
    }
  }

  const signedSections = sections.map((section): WorkshopSection => {
    const signature = signatures.get(section);
    return isCustomSection(section) && signature ? { ...section, signature } : section;
  });
  // Only `sections` (and updatedAt) are written: update() skips every key that is absent.
  await firestoreWorkshopsApi.update(workshopId, { sections: signedSections });
  return signedSections;
}
