/**
 * /pay/thank-you?session_id=cs_… — where Stripe sends a guest after paying a CRM invoice.
 * Asks the server what happened to that Checkout session, then drops the session id from the
 * address. Never promises a staff call; the receipt comes by email.
 */
import { useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, Clock } from "lucide-react";
import { payPageApi, type PayStatus } from "@/services/payPageApi";
import PayLayout from "@/components/pay/PayLayout";
import PayProgramLine from "@/components/pay/PayProgramLine";
import { allDayCalendarUrl, formatUsd } from "@/utils/payPage";

/** Read once on the first render; the effect below then drops it from the address. */
function readSessionId(): string {
  const id = new URLSearchParams(window.location.search).get("session_id") ?? "";
  return /^cs_[A-Za-z0-9_]{1,250}$/.test(id) ? id : "";
}

const UNKNOWN: PayStatus = { state: "unknown" };

export default function PayThankYouPage() {
  const [sessionId] = useState(readSessionId);
  const [status, setStatus] = useState<PayStatus | null>(sessionId ? null : UNKNOWN);

  useEffect(() => {
    if (window.location.search) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    payPageApi
      .status(sessionId)
      .then((s) => {
        if (!cancelled) setStatus(s);
      })
      .catch((e: unknown) => {
        // 404 and every other failure read as "unknown": the guest still gets a calm thank-you.
        console.error("Pay status check failed:", e instanceof Error ? e.message : e);
        if (!cancelled) setStatus(UNKNOWN);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const calendarUrl =
    status?.state === "paid" && status.program?.name
      ? allDayCalendarUrl(status.program.name, status.program.startDate, status.program.endDate)
      : null;

  return (
    <PayLayout title="Thank you | Lifeline Wellness Institute">
      {!status && (
        <div className="space-y-4" aria-busy="true" aria-label="Checking your payment">
          <div className="mx-auto h-12 w-12 rounded-full bg-brand-primaryLight animate-pulse motion-reduce:animate-none" />
          <div className="h-6 rounded bg-brand-primaryLight animate-pulse motion-reduce:animate-none" />
        </div>
      )}

      {status?.state === "paid" && (
        <div className="space-y-5 text-center">
          <CheckCircle2 className="mx-auto h-14 w-14 text-brand-primary" aria-hidden />
          <h1 className="font-serif text-3xl font-semibold text-brand-text">
            {status.firstName ? `You're in, ${status.firstName}.` : "You're in."}
          </h1>
          {(typeof status.amountCents === "number" || typeof status.invoiceNumber === "number") && (
            <p className="text-lg text-brand-text">
              {typeof status.amountCents === "number" && <span className="font-semibold">{formatUsd(status.amountCents)} paid</span>}
              {typeof status.amountCents === "number" && typeof status.invoiceNumber === "number" && " · "}
              {typeof status.invoiceNumber === "number" && <span>Invoice #{status.invoiceNumber}</span>}
            </p>
          )}
          <div className="text-left">
            <PayProgramLine program={status.program} />
          </div>
          <p className="text-base text-brand-textLight">Check your email for your receipt.</p>
          {calendarUrl && (
            <a
              href={calendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 border-brand-primaryDark px-6 text-base font-semibold text-brand-primaryDark hover:bg-brand-primaryLight focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand-primaryDark"
            >
              <CalendarPlus className="h-5 w-5" aria-hidden /> Add to calendar
            </a>
          )}
        </div>
      )}

      {status?.state === "processing" && (
        <div className="space-y-4 text-center">
          <Clock className="mx-auto h-14 w-14 text-brand-secondary" aria-hidden />
          <h1 className="font-serif text-3xl font-semibold text-brand-text">Payment started</h1>
          <p className="text-base text-brand-text">
            Bank transfers take 3–5 business days to clear; we'll email you when it does.
          </p>
        </div>
      )}

      {(status?.state === "unpaid" || status?.state === "unknown") && (
        <div className="space-y-3 text-center">
          <h1 className="font-serif text-3xl font-semibold text-brand-text">Thank you</h1>
          <p className="text-base text-brand-text">Check your email, or contact us if you have questions.</p>
        </div>
      )}
    </PayLayout>
  );
}
