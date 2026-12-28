/**
 * The editor's rules for workshop HTML signatures (contract "Workshop HTML signature v1",
 * section 5). Pure: no React, no Firebase, no network, and only type imports.
 *
 * Why these rules exist. `workshops` is writable by any signed-in client, so the mobile app
 * renders a `custom` section only when the server signed its HTML. A signature must mean
 * "a recognised staff member approved THIS html", never "a staff member pressed Save". So:
 *
 *  - A save signs a section on its own only when its html comes from a signer's own hands:
 *    (a) the section was created in this editor session, or (b) it was loaded with a
 *    signature that VERIFIED and was then edited here.
 *  - Html that came from the database without a valid signature needs a person to approve
 *    it with the "Sign for the app" button — also after it is edited here. One typed
 *    character must not turn planted html into staff html.
 *  - What the editor knows about a section is kept per ROW, in memory, never per stored
 *    `id`: anyone can write the database, also two sections with one id. A section id that
 *    appears more than once is never signed, by a save or by the button.
 *  - "Signed" means the stored signature VERIFIES for the html on screen, with the server's
 *    public key. A stored object alone proves nothing.
 *
 * It uses only web-standard globals (WebCrypto, TextEncoder, atob, btoa) that Node also has,
 * so it is unit-tested from the functions jest setup (functions/tests/web) against the same
 * test vectors as the server and the app. The website has no unit runner of its own.
 */
import type { WorkshopCustomSection, WorkshopSection } from '@/types/workshopSection';

/**
 * - `signed`    the stored signature verifies for this html, this workshop and this section
 * - `unsigned`  no signature is stored
 * - `mismatch`  a signature is stored but does not verify: the html (or the id) is not what
 *               was signed, or the key is not one the server has
 * - `unchecked` a signature is stored but the public keys could not be loaded
 * - `duplicate` another section carries the same id, so no signature can stand for this one
 */
export type HtmlSignatureState = 'signed' | 'unsigned' | 'mismatch' | 'unchecked' | 'duplicate';

/** `keyId -> base64 of the uncompressed P-256 point (65 bytes)`, as the server gives it. */
export type SigningPublicKeys = Readonly<Record<string, string>>;

/** `unchecked` reads as not signed: the editor never says "Signed" without a check that passed. */
export const HTML_SIGNATURE_LABELS: Readonly<Record<HtmlSignatureState, string>> = {
  signed: 'Signed for the app',
  unsigned: 'Not signed for the app',
  mismatch: 'Signature does not match this HTML (changed outside the editor)',
  unchecked: 'Not signed for the app',
  duplicate: 'Not signed for the app (two sections share one id — delete one)',
};

export const SIGN_FOR_APP_CONFIRMATION = 'You are approving this HTML for the app. Check it first.';

const SIGNING_MESSAGE_LABEL = 'lifeline-workshop-html-v1';
const MAX_ID_LENGTH = 128;

export const isCustomSection = (section: WorkshopSection): section is WorkshopCustomSection =>
  section.type === 'custom';

/** A signature object of the stored shape is present. Says nothing about whether it is valid. */
export function hasStoredSignature(section: WorkshopCustomSection): boolean {
  const signature = section.signature;
  return (
    !!signature &&
    signature.v === 1 &&
    typeof signature.keyId === 'string' &&
    !!signature.keyId &&
    typeof signature.sig === 'string' &&
    !!signature.sig
  );
}

// ─── Rows: what the editor knows about a section, kept in memory ─────────────

/**
 * One row of the editor's section list. It sits on the section object under a symbol:
 *  - it is copied when the editor copies a section (`{ ...section, ...updates }`), so it
 *    follows the row through every edit, reorder and hide;
 *  - it is never written: JSON and the Firestore write path take string keys only;
 *  - it cannot come from the database, and this symbol is not exported.
 * So a planted section can never carry, or inherit, what the editor knows about another.
 */
const ROW = Symbol('workshopSectionRow');

interface SectionRow {
  readonly key: string;
  /** The section was made on this page (Add section, a template), not read from the database. */
  readonly createdInSession: boolean;
}

let rowCount = 0;
const newRow = (createdInSession: boolean): SectionRow =>
  Object.freeze({ key: `row-${(rowCount += 1)}`, createdInSession });
const rowOf = (section: WorkshopSection): SectionRow | undefined =>
  (section as unknown as { [ROW]?: SectionRow })[ROW];
const withRow = <T extends WorkshopSection>(section: T, row: SectionRow): T => ({ ...section, [ROW]: row });

/** The in-memory key of the section's row. Undefined for an object the editor has not seen. */
export function rowKeyOf(section: WorkshopSection): string | undefined {
  return rowOf(section)?.key;
}

/** True only for a section that went through `newSessionSection`. */
export function isCreatedInSession(section: WorkshopSection): boolean {
  return rowOf(section)?.createdInSession === true;
}

/**
 * For sections read from the database. Every one gets a NEW row that is not marked as
 * created — also a section that already had a row, so a reload starts from nothing.
 */
