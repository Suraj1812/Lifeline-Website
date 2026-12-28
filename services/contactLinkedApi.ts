/** Unified contact record client. Talks to /api/contacts/:id/linked; auth injected by services/api.ts. */
import { apiRequest } from "@/services/api";
import type { ContactLinkedResponse } from "@/types/contactLinked";

export const contactLinkedApi = {
  get: (leadId: string) =>
    apiRequest<ContactLinkedResponse>(`/contacts/${encodeURIComponent(leadId)}/linked`, {
      requireAuth: true,
    }),
};
