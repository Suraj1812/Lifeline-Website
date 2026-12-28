/**
 * Data layer for the WhatsApp two-way inbox (CRM).
 *
 * Two Firestore collections back the inbox:
 *   - COLLECTIONS.whatsappConversations : one doc per contact (doc id = E.164 wa_id)
 *   - COLLECTIONS.whatsappMessages      : one doc per message (both directions)
 *
 * Message `body` and conversation `lastMessageText` are stored ENCRYPTED at rest
 * (same deterministic AES as lead PHI) and decrypted here on read. Sending is
 * delegated to the backend via `sendWhatsApp` (it enforces the 24h customer-service
 * window + approved-template rules).
 */
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { db } from "@/services/firebase";
import { COLLECTIONS } from "@/services/collectionNames";
import { EncryptionHandler } from "@/services/encryption";
import { sendWhatsApp } from "@/services/whatsappService";
import type {
  WhatsAppConversation,
  WhatsAppConversationStatus,
  WhatsAppDirection,
  WhatsAppMessage,
  WhatsAppMessageStatus,
  WhatsAppMessageType,
} from "@/types/whatsapp";

/** Firestore Timestamp-like shape (has a toDate()). */
type TimestampLike = { toDate?: () => Date };

/**
 * Convert a Firestore Timestamp (or pre-stored ISO string) to an ISO 8601 string.
 * Returns '' when the value is neither a Timestamp nor a string.
 */
function toIso(value: unknown): string {
  const iso = (value as TimestampLike | null | undefined)?.toDate?.()?.toISOString?.();
  if (iso) return iso;
  return typeof value === "string" ? value : "";
}

/** Like toIso, but preserves null (used for the nullable cswExpiresAt field). */
function toIsoOrNull(value: unknown): string | null {
  const iso = (value as TimestampLike | null | undefined)?.toDate?.()?.toISOString?.();
  if (iso) return iso;
  return typeof value === "string" ? value : null;
}

/**
 * Decrypt a PHI field; fall back to the raw value if decryption is a no-op or fails.
 * decryptPHIText already returns plaintext unchanged, so this is always safe.
 */
function safeDecrypt(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  try {
    return EncryptionHandler.decryptPHIText(value) || value;
  } catch {
    return value;
  }
}