export function adoptLoadedSections(sections: WorkshopSection[] | undefined): WorkshopSection[] | undefined {
  return sections?.map((section) => withRow(section, newRow(false)));
}

/** For a section the editor has just made. This is the only way to be "created in this session". */
export function newSessionSection<T extends WorkshopSection>(section: T): T {
  return withRow(section, newRow(true));
}

/**
 * A section without a row gets one, NOT marked as created: an unknown origin is never
 * trusted. Returns the same array when no row was missing.
 */
export function ensureRows(sections: WorkshopSection[]): WorkshopSection[] {
  let changed = false;
  const result = sections.map((section) => {
    if (rowOf(section)) return section;
    changed = true;
    return withRow(section, newRow(false));
  });
  return changed ? result : sections;
}

/**
 * The ids that more than one section of the array carries, whatever their type. A
 * signature is for one section id, so html under a repeated id is never signed: neither
 * the editor nor the app could say which of the two the signature stands for.
 */
export function repeatedSectionIds(sections: WorkshopSection[] | undefined): ReadonlySet<string> {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const section of sections ?? []) {
    if (seen.has(section.id)) repeated.add(section.id);
    else seen.add(section.id);
  }
  return repeated;
}

// ─── What a save may sign on its own ─────────────────────────────────────────

/**
 * Does the html of this row come from a signer's own hands? Yes when
 *  (a) the row was created in this session, or
 *  (b) the row is in `verifiedRows`: its stored html has verified, with the server's public
 *      key, at some time since the page loaded. Whatever the row holds now is that proven
 *      html plus edits made on this page.
 * A row loaded with a missing or non-matching signature is neither, edited or not. When the
 * public keys could not be loaded nothing verifies, so (b) holds for no row.
 */
export function isRowTrusted(section: WorkshopSection, verifiedRows: ReadonlySet<string>): boolean {
  const row = rowOf(section);
  return !!row && (row.createdInSession || verifiedRows.has(row.key));
}

/** Add the rows of sections whose stored signature has just verified (`checkSections().verified`). Same set when none is new. */
export function withVerifiedRows(
  verifiedRows: ReadonlySet<string>,
  verified: WorkshopSection[]
): ReadonlySet<string> {
  let result: Set<string> | null = null;
  for (const section of verified) {
    const key = rowKeyOf(section);
    if (!key || verifiedRows.has(key)) continue;
    result = result ?? new Set(verifiedRows);
    result.add(key);
  }
  return result ?? verifiedRows;
}

/**
 * The sections a save may send to the server without asking: custom sections of the saved
 * array that hold no signature (new, or dropped by an edit), on a trusted row, under an id
 * that no other section carries. Never html that only came from the database.
 */
export function sectionsToAutoSign(
  saved: WorkshopSection[] | undefined,
  verifiedRows: ReadonlySet<string>
): WorkshopCustomSection[] {
  const repeated = repeatedSectionIds(saved);
  return (saved ?? []).filter(
    (section): section is WorkshopCustomSection =>
      isCustomSection(section) &&
      typeof section.html === 'string' &&
      (section.signature === undefined || section.signature === null) &&
      !repeated.has(section.id) &&
      isRowTrusted(section, verifiedRows)
  );
}

/**
 * For the "Sign for the app" button. Of the stored sections that are not signed, those a
 * person can approve now:
 *  - the editor still shows that same row with the same html — a person can only approve
 *    what is on their screen, and a section with unsaved html changes must be saved first;
 *  - no other section carries its id, neither in the stored copy nor on screen.
 */
export function sectionsToApprove(
  notSigned: WorkshopCustomSection[],
  stored: WorkshopSection[] | undefined,
  shown: WorkshopSection[] | undefined
): WorkshopCustomSection[] {
  const repeatedStored = repeatedSectionIds(stored);
  const repeatedShown = repeatedSectionIds(shown);
  const shownByRow = new Map<string, WorkshopSection>();
  for (const section of shown ?? []) {
    const key = rowKeyOf(section);
    if (key) shownByRow.set(key, section);
  }
  return notSigned.filter((section) => {
    if (repeatedStored.has(section.id) || repeatedShown.has(section.id)) return false;
    const key = rowKeyOf(section);
    const onScreen = key ? shownByRow.get(key) : undefined;
    return (
      !!onScreen &&
      isCustomSection(onScreen) &&
      onScreen.id === section.id &&
      onScreen.html === section.html
    );
  });
}

/**
 * Copy signatures from `signed` onto the custom sections of `sections` that are the SAME
 * row and still hold the SAME id and html. A section edited in the meantime gets none,
 * because a signature for other HTML is worth nothing.
 */
export function mergeHtmlSignatures(
  sections: WorkshopSection[] | undefined,
  signed: WorkshopSection[]
): WorkshopSection[] | undefined {
  if (!sections) return sections;
  return sections.map((section) => {
    const key = rowKeyOf(section);
    if (!isCustomSection(section) || !key) return section;
    const match = signed.find(
      (candidate): candidate is WorkshopCustomSection =>
        isCustomSection(candidate) &&
        rowKeyOf(candidate) === key &&
        candidate.id === section.id &&
        candidate.html === section.html &&
        hasStoredSignature(candidate)
    );
    return match ? { ...section, signature: match.signature } : section;
  });
}

