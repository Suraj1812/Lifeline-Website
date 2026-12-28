/**
 * WhatsApp Business Profile API client — the public presence recipients see on WhatsApp
 * (photo + About/description/address/email/website/vertical). Backed by the Cloud API's
 * `/{phone_number_id}/whatsapp_business_profile` endpoint via our functions.
 */
import { apiRequest } from "@/services/api";

export interface WhatsAppBusinessProfile {
  about?: string;
  address?: string;
  description?: string;
  email?: string;
  profile_picture_url?: string;
  websites?: string[];
  vertical?: string;
}

export interface WhatsAppProfileUpdate {
  about?: string;
  description?: string;
  address?: string;
  email?: string;
  vertical?: string;
  websites?: string[];
  /** Public image URL — the backend uploads it to Meta and sets it as the profile photo. */
  profilePictureUrl?: string;
}

/** Meta's business verticals (enum value → friendly label). Empty leaves it unchanged. */
export const WA_VERTICAL_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "— Not set —" },
  { value: "HEALTH", label: "Medical & health" },
  { value: "PROF_SERVICES", label: "Professional services" },
  { value: "NONPROFIT", label: "Non-profit" },
  { value: "EDU", label: "Education" },
  { value: "BEAUTY", label: "Beauty, spa & salon" },
  { value: "RETAIL", label: "Shopping & retail" },
  { value: "GROCERY", label: "Grocery" },
  { value: "RESTAURANT", label: "Restaurant" },
  { value: "HOTEL", label: "Hotel & lodging" },
  { value: "TRAVEL", label: "Travel & transportation" },
  { value: "FINANCE", label: "Finance & banking" },
  { value: "ENTERTAIN", label: "Entertainment" },
  { value: "EVENT_PLAN", label: "Event planning & service" },
  { value: "GOVT", label: "Public service" },
  { value: "AUTO", label: "Automotive" },
  { value: "APPAREL", label: "Clothing & apparel" },
  { value: "OTHER", label: "Other" },
];

export const whatsappProfileApi = {
  get: () =>
    apiRequest<{ profile: WhatsAppBusinessProfile }>("/whatsapp/business-profile", { requireAuth: true }),

  update: (patch: WhatsAppProfileUpdate) =>
    apiRequest<{ ok: boolean }>("/whatsapp/business-profile", {
      method: "POST",
      body: patch,
      requireAuth: true,
    }),
};
