/**
 * Consent forms (queue release W9). Shared between the CRM and the mobile app.
 *
 * Collection names follow the CRM mode: unprefixed in production, staging_ on the staging site.
 * The app always uses the unprefixed names.
 *
 * Contract (the app's ConsentRepository):
 *  - lifeline_consent_forms/{formId}: title, body (plain text), language en|es, version (int),
 *    audience ("all" or a list of kyh|dyh|tyh|syh|residential), active, groupId (optional),
 *    updatedAt, updatedBy.
 *  - lifeline_consent_signatures/{autoId}: formId, version, uid, typedName (plain text), agreed,
 *    signedAt (server time), appVersion, platform. Written by the app only.
 */
import {
  collection,
  deleteField,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { COLLECTIONS } from "./collectionNames";

// Mode-aware like the other CRM collections: staging_ prefix on the staging site (which shares the prod project).
export const CONSENT_FORMS_COLLECTION = COLLECTIONS.consentForms;
export const CONSENT_SIGNATURES_COLLECTION = COLLECTIONS.consentSignatures;

export const CONSENT_AUDIENCES = ["kyh", "dyh", "tyh", "syh", "residential"] as const;
export type ConsentAudienceTag = (typeof CONSENT_AUDIENCES)[number];

export interface ConsentForm {
  id: string;
  title: string;
  body: string;
  language: "en" | "es";
  version: number;
  /** Empty array means "all". */
  audience: string[];
  active: boolean;
  groupId: string | null;
  updatedAtMs: number | null;
  updatedBy: string | null;
}

export interface ConsentSignature {
  id: string;
  formId: string;
  version: number;
  typedName: string;
  signedAtMs: number | null;
}

export interface ConsentFormInput {
  title: string;
  body: string;
  language: "en" | "es";
  audience: string[];
  active: boolean;
  groupId: string | null;
}

const tsMs = (v: unknown): number | null => {
  const t = v as { toMillis?: () => number } | null | undefined;
  return t && typeof t.toMillis === "function" ? t.toMillis() : null;
};

function toForm(id: string, d: Record<string, unknown>): ConsentForm {
  const aud = d.audience;
  return {
    id,
    title: typeof d.title === "string" ? d.title : "",
    body: typeof d.body === "string" ? d.body : "",
    language: d.language === "es" ? "es" : "en",
    version: typeof d.version === "number" ? d.version : 1,
    audience: Array.isArray(aud) ? aud.filter((x): x is string => typeof x === "string").map((x) => x.toLowerCase()) : [],
    active: d.active === true,
    groupId: typeof d.groupId === "string" && d.groupId ? d.groupId : null,
    updatedAtMs: tsMs(d.updatedAt),
    updatedBy: typeof d.updatedBy === "string" ? d.updatedBy : null,
  };
}

export const consentFormsApi = {
  /** Every form, active or not (admin only). */
  async listForms(): Promise<ConsentForm[]> {
    const snap = await getDocs(collection(db, CONSENT_FORMS_COLLECTION));
    return snap.docs.map((d) => toForm(d.id, d.data())).sort((a, b) => a.title.localeCompare(b.title));
  },

  /** Create (version 1) or update. A changed body raises the version by 1. Returns the form id. */
  async saveForm(existing: ConsentForm | null, input: ConsentFormInput, uid: string): Promise<string> {
    const data: Record<string, unknown> = {
      title: input.title.trim(),
      body: input.body,
      language: input.language,
      audience: input.audience.length === 0 ? "all" : input.audience,
      active: input.active,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    };
    if (input.groupId) data.groupId = input.groupId;
    if (!existing) {
      const ref = doc(collection(db, CONSENT_FORMS_COLLECTION));
      await setDoc(ref, { ...data, version: 1 });
      return ref.id;
    }
    const bodyChanged = existing.body !== input.body;
    if (!input.groupId) data.groupId = deleteField();
    await updateDoc(doc(db, CONSENT_FORMS_COLLECTION, existing.id), {
      ...data,
      version: bodyChanged ? existing.version + 1 : existing.version,
    });
    return existing.id;
  },

  /** Pair a form that has no group yet with a new group key (no version change). */
  async setGroup(formId: string, groupId: string, uid: string): Promise<void> {
    await updateDoc(doc(db, CONSENT_FORMS_COLLECTION, formId), { groupId, updatedAt: serverTimestamp(), updatedBy: uid });
  },

  /** All signatures one app user has made. */
  async signaturesFor(uid: string): Promise<ConsentSignature[]> {
    const snap = await getDocs(query(collection(db, CONSENT_SIGNATURES_COLLECTION), where("uid", "==", uid)));
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        formId: typeof x.formId === "string" ? x.formId : "",
        version: typeof x.version === "number" ? x.version : 0,
        typedName: typeof x.typedName === "string" ? x.typedName : "",
        signedAtMs: tsMs(x.signedAt),
      };
    });
  },
};

