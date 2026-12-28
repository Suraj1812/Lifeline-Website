/** Duplicate-contact review + merge client. Auth is injected by services/api.ts. */
import { apiRequest } from "@/services/api";

export interface DuplicateRecord {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  phone: string;
  source: string;
  stage: string;
  tags: string[];
  createdAt?: string;
  updatedAt?: string;
  /** collection name -> how many records point at this contact */
  references: Record<string, number>;
  referenceTotal: number;
}

export interface DuplicateGroup {
  /** masked — this list is a screenful of PHI */
  email: string;
  records: DuplicateRecord[];
  conflicts: { name: boolean; phone: boolean; history: boolean };
}

export interface DuplicatesResponse {
  groups: DuplicateGroup[];
  totalGroups: number;
  totalRedundant: number;
  truncated: boolean;
}

export type SelectableField = "name" | "firstName" | "lastName" | "phone";

export interface MergeResult {
  survivorId: string;
  loserIds: string[];
  repointed: Record<string, number>;
  totalRepointed: number;
  tagsAfter: string[];
  archived: string[];
  dryRun: boolean;
}

export const contactMergeApi = {
  list: (limit = 60) =>
    apiRequest<DuplicatesResponse>(`/contacts/duplicates?limit=${limit}`, { requireAuth: true }),

  /**
   * `dryRun: true` reports what WOULD move without writing — the preview shown before the
   * operator commits, since a merge rewrites history across ten collections.
   */
  merge: (body: {
    survivorId: string;
    loserIds: string[];
    fieldChoices?: Partial<Record<SelectableField, string>>;
    dryRun?: boolean;
  }) =>
    // Pass the object, NOT a string: apiRequest stringifies for us. Double-stringifying
    // sends a top-level JSON string, which express.json()'s default strict mode rejects
    // with a bare 400 before the route is ever reached.
    apiRequest<MergeResult>(`/contacts/merge`, {
      method: "POST",
      body,
      requireAuth: true,
    }),

  /** The nightly automatic merge (W7): settings, last run summary, newest 30 merges. Ids only. */
  autoMerges: () => apiRequest<AutoMergesResponse>(`/contacts/auto-merges`, { requireAuth: true }),

  /** Undo one automatic merge (needs `leads.delete`, like merging). */
  undoAutoMerge: (logId: string) =>
    apiRequest<AutoMergeUndoResult>(`/contacts/auto-merges/${encodeURIComponent(logId)}/undo`, {
      method: "POST",
      body: {},
      requireAuth: true,
    }),
};

// ── Automatic merges (functions/src/contactAutoMerge) ───────────────────────────────────────

export type AutoMergeStatus = "running" | "done" | "failed" | "undoing" | "undone" | "undo-failed";

export interface AutoMergeItem {
  id: string;
  status: AutoMergeStatus;
  survivorId: string;
  loserIds: string[];
  totalRepointed: number;
  createdAt: string | null;
  finishedAt: string | null;
  undoneAt: string | null;
  undoneBy: string | null;
  error: string | null;
  canUndo: boolean;
}

export interface AutoMergeRunSummary {
  mode: "dry-run" | "live";
  startedAt: string;
  finishedAt: string;
  leadsScanned: number;
  groupsFound: number;
  mergeableGroups: number;
  recordsToMerge: number;
  merged: number;
  recordsMerged: number;
  referencesMoved: number;
  failed: number;
  leftForNextRun: number;
  stoppedEarly: boolean;
  skipped: Record<string, number>;
}

export interface AutoMergesResponse {
  /** null for an India request — the job runs for the US site only. */
  settings: { enabled: boolean; dryRun: boolean; maxMergesPerRun: number } | null;
  lastRun: AutoMergeRunSummary | null;
  merges: AutoMergeItem[];
}

export interface AutoMergeUndoResult {
  logId: string;
  survivorId: string;
  restored: string[];
  referencesReverted: number;
  referencesChangedSince: number;
}
