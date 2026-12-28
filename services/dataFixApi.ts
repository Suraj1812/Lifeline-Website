/**
 * Frontend client for the super-admin Customer-360 data-fix API.
 * Thin wrappers over apiRequest — auth token + region/staging headers injected
 * automatically. All PHI decryption + person matching happens server-side.
 */
import { apiRequest } from "./api";
import type { Customer360Response, DataFixOp, DataFixResult } from "@/types/dataFix";

export const dataFixApi = {
  /** Search a person by email or phone and assemble their full Customer-360. */
  customer360: (q: string) =>
    apiRequest<Customer360Response>(`/admin/customer-360?q=${encodeURIComponent(q)}`, {
      requireAuth: true,
    }),

  /** Apply a fix operation (reassign-cp / edit-enrollment / cancel-booking / delete-lead). */
  applyFix: (op: DataFixOp) =>
    apiRequest<DataFixResult>(`/admin/data-fix`, {
      method: "POST",
      body: op,
      requireAuth: true,
    }),

  /** Recent fix history (audit entries) for the person's record ids. */
  auditTrail: (targets: string[]) =>
    apiRequest<{ entries: AuditEntry[] }>(
      `/admin/data-fix/audit?targets=${encodeURIComponent(targets.join(","))}`,
      { requireAuth: true }
    ),
};

export interface AuditEntry {
  id: string;
  action: string;
  actor: string;
  target: string;
  region: string | null;
  metadata: Record<string, unknown>;
  timestamp: number | null;
}
