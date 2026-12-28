/**
 * Per-user, per-group column layout for the Contacts table.
 *
 * Persisted with a deterministic id `${userId}__${groupId}` so each user gets
 * their own column configuration for each group (Ontraport stores columns per
 * user x per group). `groupId` is a Group id or ALL_GROUP_ID for the default view.
 */

export interface ColumnDef {
  fieldKey: string; // core field, 'customFields.<key>', or a synthetic key (see SYNTHETIC)
  width?: number; // optional px width (reserved for future resize)
}

export interface ColumnLayout {
  id: string; // `${userId}__${groupId}`
  userId: string;
  groupId: string;
  columns: ColumnDef[]; // left -> right order
  updatedAt: string;
}

/** Synthetic column: full name (firstName + lastName), rendered specially. */
export const NAME_COLUMN_KEY = "__name__";

/** Synthetic column: the latest inquiry — program, where it came from and the first line of the person's words. */
export const INQUIRY_COLUMN_KEY = "__inquiry__";

/** The Status field (Ontraport lifecycle values + the team's work values). */
export const STATUS_COLUMN_KEY = "customFields.status";

/** Columns that are not fields in the registry: their picker/header label. */
export const SYNTHETIC_COLUMN_LABELS: Record<string, string> = {
  [NAME_COLUMN_KEY]: "Name",
  [INQUIRY_COLUMN_KEY]: "Inquiry",
};

/** Header labels that read better in the list than the field registry's own label. */
export const COLUMN_HEADER_LABELS: Record<string, string> = {
  assignedToName: "Assigned To",
  createdAt: "Added",
};

/** Default contact columns (Dec 2026, simpler list): Name, Status, Inquiry, Assigned To, Added. Email and phone
 *  are in the side panel and stay available in the column picker; CSV export always includes them. */
export const DEFAULT_COLUMNS: ColumnDef[] = [
  { fieldKey: NAME_COLUMN_KEY },
  { fieldKey: STATUS_COLUMN_KEY },
  { fieldKey: INQUIRY_COLUMN_KEY },
  { fieldKey: "assignedToName" },
  { fieldKey: "createdAt" },
];