// ─── Checking a stored signature ─────────────────────────────────────────────

const isValidId = (value: unknown): value is string =>
  typeof value === 'string' && value.length >= 1 && value.length <= MAX_ID_LENGTH && !value.includes('\n');

/**
 * Standard base64 of exactly `byteLength` bytes, in its ONE standard spelling: standard
 * alphabet, padding, no white space, and the unused bits of the last character at zero.
 * Null for anything else. The mobile app reads a signature the same way, so the editor
 * never calls "signed" what the app will refuse.
 */
function decodeBase64(text: unknown, byteLength: number): Uint8Array<ArrayBuffer> | null {
  if (typeof text !== 'string' || text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null;
  let binary: string;
  try {
    binary = atob(text);
    if (btoa(binary) !== text) return null;
  } catch {
    return null;
  }
  if (binary.length !== byteLength) return null;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * UTF-8 bytes of `lifeline-workshop-html-v1\n<workshopId>\n<sectionId>\n<sha256 hex of html>`.
 * The same bytes the server signs: the html is hashed as it is, with no trim, no newline
 * change and no Unicode normalisation.
 */
export async function buildSigningMessage(
  workshopId: string,
  sectionId: string,
  html: string
): Promise<Uint8Array<ArrayBuffer>> {
  const encoder = new TextEncoder();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(html)));
  let hex = '';
  for (const byte of digest) hex += byte.toString(16).padStart(2, '0');
  return encoder.encode(`${SIGNING_MESSAGE_LABEL}\n${workshopId}\n${sectionId}\n${hex}`);
}

/**
 * True only when `signature` is a version 1 signature, made with a key in `keys`, of the
 * message for this workshop id, section id and html. ECDSA P-256 with SHA-256; WebCrypto
 * takes the raw 64-byte r || s form the contract uses. Never throws: anything malformed is
 * simply not a valid signature.
 */
export async function verifyHtmlSignature(
  keys: SigningPublicKeys,
  workshopId: string,
  sectionId: string,
  html: string,
  signature: unknown
): Promise<boolean> {
  try {
    if (!keys || !isValidId(workshopId) || !isValidId(sectionId) || typeof html !== 'string') return false;
    if (!signature || typeof signature !== 'object') return false;
    const { v, keyId, sig } = signature as { v?: unknown; keyId?: unknown; sig?: unknown };
    if (v !== 1 || typeof keyId !== 'string' || !keyId) return false;
    if (!Object.prototype.hasOwnProperty.call(keys, keyId)) return false;
    const point = decodeBase64(keys[keyId], 65);
    const signatureBytes = decodeBase64(sig, 64);
    if (!point || !signatureBytes) return false;
    const key = await crypto.subtle.importKey('raw', point, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const message = await buildSigningMessage(workshopId, sectionId, html);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signatureBytes, message);
  } catch {
    return false;
  }
}

/**
 * What the editor may say about one custom section. Pass `keys` as null when the public
 * keys could not be loaded: a stored signature is then `unchecked`, never `signed`. Pass
 * `idRepeated` when another section carries the same id: then nothing else counts.
 */
export async function htmlSignatureState(
  keys: SigningPublicKeys | null,
  workshopId: string | undefined,
  section: WorkshopCustomSection,
  idRepeated = false
): Promise<HtmlSignatureState> {
  if (idRepeated) return 'duplicate';
  if (section.signature === undefined || section.signature === null) return 'unsigned';
  // WebCrypto exists only on https and localhost.
  if (!keys || typeof globalThis.crypto?.subtle?.verify !== 'function') return 'unchecked';
  if (!workshopId) return 'mismatch';
  const valid = await verifyHtmlSignature(keys, workshopId, section.id, section.html, section.signature);
  return valid ? 'signed' : 'mismatch';
}

/**
 * Check the custom sections of an array.
 *  - `signed`    count as signed for the app: the signature verifies, under an id of its own
 *  - `notSigned` all the others; these are what the notice and the button are about
 *  - `verified`  the signature verifies, also when the id is repeated. Their html is proven
 *                to be approved html, which is what makes a row trusted (`withVerifiedRows`).
 */
export async function checkSections(
  keys: SigningPublicKeys | null,
  workshopId: string | undefined,
  sections: WorkshopSection[] | undefined
): Promise<{ signed: WorkshopCustomSection[]; notSigned: WorkshopCustomSection[]; verified: WorkshopCustomSection[] }> {
  const repeated = repeatedSectionIds(sections);
  const signed: WorkshopCustomSection[] = [];
  const notSigned: WorkshopCustomSection[] = [];
  const verified: WorkshopCustomSection[] = [];
  for (const section of sections ?? []) {
    if (!isCustomSection(section) || typeof section.html !== 'string') continue;
    const valid = (await htmlSignatureState(keys, workshopId, section)) === 'signed';
    if (valid) verified.push(section);
    (valid && !repeated.has(section.id) ? signed : notSigned).push(section);
  }
  return { signed, notSigned, verified };
}
