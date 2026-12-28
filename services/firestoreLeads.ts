/**
 * Direct Firestore service for CRM Leads
 * This bypasses the API and talks directly to Firestore
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  limit,
  arrayUnion,
  arrayRemove,
  deleteField,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import type {
  Lead,
  LeadRegion,
  CreateLeadData,
  UpdateLeadData,
  LeadListParams,
  LeadStage,
  LeadTemperature,
  PipelineType,
} from "../types/lead";
import { getPipelineForSource, getTerminalStages, PIPELINE_STAGES } from "../types/lead";
import { calculateLeadScore, getTemperature } from "./leadScoring";
import { normalizePhoneForQuery } from "./phoneNormalization";
import { emailIndexKey, normalizeEmail } from "./emailIndex";
import { phoneIndexKey } from "./phoneIndex";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";
import { EncryptionHandler } from "./encryption";
import { buildLastInquiry, inquiryStatusFor } from "@/functions/src/shared/inquiryStatus";

/** Options for the public form writers. `markInquiry` is passed ONLY by the forms that count as an inquiry
 *  (contact, program interest, health pages, chatbot and account callbacks): they set Status "New Inquiry"
 *  per functions/src/shared/inquiryStatus.ts. Every other caller leaves Status alone. */
export interface InquiryWriteOptions {
  markInquiry?: boolean;
  /** Label key when the source is shared by two forms, e.g. "chatbot" for the chat callback. */
  inquiryLabelKey?: string;
  /** Program for the inquiry when the form does not set programInterest (e.g. the DYH guide page). */
  inquiryProgram?: string;
}

/** Status + lastInquiry fields an inquiry adds to a write, or {} when it must not touch them. */
function inquiryFields(
  leadData: CreateLeadData,
  currentStatus: unknown,
  isNew: boolean,
  opts?: InquiryWriteOptions
): Pick<CreateLeadData, "customFields" | "lastInquiry"> {
  if (!opts?.markInquiry) return {};
  const lastInquiry = {
    ...buildLastInquiry({
      source: leadData.source,
      labelKey: opts.inquiryLabelKey,
      program: opts.inquiryProgram ?? leadData.programInterest,
    }),
    at: new Date().toISOString(),
  };
  const status = inquiryStatusFor(currentStatus, isNew);
  if (!status) return { lastInquiry };
  return { lastInquiry, customFields: { ...(leadData.customFields ?? {}), status } };
}

/**
 * Try to decrypt a PII field; fall back to raw value if decryption is a no-op or fails.
 * Used by docToLead to transparently handle BOTH:
 *   - encrypted leads (new — written by /api/landing/lead)
 *   - legacy plaintext leads (all historical data + other code paths still writing plaintext)
 * EncryptionHandler.decryptPHIText already has a base64-shape guard that returns the input
 * unchanged if it doesn't look like ciphertext, and catches internal errors — this wrapper
 * adds one more safety net so a decrypt throw never breaks lead rendering.
 */
function safeDecrypt(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  try {
    // decryptPHIText returns the input for plaintext and the decrypted value (possibly "") for
    // ciphertext. An encrypted EMPTY string decrypts to "" — the old `|| value` fallback treated
    // that as a failure and leaked the raw ciphertext (e.g. lastName "pUOT9lXp1y4gnE7Fyl2csg==").
    return EncryptionHandler.decryptPHIText(value);
  } catch {
    return value;
  }
}

// Get the current region-aware leads collection name.
// `regionOverride` lets a write follow the row's own region in the "All Regions" view; without it
// 'all' falls back to global for single-collection operations (unchanged default).
const getLeadsCollection = (regionOverride?: LeadRegion) => {
  if (regionOverride) return getRegionCollections(regionOverride).leads;
  const region = getActiveRegion();
  return getRegionCollections(region === 'all' ? 'global' : region).leads;
};

// Check if Firestore is available
const getLeadsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - leads will not be available");
    return null;
  }
  return collection(db, getLeadsCollection());
};

// Get refs for all regions (used when region is 'all')
const getAllRegionLeadsRefs = () => {
  if (!db) return [];
  return [
    collection(db, getRegionCollections('global').leads),
    collection(db, getRegionCollections('india').leads),
  ];
};

