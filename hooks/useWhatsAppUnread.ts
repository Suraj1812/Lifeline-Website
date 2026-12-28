/**
 * useWhatsAppUnread — live total of unread WhatsApp messages across all conversations.
 *
 * Subscribes to the inbox via `subscribeUnreadTotal` and cleans up on unmount.
 * Returns 0 until the first snapshot arrives (and whenever Firestore is unavailable).
 */
import { useEffect, useState } from "react";
import { subscribeUnreadTotal } from "@/services/firestoreWhatsApp";

export default function useWhatsAppUnread(): number {
  const [unread, setUnread] = useState<number>(0);

  useEffect(() => {
    const unsubscribe = subscribeUnreadTotal(setUnread);
    return () => unsubscribe();
  }, []);

  return unread;
}
