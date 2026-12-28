/** Load CRM contacts by id, 20 at a time, for the email tool. Missing contacts are skipped. */
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import type { Lead } from "@/types/lead";

export async function loadLeads(ids: string[]): Promise<Lead[]> {
  const out: Lead[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    const got = await Promise.all(ids.slice(i, i + 20).map((id) => firestoreLeadsApi.get(id)));
    got.forEach((l) => l && out.push(l));
  }
  return out;
}