/** Map a conversation doc to WhatsAppConversation (lastMessageText decrypted). */
function docToConversation(snap: QueryDocumentSnapshot<DocumentData>): WhatsAppConversation {
  const data = snap.data();
  return {
    id: snap.id,
    leadId: (data.leadId as string | null | undefined) ?? null,
    phone: (data.phone as string | undefined) ?? snap.id,
    displayName: (data.displayName as string | undefined) ?? "",
    lastMessageText: safeDecrypt(data.lastMessageText),
    lastMessageAt: toIso(data.lastMessageAt),
    lastDirection: (data.lastDirection as WhatsAppDirection | undefined) ?? "inbound",
    unreadCount: typeof data.unreadCount === "number" ? data.unreadCount : 0,
    cswExpiresAt: toIsoOrNull(data.cswExpiresAt),
    assignedTo: (data.assignedTo as string | null | undefined) ?? null,
    assignedToName: (data.assignedToName as string | null | undefined) ?? null,
    status: (data.status as WhatsAppConversationStatus | undefined) ?? "open",
    botPaused: data.botPaused === true,
    needsHuman: data.needsHuman === true,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

/** Map a message doc to WhatsAppMessage (body decrypted). */
function docToMessage(snap: QueryDocumentSnapshot<DocumentData>): WhatsAppMessage {
  const data = snap.data();
  return {
    id: snap.id,
    conversationId: (data.conversationId as string | undefined) ?? "",
    leadId: (data.leadId as string | null | undefined) ?? null,
    phone: (data.phone as string | undefined) ?? "",
    direction: (data.direction as WhatsAppDirection | undefined) ?? "inbound",
    type: (data.type as WhatsAppMessageType | undefined) ?? "text",
    body: safeDecrypt(data.body),
    templateName: (data.templateName as string | null | undefined) ?? null,
    wamid: (data.wamid as string | null | undefined) ?? null,
    status: (data.status as WhatsAppMessageStatus | undefined) ?? "sent",
    statusEvents: data.statusEvents as Record<string, string> | undefined,
    error: (data.error as string | null | undefined) ?? null,
    createdAt: toIso(data.createdAt),
    createdBy: (data.createdBy as string | null | undefined) ?? null,
  };
}

/**
 * Subscribe to the inbox conversation list (most recent first, capped at 200).
 * Returns the onSnapshot unsubscribe fn; a no-op when Firestore is unavailable.
 */
export function subscribeConversations(
  cb: (convs: WhatsAppConversation[]) => void
): () => void {
  if (!db) return () => {};
  const q = query(
    collection(db, COLLECTIONS.whatsappConversations),
    orderBy("lastMessageAt", "desc"),
    limit(200)
  );
  return onSnapshot(
    q,
    (snapshot) => cb(snapshot.docs.map(docToConversation)),
    (error) => {
      console.error("subscribeConversations error:", error);
      cb([]);
    }
  );
}

/**
 * Subscribe to all messages in a conversation, oldest first.
 * Returns the onSnapshot unsubscribe fn; a no-op when Firestore is unavailable.
 */
export function subscribeMessages(
  conversationId: string,
  cb: (msgs: WhatsAppMessage[]) => void
): () => void {
  if (!db || !conversationId) return () => {};
  const q = query(
    collection(db, COLLECTIONS.whatsappMessages),
    where("conversationId", "==", conversationId),
    orderBy("createdAt", "asc")
  );
  return onSnapshot(
    q,
    (snapshot) => cb(snapshot.docs.map(docToMessage)),
    (error) => {
      console.error("subscribeMessages error:", error);
      cb([]);
    }
  );
}

/**
 * Subscribe to the total unread count across all conversations.
 * Returns the onSnapshot unsubscribe fn; a no-op when Firestore is unavailable.
 */
export function subscribeUnreadTotal(cb: (total: number) => void): () => void {
  if (!db) return () => {};
  const q = query(collection(db, COLLECTIONS.whatsappConversations));
  return onSnapshot(
    q,
    (snapshot) => {
      const total = snapshot.docs.reduce((sum, d) => {
        const n = d.data().unreadCount;
        return sum + (typeof n === "number" ? n : 0);
      }, 0);
      cb(total);
    },
    (error) => {
      console.error("subscribeUnreadTotal error:", error);
      cb(0);
    }
  );
}

/** Mark a conversation as read by zeroing its unreadCount. */
export async function markConversationRead(conversationId: string): Promise<void> {
  if (!db || !conversationId) return;
  try {
    await updateDoc(doc(db, COLLECTIONS.whatsappConversations, conversationId), {
      unreadCount: 0,
    });
  } catch (e) {
    // The contact-detail WhatsApp tab opens for any contact with a phone, even one that
    // has never messaged — so the conversation doc may not exist yet. Ignore not-found;
    // surface anything else.
    if ((e as { code?: string })?.code !== "not-found") {
      console.error("markConversationRead error:", e);
    }
  }
}

/**
 * Send a WhatsApp message. Pass `freeformMessage` for a free-form reply (only valid
 * inside the 24h window) or `templateId` + `parameters` for an approved template.
 * The backend enforces the window + template rules.
 */
export function sendMessage(params: {
  phone: string;
  leadId?: string | null;
  templateId?: string;
  parameters?: Record<string, string>;
  freeformMessage?: string;
}): ReturnType<typeof sendWhatsApp> {
  return sendWhatsApp({
    phone: params.phone,
    leadId: params.leadId ?? "",
    templateId: params.templateId,
    parameters: params.parameters,
    freeformMessage: params.freeformMessage,
  });
}
