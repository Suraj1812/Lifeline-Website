/**
 * WhatsApp Service
 * Handles sending WhatsApp messages via Firebase Functions API
 */

// Types
export interface SendWhatsAppParams {
  phone: string;
  leadId: string;
  templateId?: string;
  templateName?: string;
  parameters?: Record<string, string>;  // named vars: { firstName: "John" }
  freeformMessage?: string;
}

export interface SendWhatsAppResult {
  success: boolean;
  messageId?: string;
  error?: string;
  fallbackToWaMe?: boolean;  // true when API not configured
}

// Get auth token (same pattern as emailService)
async function getAuthHeaders(): Promise<HeadersInit> {
  const { auth } = await import('./firebase');
  const user = auth?.currentUser;
  if (!user) throw new Error("Not authenticated");
  const token = await user.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

const API_BASE = import.meta.env.VITE_API_URL || "/api";

// Send single WhatsApp message
export async function sendWhatsApp(params: SendWhatsAppParams): Promise<SendWhatsAppResult> {
  try {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE}/whatsapp/send`, {
      method: "POST",
      headers,
      body: JSON.stringify(params),
    });
    const data = await response.json();
    if (!response.ok) {
      return { success: false, error: data.error || "Failed to send", fallbackToWaMe: data.fallbackToWaMe };
    }
    return data;
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Network error" };
  }
}

// Send an approved template to a test number (no lead) — for the automation builder's Test send.
export async function sendWhatsAppTest(params: { phone: string; templateId: string; parameters?: Record<string, string> }): Promise<SendWhatsAppResult> {
  try {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE}/whatsapp/send-test`, {
      method: "POST",
      headers,
      body: JSON.stringify(params),
    });
    const data = await response.json();
    if (!response.ok) {
      return { success: false, error: data.error || "Failed to send", fallbackToWaMe: data.fallbackToWaMe };
    }
    return data;
  } catch (error: unknown) {
    return { success: false, error: error instanceof Error ? error.message : "Network error" };
  }
}

// Get WhatsApp message history for a lead
export async function getLeadWhatsAppHistory(leadId: string): Promise<unknown[]> {
  try {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE}/whatsapp/lead/${leadId}/history`, { headers });
    if (!response.ok) return [];
    const data = await response.json();
    return data.messages || [];
  } catch {
    return [];
  }
}

export const whatsappService = {
  sendWhatsApp,
  getLeadWhatsAppHistory,
};