// Convert Firestore doc to Lead
const docToLead = (docSnap: any): Lead => {
  const data = docSnap.data();
  const source = data.source || "manual";

  // Determine pipeline: use stored value, or derive from source
  const pipeline: PipelineType = data.pipeline || getPipelineForSource(source);

  // Normalize stage for ecommerce leads: 'enrolled' → 'purchased'
  let stage: LeadStage = data.stage || "new";
  if (pipeline === 'ecommerce' && stage === 'enrolled') {
    stage = 'purchased';
  }

  // PII decryption (P1-SEC-05): landing-page leads are encrypted; older/other leads
  // may be plaintext. safeDecrypt handles both transparently.
  const decryptedPhone = data.phone ? safeDecrypt(data.phone) : undefined;

  return {
    id: docSnap.id,
    firstName: safeDecrypt(data.firstName),
    lastName: safeDecrypt(data.lastName),
    email: safeDecrypt(data.email),
    phone: decryptedPhone,
    whatsappOptIn: data.whatsappOptIn || false,
    source,
    sourceDetail: data.sourceDetail,
    originalSource: data.originalSource,
    lastSource: data.lastSource,
    pageUrl: data.pageUrl,
    utmSource: data.utmSource,
    utmMedium: data.utmMedium,
    utmCampaign: data.utmCampaign,
    // These are editable in the contact detail UI (coreFieldCatalog). Omitting them here
    // meant an edit wrote to Firestore, was re-read through this mapper, came back absent,
    // and visibly snapped back to "—".
    utmTerm: data.utmTerm,
    utmContent: data.utmContent,
    campaignSource: data.campaignSource,
    landingPageSlug: data.landingPageSlug,
    kwVariant: data.kwVariant,
    // Mapped so FIRST_TOUCH_FIELDS can see it: an unmapped field always looks empty and gets overwritten
    attribution: data.attribution,
    workshopId: data.workshopId,
    programInterest: data.programInterest,
    healthCondition: data.healthCondition,
    contactType: data.contactType,
    concern: data.concern,
    message: data.message,
    goal: data.goal,
    lastInquiry: data.lastInquiry && typeof data.lastInquiry === "object"
      ? {
          source: data.lastInquiry.source,
          label: data.lastInquiry.label,
          program: data.lastInquiry.program,
          at: data.lastInquiry.at?.toDate?.()?.toISOString() || data.lastInquiry.at,
        }
      : undefined,
    pipeline,
    stage,
    stageChangedAt: data.stageChangedAt?.toDate?.()?.toISOString() || data.stageChangedAt,
    lostReason: data.lostReason,
    tags: data.tags || [],
    listId: data.listId,
    assignedTo: data.assignedTo,
    assignedToName: data.assignedToName,
    score: data.score || 0,
    temperature: data.temperature || "cold",
    lastContactedAt: data.lastContactedAt?.toDate?.()?.toISOString() || data.lastContactedAt,
    lastActiveAt: data.lastActiveAt?.toDate?.()?.toISOString() || data.lastActiveAt,
    nextFollowUpAt: data.nextFollowUpAt?.toDate?.()?.toISOString() || data.nextFollowUpAt,
    followUpCount: data.followUpCount || 0,
    convertedAt: data.convertedAt?.toDate?.()?.toISOString() || data.convertedAt,
    enrollmentId: data.enrollmentId,
    orderId: data.orderId,
    revenue: data.revenue,
    revenueCurrency: data.revenueCurrency,
    customFields: data.customFields || {},
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt,
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt,
    createdBy: data.createdBy,
  };
};

// Remove undefined values and convert dates to Firestore Timestamps
const CLEARABLE_DATE_FIELDS = new Set(['stageChangedAt', 'lastContactedAt', 'nextFollowUpAt', 'convertedAt']);

const convertDates = (data: Partial<CreateLeadData | UpdateLeadData>): Record<string, any> => {
  const result: Record<string, any> = {};

  // Copy only defined values (Firestore doesn't accept undefined)
  // Exception: clearable date fields set to undefined use deleteField() sentinel
  for (const [key, value] of Object.entries(data)) {
    // `region` is client-only (which collection a row came from); never store it.
    if (key === 'region') continue;
    if (value !== undefined) {
      result[key] = value;
    } else if (CLEARABLE_DATE_FIELDS.has(key) && key in data) {
      result[key] = deleteField();
    }
  }

  // Convert date strings to Timestamps
  for (const field of CLEARABLE_DATE_FIELDS) {
    if (result[field] && typeof result[field] === 'string') {
      result[field] = Timestamp.fromDate(new Date(result[field]));
    }
  }

  // lastInquiry.at is always stored as a Timestamp (same type the server writes), with no undefined keys.
  const li = result.lastInquiry;
  if (li && typeof li === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(li)) if (v !== undefined) clean[k] = v;
    if (typeof clean.at === 'string') clean.at = Timestamp.fromDate(new Date(clean.at));
    result.lastInquiry = clean;
  }

  return result;
};

// Firestore REPLACES a map when you write its top-level key, so `customFields: {...}`
// erases every key the caller didn't include. Public forms re-submitting an existing lead
// carry only their own custom fields, which silently wiped lifecycle values such as
// customFields.status. Expanding to per-key dot-paths makes each writer touch only its own
// keys and leave the rest intact.
const CUSTOM_FIELD_KEY_RE = /^[A-Za-z0-9_]+$/;

const expandCustomFields = (data: Record<string, any>): Record<string, any> => {
  const cf = data.customFields;
  if (!cf || typeof cf !== 'object' || Array.isArray(cf)) return data;

  const keys = Object.keys(cf);
  // Anything Firestore can't express as a field path (dots, brackets, backticks) falls
  // back to the whole-map write rather than silently corrupting the document.
  if (!keys.every((k) => CUSTOM_FIELD_KEY_RE.test(k))) return data;

  const { customFields: _replaced, ...rest } = data;
  const expanded: Record<string, any> = { ...rest };
  for (const key of keys) {
    // Firestore rejects undefined; convertDates only strips it at the top level.
    if (cf[key] !== undefined) expanded[`customFields.${key}`] = cf[key];
  }
  return expanded;
};

// Stage progression for preventing stage regression
const STAGE_ORDER: Record<string, number> = {
  'new': 0,
  'cart-abandoned': 1,
  'contacted': 2,
  'qualified': 3,
  'consultation-scheduled': 3,
  'consultation-done': 3,
  'proposal-sent': 4,
  'enrolled': 5,
  'purchased': 5,
  'repeat': 5,
  'lost': 999,
};

