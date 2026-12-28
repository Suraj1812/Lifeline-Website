/**
 * Saving the two "who is handling this person" fields from the Contacts list, the side panel and the contact
 * page header: Status (customFields.status) and Assigned to. Each save writes the field, then logs one timeline
 * line saying who changed it. The write goes to the contact's own region (India rows in "All Regions").
 */
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import type { Lead } from "@/types/lead";

export interface Actor {
  uid: string;
  name: string;
}

export interface Assignee {
  uid: string;
  label: string;
}

async function logLine(lead: Lead, type: "system" | "assignment", title: string, actor: Actor): Promise<void> {
  try {
    const { firestoreLeadActivitiesApi } = await import("@/services/firestoreLeadActivities");
    await firestoreLeadActivitiesApi.create({
      leadId: lead.id,
      type,
      title,
      createdBy: actor.uid,
      createdByName: actor.name,
    });
  } catch (err: unknown) {
    // The field is saved; a missing timeline line must not undo it.
    console.error("Timeline line failed:", err instanceof Error ? err.message : err);
  }
}

/** Set Status. "" clears it. Returns the saved contact (with its region kept). */
export async function setLeadStatus(lead: Lead, next: string, actor: Actor): Promise<Lead> {
  const prev = String(lead.customFields?.status ?? "").trim();
  const value = next.trim();
  const updated = await firestoreLeadsApi.update(lead.id, { customFields: { status: value } }, { region: lead.region });
  await logLine(lead, "system", `Status: ${prev || "none"} → ${value || "none"}`, actor);
  return { ...updated, region: lead.region };
}

/** Set Assigned to; null unassigns (writes "" so the change is saved, not silently dropped). */
export async function setLeadAssignee(lead: Lead, who: Assignee | null, actor: Actor): Promise<Lead> {
  const updated = await firestoreLeadsApi.update(
    lead.id,
    { assignedTo: who?.uid ?? "", assignedToName: who?.label ?? "" },
    { region: lead.region }
  );
  await logLine(lead, "assignment", who ? `Assigned to ${who.label}` : "Unassigned", actor);
  return { ...updated, region: lead.region };
}
