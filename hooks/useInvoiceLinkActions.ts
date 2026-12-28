/**
 * "Resend link" (email) and "Copy link" for an open CRM invoice. Both ask the server for the
 * Lifeline pay page link (POST /invoices/:id/resend), which also works for invoices made before
 * the pay page existed. 409 = the invoice is paid or void now; `onStale` lets the caller re-read it.
 */
import { useCallback, useRef, useState } from "react";
import { useToast } from "@/contexts/ToastContext";
import { ApiError } from "@/services/api";
import { invoicesApi } from "@/services/invoicesApi";
import { copyPendingText } from "@/utils/clipboard";

interface InvoiceRef {
  id: string;
  number: number;
}

export function useInvoiceLinkActions(onStale?: () => void) {
  const { success, error, info } = useToast();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const inFlight = useRef(false);

  const fail = useCallback(
    (e: unknown) => {
      error("Link not sent", e instanceof Error ? e.message : "Something went wrong.");
      if (e instanceof ApiError && e.status === 409) onStale?.();
    },
    [error, onStale],
  );

  const copyLink = useCallback(
    async (inv: InvoiceRef) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusyKey(`${inv.id}:copy`);
      const pending = invoicesApi.resend(inv.id, "copy").then((r) => r.url);
      try {
        const isCopied = await copyPendingText(pending);
        const url = await pending;
        if (isCopied) success("Link copied", `Pay link for invoice #${inv.number} is on your clipboard.`);
        else info("Pay link", url);
      } catch (e: unknown) {
        fail(e);
      } finally {
        inFlight.current = false;
        setBusyKey(null);
      }
    },
    [success, info, fail],
  );

  const resendEmail = useCallback(
    async (inv: InvoiceRef) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusyKey(`${inv.id}:email`);
      try {
        const res = await invoicesApi.resend(inv.id, "email");
        if (res.emailed) success(`Invoice #${inv.number} emailed`);
        else error("Email not sent", res.reason || "Use Copy link and send it another way.");
      } catch (e: unknown) {
        fail(e);
      } finally {
        inFlight.current = false;
        setBusyKey(null);
      }
    },
    [success, error, fail],
  );

  return { busyKey, copyLink, resendEmail };
}