// Fields that should be preserved from first-touch (never overwritten if already set)
// Landing-page attribution fields (landingPageSlug/kwVariant/campaignSource) are preserved
// so the first paid-campaign contact is never stolen by a subsequent organic re-submit.
// assignedTo is preserved so sales-team ownership stays stable across touchpoints.
const FIRST_TOUCH_FIELDS = [
  'source',
  'sourceDetail',
  'utmSource',
  'utmMedium',
  'utmCampaign',
  'originalSource',
  'landingPageSlug',
  'kwVariant',
  'campaignSource',
  'assignedTo',
  'assignedToName',
  'attribution', // G1b-1: the first source; a nested map, so it fires no field-updated events
] as const;

// Build update data that preserves first-touch attribution and prevents stage regression
function buildPreservingUpdate(existingLead: Lead, leadData: CreateLeadData): UpdateLeadData {
  const mergedTags = [...new Set([...existingLead.tags, ...(leadData.tags || [])])];

  const updateData: UpdateLeadData = {
    ...leadData,
    tags: mergedTags,
    followUpCount: existingLead.followUpCount,
    phone: leadData.phone || existingLead.phone,
    email: leadData.email || existingLead.email,
  };

  // Preserve first-touch attribution fields if they already have values
  for (const field of FIRST_TOUCH_FIELDS) {
    if (existingLead[field]) {
      delete (updateData as Record<string, unknown>)[field];
    }
  }

  // Set originalSource once (never overwritten)
  if (!existingLead.originalSource) {
    updateData.originalSource = existingLead.source;
  }

  // Always update lastSource to the new touchpoint
  updateData.lastSource = leadData.source;

  // Prevent stage regression: don't downgrade to an earlier stage
  if (leadData.stage && existingLead.stage) {
    const existingProgress = STAGE_ORDER[existingLead.stage] ?? 0;
    const newProgress = STAGE_ORDER[leadData.stage] ?? 0;
    if (existingProgress > newProgress) {
      delete updateData.stage;
      delete updateData.stageChangedAt;
    }
  }

  return updateData;
}

export const firestoreLeadsApi = {
  // Create new lead
  create: async (leadData: CreateLeadData): Promise<Lead> => {
    const leadsRef = getLeadsRef();
    if (!leadsRef) {
      throw new Error("Firestore not initialized - cannot create lead");
    }

    const now = Timestamp.now();

    // Auto-set pipeline from source if not provided
    const pipeline = leadData.pipeline || getPipelineForSource(leadData.source);

    // Calculate score and temperature
    const score = leadData.score || calculateLeadScore({ ...leadData, pipeline } as Lead);
    const temperature = leadData.temperature || getTemperature(score);

    const newLead = {
      ...convertDates(leadData),
      pipeline,
      score,
      temperature,
      originalSource: leadData.originalSource || leadData.source,
      stageChangedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    const docRef = await addDoc(leadsRef, newLead);

    // Log creation activity
    try {
      const { firestoreLeadActivitiesApi } = await import("./firestoreLeadActivities");
      const descParts: string[] = [];
      if (leadData.message) descParts.push(`Message: "${leadData.message}"`);
      if (leadData.sourceDetail) descParts.push(`Source detail: ${leadData.sourceDetail}`);
      if (leadData.utmSource) descParts.push(`UTM source: ${leadData.utmSource}`);
      if (leadData.utmMedium) descParts.push(`UTM medium: ${leadData.utmMedium}`);
      if (leadData.utmCampaign) descParts.push(`UTM campaign: ${leadData.utmCampaign}`);
      await firestoreLeadActivitiesApi.create({
        leadId: docRef.id,
        type: "system",
        title: `Lead created from ${leadData.source || 'unknown'}`,
        description: descParts.length > 0 ? descParts.join(' | ') : undefined,
        createdBy: leadData.createdBy || 'system',
        createdByName: leadData.createdBy || 'System',
      });
    } catch (activityError) {
      // Don't fail lead creation if activity logging fails
      console.error("Failed to log lead creation activity:", activityError);
    }

    const docSnap = await getDoc(docRef);
    return docToLead(docSnap);
  },

  // Create or update lead by email (for form submissions)
  createOrUpdate: async (leadData: CreateLeadData, opts?: InquiryWriteOptions): Promise<Lead> => {
    const leadsRef = getLeadsRef();
    if (!leadsRef) {
      throw new Error("Firestore not initialized");
    }

    // Normalize email for lookup
    const normalizedEmail = leadData.email?.toLowerCase().trim();

    // Check if lead with email already exists. Routed through getByEmail so this shares the
    // index-first lookup — the inline plaintext query here was blind to leads stored as
    // ciphertext, and every miss created a duplicate instead of updating the person we had.
    const existingLead = await firestoreLeadsApi.getByEmail(normalizedEmail || leadData.email || "");

    if (existingLead) {
      const updateData = {
        ...buildPreservingUpdate(existingLead, leadData),
        ...inquiryFields(leadData, existingLead.customFields?.status, false, opts),
      };
      const updated = await firestoreLeadsApi.update(existingLead.id, updateData);

      // Log the inbound submission as an activity so the Contact Log reflects
      // repeat touches from existing contacts (creation only logs for NEW leads).
      try {
        const { firestoreLeadActivitiesApi } = await import("./firestoreLeadActivities");
        const parts: string[] = [];
        if (leadData.sourceDetail) parts.push(leadData.sourceDetail);
        if (leadData.message) parts.push(`"${leadData.message}"`);
        await firestoreLeadActivitiesApi.create({
          leadId: existingLead.id,
          type: "system",
          title: `Form submission from ${leadData.source || 'website'}`,
          description: parts.length > 0 ? parts.join(' — ') : undefined,
          createdBy: leadData.createdBy || 'system',
          createdByName: leadData.createdBy || 'System',
        });
      } catch (activityError) {
        // Don't fail the submission if activity logging fails
        console.error("Failed to log form submission activity:", activityError);
      }

      return updated;
    }

    // Create new lead — set originalSource to match source
    return firestoreLeadsApi.create({
      ...leadData,
      ...inquiryFields(leadData, leadData.customFields?.status, true, opts),
      email: normalizedEmail || leadData.email,
      originalSource: leadData.source,
    });
  },

  // List leads with filters
  list: async (params?: LeadListParams): Promise<{ leads: Lead[]; total: number }> => {
    try {
      const isAllRegions = getActiveRegion() === 'all';

      // Build base query for one or more collections
      const orderField = params?.orderBy || "updatedAt";
      const orderDir = params?.orderDirection || "desc";

      let leads: Lead[];

      if (isAllRegions) {
        // Fetch from both US and India collections and merge
        const refs = getAllRegionLeadsRefs();
        const snapshots = await Promise.all(
          refs.map(ref => {
            let q = query(ref, orderBy(orderField, orderDir));
            if (params?.limit) q = query(q, limit(params.limit));
            return getDocs(q);
          })
        );
        // Tag each row with its region (refs are [global, india]) so a single-row write from the
        // list can go back to the collection it came from.
        const regions: LeadRegion[] = ['global', 'india'];
        leads = snapshots.flatMap((snap, i) =>
          snap.docs.map((d) => ({ ...docToLead(d), region: regions[i] }))
        );
        // Sort merged results
        leads.sort((a, b) => {
          const aVal = (a as any)[orderField] || '';
          const bVal = (b as any)[orderField] || '';
          return orderDir === 'desc' ? (bVal > aVal ? 1 : -1) : (aVal > bVal ? 1 : -1);
        });
      } else {
        const leadsRef = getLeadsRef();
        if (!leadsRef) {
          console.warn("Firestore not available - returning empty leads list");
          return { leads: [], total: 0 };
        }
        let q = query(leadsRef, orderBy(orderField, orderDir));
        if (params?.limit) {
          q = query(q, limit(params.limit));
        }
        const snapshot = await getDocs(q);
        leads = snapshot.docs.map(docToLead);
      }

      // Apply filters client-side (Firestore has limitations on compound queries)
      if (params?.pipeline) {
        leads = leads.filter((l) => l.pipeline === params.pipeline);
      }
      if (params?.stage) {
        const stages = Array.isArray(params.stage) ? params.stage : [params.stage];
        leads = leads.filter((l) => stages.includes(l.stage));
      }
      if (params?.source) {
        const sources = Array.isArray(params.source) ? params.source : [params.source];
        leads = leads.filter((l) => sources.includes(l.source));
      }
      if (params?.tags && params.tags.length > 0) {
        leads = leads.filter((l) => params.tags!.some(tag => l.tags.includes(tag)));
      }
      if (params?.temperature) {
        leads = leads.filter((l) => l.temperature === params.temperature);
      }
      if (params?.assignedTo) {
        leads = leads.filter((l) => l.assignedTo === params.assignedTo);
      }
      if (params?.search) {
        const term = params.search.toLowerCase();
        leads = leads.filter((l) =>
          l.firstName.toLowerCase().includes(term) ||
          l.lastName.toLowerCase().includes(term) ||
          l.email.toLowerCase().includes(term) ||
          (l.phone && l.phone.includes(term))
        );
      }
      if (params?.startDate) {
        const startDate = new Date(params.startDate);
        leads = leads.filter((l) => new Date(l.createdAt) >= startDate);
      }
      if (params?.endDate) {
        const endDate = new Date(params.endDate);
        leads = leads.filter((l) => new Date(l.createdAt) <= endDate);
      }

      return { leads, total: leads.length };
    } catch (error) {
      console.error("Error fetching leads:", error);
      return { leads: [], total: 0 };
    }
  },

  // Get single lead
  get: async (id: string): Promise<Lead | null> => {
    if (!db) {
      console.error("Firestore not initialized");
      return null;
    }

    try {
      const docRef = doc(db, getLeadsCollection(), id);
      const snapshot = await getDoc(docRef);
      if (!snapshot.exists()) {
        return null;
      }
      return docToLead(snapshot);
    } catch (error) {
      console.error("Error getting lead:", error);
      return null;
    }
  },

  // Get lead by email
  /**
   * Find a lead by email across EVERY storage form.
   *
   * `email` is a mixed column — some leads store it as plaintext, some as deterministic
   * ciphertext, and the app keeps converting one into the other. A plaintext-only query is
   * blind to about 6% of leads, and because this function backs `createOrUpdate` and
   * `createOrUpdateByPhoneOrEmail`, every miss became a duplicate contact rather than an
   * update. Checkout and workshop signups are the two biggest sources of those.
   *
   * Order mirrors the server helper (functions/src/utils/leadLookup.ts): the `emailEnc`
   * index first, then the original plaintext query, then ciphertext. Strictly a superset of
   * the old behaviour — anything it matched before, it still matches.
   */
  getByEmail: async (email: string): Promise<Lead | null> => {
    const leadsRef = getLeadsRef();
    if (!leadsRef) return null;

    const normalized = normalizeEmail(email || "");
    if (!normalized.includes("@")) return null;

    try {
      const key = emailIndexKey(normalized);
      if (key) {
        const byIndex = await getDocs(query(leadsRef, where("emailEnc", "==", key), limit(1)));
        if (!byIndex.empty) return docToLead(byIndex.docs[0]);
      }

      const byPlain = await getDocs(query(leadsRef, where("email", "==", normalized), limit(1)));
      if (!byPlain.empty) return docToLead(byPlain.docs[0]);

      const cipher = EncryptionHandler.encryptPHIText(normalized);
      const byCipher = await getDocs(query(leadsRef, where("email", "==", cipher), limit(1)));
      if (!byCipher.empty) return docToLead(byCipher.docs[0]);

      return null;
    } catch (error) {
      console.error("Error getting lead by email:", error);
      return null;
    }
  },

  // Get all leads for a user by email (for user inquiries page)
  getByUserEmail: async (email: string): Promise<Lead[]> => {
    const leadsRef = getLeadsRef();
    if (!leadsRef) return [];

    try {
      const q = query(
        leadsRef,
        where("email", "==", email),
        orderBy("createdAt", "desc")
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(docToLead);
    } catch (error) {
      console.error("Error getting leads by user email:", error);
      return [];
    }
  },

  // Get lead by phone number
  getByPhone: async (phone: string): Promise<Lead | null> => {
    const leadsRef = getLeadsRef();
    if (!leadsRef) return null;

    try {
      // The deterministic phone index first: one exact query that works whether `phone` is
      // stored plaintext or encrypted, and avoids the 500-doc client-side scan below.
      const key = phoneIndexKey(phone);
      if (key) {
        const byIndex = await getDocs(query(leadsRef, where("phoneE164Enc", "==", key), limit(1)));
        if (!byIndex.empty) return docToLead(byIndex.docs[0]);
      }

      // Query by exact phone match first
      const q = query(leadsRef, where("phone", "==", phone), limit(1));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        return docToLead(snapshot.docs[0]);
      }

      // If no exact match, try normalized phone matching
      const normalized = normalizePhoneForQuery(phone);
      if (normalized && normalized.length >= 10) {
        // Fetch recent leads and filter client-side
        const recentQuery = query(leadsRef, orderBy("createdAt", "desc"), limit(500));
        const recentSnapshot = await getDocs(recentQuery);

        for (const doc of recentSnapshot.docs) {
          const lead = docToLead(doc);
          if (lead.phone && normalizePhoneForQuery(lead.phone) === normalized) {
            return lead;
          }
        }
      }

      return null;
    } catch (error) {
      console.error("Error getting lead by phone:", error);
      return null;
    }
  },

  // Get all leads for a user by phone OR email (phone is primary)
  // Used in user dashboard to show all inquiries regardless of how they were submitted
  getByUserPhoneOrEmail: async (phone: string | null, email: string | null): Promise<Lead[]> => {
    const leadsRef = getLeadsRef();
    if (!leadsRef) return [];

    try {
      const leadMap = new Map<string, Lead>();

      // Query by phone first (primary identifier)
      if (phone) {
        const phoneQuery = query(
          leadsRef,
          where("phone", "==", phone),
          orderBy("createdAt", "desc")
        );
        try {
          const phoneSnapshot = await getDocs(phoneQuery);
          for (const doc of phoneSnapshot.docs) {
            const lead = docToLead(doc);
            leadMap.set(lead.id, lead);
          }
        } catch (phoneError) {
          // Index might not exist yet, fall back to client-side filtering
          console.warn("Phone query failed, falling back to client-side filter:", phoneError);
        }

        // Also check normalized phone matches
        const normalized = normalizePhoneForQuery(phone);
        if (normalized && normalized.length >= 10) {
          const allQuery = query(leadsRef, orderBy("createdAt", "desc"), limit(200));
          const allSnapshot = await getDocs(allQuery);

          for (const doc of allSnapshot.docs) {
            const lead = docToLead(doc);
            if (lead.phone && normalizePhoneForQuery(lead.phone) === normalized) {
              if (!leadMap.has(lead.id)) {
                leadMap.set(lead.id, lead);
              }
            }
          }
        }
      }

      // Query by email (secondary identifier)
      if (email) {
        const emailQuery = query(
          leadsRef,
          where("email", "==", email),
          orderBy("createdAt", "desc")
        );
        const emailSnapshot = await getDocs(emailQuery);
        for (const doc of emailSnapshot.docs) {
          const lead = docToLead(doc);
          if (!leadMap.has(lead.id)) {
            leadMap.set(lead.id, lead);
          }
        }
      }

      // Sort by createdAt descending
      return Array.from(leadMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } catch (error) {
      console.error("Error getting leads by phone or email:", error);
      return [];
    }
  },

  // Create or update lead by phone first, then email fallback
  // This is the preferred method for form submissions
  createOrUpdateByPhoneOrEmail: async (leadData: CreateLeadData, opts?: InquiryWriteOptions): Promise<Lead> => {
    const leadsRef = getLeadsRef();
    if (!leadsRef) {
      throw new Error("Firestore not initialized");
    }

    let existingLead: Lead | null = null;

    // First, try to find by phone (primary identifier)
    if (leadData.phone) {
      existingLead = await firestoreLeadsApi.getByPhone(leadData.phone);
    }

    // If not found by phone, try by email (normalize to lowercase)
    const normalizedEmail = leadData.email?.toLowerCase().trim();
    if (!existingLead && normalizedEmail) {
      existingLead = await firestoreLeadsApi.getByEmail(normalizedEmail);
    }

    if (existingLead) {
      const updateData = {
        ...buildPreservingUpdate(existingLead, leadData),
        ...inquiryFields(leadData, existingLead.customFields?.status, false, opts),
      };
      return firestoreLeadsApi.update(existingLead.id, updateData);
    }

    // Create new lead — set originalSource to match source
    return firestoreLeadsApi.create({
      ...leadData,
      ...inquiryFields(leadData, leadData.customFields?.status, true, opts),
      email: normalizedEmail || leadData.email,
      originalSource: leadData.source,
    });
  },

  // Update lead
  // opts.consentAuthority: only the CRM's deliberate WhatsApp opt-in toggles pass true —
  // it is required to REVOKE WhatsApp consent. Passive writers (public forms re-submitting
  // an unchecked checkbox, createOrUpdateByPhoneOrEmail, webhooks) must never revoke.
  update: async (
    id: string,
    data: UpdateLeadData,
    opts?: { consentAuthority?: boolean; region?: LeadRegion }
  ): Promise<Lead> => {
    if (!db) throw new Error("Firestore not initialized");

    const docRef = doc(db, getLeadsCollection(opts?.region), id);
    const now = Timestamp.now();

    // Recalculate score if relevant fields changed
    let updatedData = { ...data };
    if (data.source || data.phone || data.programInterest || data.stage) {
      const currentLead = await firestoreLeadsApi.get(id);
      if (currentLead) {
        const merged = { ...currentLead, ...data };
        updatedData.score = calculateLeadScore(merged);
        updatedData.temperature = getTemperature(updatedData.score);
      }
    }

    // Mirror whatsappOptIn into the consent audit trail — the send gate suppresses ONLY
    // explicit opt-outs (whatsappConsent.granted === false). Rules (bug fix 2026-07-09:
    // form re-submissions with an unchecked box were silently revoking consent):
    //   - only act when the value actually CHANGES vs the stored lead
    //   - opt-in (true) may come from any caller
    //   - opt-out (false) requires opts.consentAuthority (the CRM's deliberate toggle);
    //     passive writers never revoke
    if (Object.prototype.hasOwnProperty.call(data, "whatsappOptIn")) {
      const currentLead = await firestoreLeadsApi.get(id);
      const currentOptIn = currentLead?.whatsappOptIn === true;
      const nextOptIn = data.whatsappOptIn === true;
      if (nextOptIn === currentOptIn) {
        // No change — don't touch the consent record, and don't rewrite the flag.
        delete updatedData.whatsappOptIn;
      } else if (nextOptIn) {
        const nowIso = new Date().toISOString();
        updatedData.whatsappConsent = { granted: true, grantedAt: nowIso, source: "manual" };
      } else if (opts?.consentAuthority) {
        const nowIso = new Date().toISOString();
        updatedData.whatsappConsent = { granted: false, grantedAt: nowIso, source: "manual", revokedAt: nowIso };
      } else {
        // Passive writer flipping true→false: keep the flag change out entirely — an
        // unchecked form checkbox is "didn't opt in", not a revocation.
        delete updatedData.whatsappOptIn;
      }
    }

    await updateDoc(docRef, {
      ...expandCustomFields(convertDates(updatedData)),
      updatedAt: now,
      // A real in-app edit un-silences a previously imported lead (Phase 8),
      // so future writes behave normally (emails/Dialpad). No-op if not present.
      // EXCEPT when the caller explicitly asserts importSilent — bulk/CSV import sets it
      // deliberately, and clearing it here defeated both the graph engine's import storm
      // guard (enrollment.ts) and Dialpad's bulk-write skip (dialpadContactSync.ts).
      ...(updatedData.importSilent === true ? {} : { importSilent: deleteField() }),
      // Graph automations Layer-0 contract: automation writes stamp _writeBy/_writeAt on
      // the lead; every HUMAN write path clears the (sticky) stamp so the enroll-event
      // publishers never mistake a later human edit for an automation write. No-op if absent.
      _writeBy: deleteField(),
      _writeAt: deleteField(),
    });

    const updated = await getDoc(docRef);
    return docToLead(updated);
  },

  // Update lead by email (useful for webhooks)
  updateByEmail: async (email: string, data: UpdateLeadData): Promise<Lead | null> => {
    const lead = await firestoreLeadsApi.getByEmail(email);
    if (!lead) return null;
    return firestoreLeadsApi.update(lead.id, data);
  },

  // Change stage with activity logging
  changeStage: async (
    id: string,
    newStage: LeadStage,
    userId: string,
    userName: string,
    lostReason?: string
  ): Promise<Lead> => {
    const lead = await firestoreLeadsApi.get(id);
    if (!lead) throw new Error("Lead not found");

    // Validate stage belongs to lead's pipeline
    const pipelineStages = PIPELINE_STAGES[lead.pipeline];
    if (!pipelineStages.some(s => s.id === newStage)) {
      throw new Error(`Stage "${newStage}" is not valid for the ${lead.pipeline} pipeline`);
    }

    const oldStage = lead.stage;
    const now = Timestamp.now();

    const updateData: UpdateLeadData = {
      stage: newStage,
      stageChangedAt: now.toDate().toISOString(),
    };

    if (newStage === "lost" && lostReason) {
      updateData.lostReason = lostReason;
    }

    // Mark as converted for terminal success stages
    if (newStage === "enrolled" || newStage === "purchased") {
      updateData.convertedAt = now.toDate().toISOString();
    }

    const updated = await firestoreLeadsApi.update(id, updateData);

    // Log activity (imported separately to avoid circular deps)
    const { firestoreLeadActivitiesApi } = await import("./firestoreLeadActivities");
    await firestoreLeadActivitiesApi.create({
      leadId: id,
      type: "stage-change",
      title: `Stage changed from ${oldStage} to ${newStage}`,
      fromStage: oldStage,
      toStage: newStage,
      createdBy: userId,
      createdByName: userName,
    });

    return updated;
  },

  // Add tag
  addTag: async (id: string, tag: string): Promise<Lead> => {
    if (!db) throw new Error("Firestore not initialized");

    const docRef = doc(db, getLeadsCollection(), id);
    await updateDoc(docRef, {
      tags: arrayUnion(tag),
      updatedAt: Timestamp.now(),
    });

    const updated = await getDoc(docRef);
    return docToLead(updated);
  },

  // Remove tag
  removeTag: async (id: string, tag: string): Promise<Lead> => {
    if (!db) throw new Error("Firestore not initialized");

    const docRef = doc(db, getLeadsCollection(), id);
    await updateDoc(docRef, {
      tags: arrayRemove(tag),
      updatedAt: Timestamp.now(),
    });

    const updated = await getDoc(docRef);
    return docToLead(updated);
  },

  // Assign lead
  assign: async (
    id: string,
    assigneeId: string,
    assigneeName: string,
    currentUserId: string,
    currentUserName: string
  ): Promise<Lead> => {
    const updated = await firestoreLeadsApi.update(id, {
      assignedTo: assigneeId,
      assignedToName: assigneeName,
    });

    // Log activity
    const { firestoreLeadActivitiesApi } = await import("./firestoreLeadActivities");
    await firestoreLeadActivitiesApi.create({
      leadId: id,
      type: "assignment",
      title: `Assigned to ${assigneeName}`,
      createdBy: currentUserId,
      createdByName: currentUserName,
    });

    return updated;
  },

  // Delete lead
  delete: async (id: string): Promise<boolean> => {
    if (!db) {
      console.error("Firestore not initialized");
      return false;
    }

    try {
      await deleteDoc(doc(db, getLeadsCollection(), id));
      return true;
    } catch (error) {
      console.error("Failed to delete lead:", error);
      return false;
    }
  },

  // Bulk delete
  bulkDelete: async (ids: string[]): Promise<number> => {
    let deleted = 0;
    for (const id of ids) {
      const success = await firestoreLeadsApi.delete(id);
      if (success) deleted++;
    }
    return deleted;
  },

  // Bulk update stage
  bulkUpdateStage: async (ids: string[], stage: LeadStage): Promise<number> => {
    let updated = 0;
    const now = Timestamp.now();
    for (const id of ids) {
      try {
        await firestoreLeadsApi.update(id, {
          stage,
          stageChangedAt: now.toDate().toISOString(),
        });
        updated++;
      } catch (error) {
        console.error(`Failed to update lead ${id}:`, error);
      }
    }
    return updated;
  },

  /**
   * Bulk-set a single field across many leads (batched). `path` is a top-level
   * Lead key (e.g. 'programInterest') OR a dotted custom path ('customFields.status').
   * Used by the Actions → "Edit a Field" bulk action. Caller MUST exclude
   * identity/source/message/pageUrl fields (those would trigger emails/Dialpad).
   */
  bulkSetField: async (ids: string[], path: string, value: unknown): Promise<number> => {
    if (!db) throw new Error("Firestore not initialized");
    const coll = getLeadsCollection();
    const now = Timestamp.now();
    let updated = 0;
    for (let i = 0; i < ids.length; i += 400) {
      const batch = writeBatch(db);
      for (const id of ids.slice(i, i + 400)) {
        batch.update(doc(db, coll, id), { [path]: value, updatedAt: now });
        updated++;
      }
      await batch.commit();
    }
    return updated;
  },

  // Bulk add tag
  bulkAddTag: async (ids: string[], tag: string): Promise<number> => {
    let updated = 0;
    for (const id of ids) {
      try {
        await firestoreLeadsApi.addTag(id, tag);
        updated++;
      } catch (error) {
        console.error(`Failed to add tag to lead ${id}:`, error);
      }
    }
    return updated;
  },

  // Bulk remove tag
  bulkRemoveTag: async (ids: string[], tag: string): Promise<number> => {
    let updated = 0;
    for (const id of ids) {
      try {
        await firestoreLeadsApi.removeTag(id, tag);
        updated++;
      } catch (error) {
        console.error(`Failed to remove tag from lead ${id}:`, error);
      }
    }
    return updated;
  },

  // Bulk assign
  bulkAssign: async (
    ids: string[],
    assigneeId: string,
    assigneeName: string,
    currentUserId: string,
    currentUserName: string
  ): Promise<number> => {
    let updated = 0;
    const { firestoreLeadActivitiesApi } = await import("./firestoreLeadActivities");

    for (const id of ids) {
      try {
        await firestoreLeadsApi.update(id, {
          assignedTo: assigneeId,
          assignedToName: assigneeName,
        });

        await firestoreLeadActivitiesApi.create({
          leadId: id,
          type: "assignment",
          title: `Bulk assigned to ${assigneeName}`,
          createdBy: currentUserId,
          createdByName: currentUserName,
        });

        updated++;
      } catch (error) {
        console.error(`Failed to assign lead ${id}:`, error);
      }
    }
    return updated;
  },

  // Get stats for dashboard
  getStats: async (): Promise<{
    total: number;
    byStage: Record<string, number>;
    byTemperature: Record<LeadTemperature, number>;
    newThisWeek: number;
    convertedThisMonth: number;
  }> => {
    try {
      const { leads } = await firestoreLeadsApi.list();

      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      const byStage: Record<string, number> = {
        new: 0,
        contacted: 0,
        qualified: 0,
        "consultation-scheduled": 0,
        "consultation-done": 0,
        "proposal-sent": 0,
        enrolled: 0,
        "cart-abandoned": 0,
        purchased: 0,
        repeat: 0,
        lost: 0,
      };

      const byTemperature: Record<LeadTemperature, number> = {
        hot: 0,
        warm: 0,
        cold: 0,
      };

      let newThisWeek = 0;
      let convertedThisMonth = 0;

      for (const lead of leads) {
        byStage[lead.stage] = (byStage[lead.stage] || 0) + 1;
        byTemperature[lead.temperature]++;

        const createdAt = new Date(lead.createdAt);
        const isCSVImport = lead.source === 'csv-import' ||
          lead.sourceDetail?.toLowerCase().includes('csv');
        if (createdAt >= weekAgo && !isCSVImport) {
          newThisWeek++;
        }

        if (lead.convertedAt) {
          const convertedAt = new Date(lead.convertedAt);
          if (convertedAt >= monthStart) {
            convertedThisMonth++;
          }
        }
      }

      return {
        total: leads.length,
        byStage,
        byTemperature,
        newThisWeek,
        convertedThisMonth,
      };
    } catch (error) {
      console.error("Error getting lead stats:", error);
      return {
        total: 0,
        byStage: {
          new: 0,
          contacted: 0,
          qualified: 0,
          "consultation-scheduled": 0,
          "consultation-done": 0,
          "proposal-sent": 0,
          enrolled: 0,
          "cart-abandoned": 0,
          purchased: 0,
          repeat: 0,
          lost: 0,
        },
        byTemperature: { hot: 0, warm: 0, cold: 0 },
        newThisWeek: 0,
        convertedThisMonth: 0,
      };
    }
  },

  // Get leads with follow-up scheduled (due or upcoming)
  getFollowUpsDue: async (): Promise<Lead[]> => {
    try {
      const { leads } = await firestoreLeadsApi.list();

      // Get leads with any scheduled follow-up that aren't in terminal stages
      const followUps = leads.filter((lead) => {
        if (!lead.nextFollowUpAt) return false;
        const terminalStages = getTerminalStages(lead.pipeline);
        return !terminalStages.includes(lead.stage);
      });

      // Sort by follow-up date (soonest first, overdue at top)
      return followUps.sort((a, b) => {
        const dateA = new Date(a.nextFollowUpAt!).getTime();
        const dateB = new Date(b.nextFollowUpAt!).getTime();
        return dateA - dateB;
      });
    } catch (error) {
      console.error("Error getting follow-ups due:", error);
      return [];
    }
  },

  // Get recent leads (most recently modified), excluding CSV imports
  getRecent: async (count: number = 5): Promise<Lead[]> => {
    try {
      const isAllRegions = getActiveRegion() === 'all';

      let leads: Lead[];
      if (isAllRegions) {
        const refs = getAllRegionLeadsRefs();
        if (refs.length === 0) return [];
        const snapshots = await Promise.all(
          refs.map(ref => getDocs(query(ref, orderBy("updatedAt", "desc"), limit(count * 3))))
        );
        leads = snapshots.flatMap(snap => snap.docs.map(docToLead));
        leads.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      } else {
        const leadsRef = getLeadsRef();
        if (!leadsRef) return [];
        const q = query(leadsRef, orderBy("updatedAt", "desc"), limit(count * 3));
        const snapshot = await getDocs(q);
        leads = snapshot.docs.map(docToLead);
      }

      // Filter out CSV imports
      return leads
        .filter(lead =>
          lead.source !== 'csv-import' &&
          !lead.sourceDetail?.toLowerCase().includes('csv')
        )
        .slice(0, count);
    } catch (error) {
      console.error("Error getting recent leads:", error);
      return [];
    }
  },
};

export default firestoreLeadsApi;
