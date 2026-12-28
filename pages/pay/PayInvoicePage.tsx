/**
 * /pay/i/:token — the Lifeline-branded page behind the link in a CRM invoice email. The link never
 * dies: each "Pay securely" click asks the server for a fresh Stripe Checkout session. Shows the
 * invoice, or its paid / clearing / void state. No sign-in, no trackers (see PayLayout).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2, Lock } from "lucide-react";
import { ApiError } from "@/services/api";
import { payPageApi, type PayInvoice, type PayInvoiceStatus } from "@/services/payPageApi";
import PayLayout from "@/components/pay/PayLayout";
import PayInvoiceSummary from "@/components/pay/PayInvoiceSummary";
import PayProgramLine from "@/components/pay/PayProgramLine";

type Phase =
  | { kind: "loading" }
  | { kind: "ready"; invoice: PayInvoice }
  | { kind: "missing" }
  | { kind: "error"; message: string };

const TOO_MANY = "Too many tries in a short time. Please wait a minute, then try again.";
const LOAD_FAILED = "We couldn't load your invoice. Please check your connection and try again.";
const PAY_FAILED = "We couldn't open the payment page. No payment was taken. Please try again, or contact us below.";
const PAY_GONE = "We can't find this invoice any more. Please contact us below.";

const STATUS_NOTE: Record<Exclude<PayInvoiceStatus, "open">, string> = {
  paid: "This invoice is already paid. Thank you!",
  processing: "Your payment is on its way (bank transfers take 3–5 business days). No need to pay again.",
  void: "This invoice is no longer valid.",
};

const isPayStatus = (v: unknown): v is PayInvoiceStatus =>
  v === "open" || v === "processing" || v === "paid" || v === "void";

const statusOf = (e: unknown): number => (e instanceof ApiError ? e.status : 0);

async function readInvoice(token: string): Promise<Phase> {
  if (!token) return { kind: "missing" };
  try {
    const { invoice } = await payPageApi.invoice(token);
    return { kind: "ready", invoice };
  } catch (e: unknown) {
    const status = statusOf(e);
    if (status === 404) return { kind: "missing" };
    return { kind: "error", message: status === 429 ? TOO_MANY : LOAD_FAILED };
  }
}

/** The 409 body names the invoice's real state; use it if a re-read still says "open". */
function conflictStatus(e: unknown): PayInvoiceStatus | null {
  if (!(e instanceof ApiError) || e.status !== 409) return null;
  const data: unknown = e.data;
  const status = data && typeof data === "object" && "status" in data ? data.status : null;
  return isPayStatus(status) ? status : null;
}

export default function PayInvoicePage() {
  const { token = "" } = useParams<{ token: string }>();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [isStarting, setIsStarting] = useState(false);
  const [payError, setPayError] = useState("");
  const startingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    void readInvoice(token).then((next) => {
      if (!cancelled) setPhase(next);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Back from Stripe via the back button restores this page from cache: free the button and re-read the state.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      startingRef.current = false;
      setIsStarting(false);
      void readInvoice(token).then(setPhase);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [token]);

  const retry = useCallback(() => {
    setPhase({ kind: "loading" });
    void readInvoice(token).then(setPhase);
  }, [token]);

  const pay = useCallback(async () => {
    if (startingRef.current) return;
    startingRef.current = true;
    setIsStarting(true);
    setPayError("");
    try {
      const { url } = await payPageApi.startCheckout(token);
      if (!/^https:\/\//.test(url)) throw new Error("Checkout link is not https");
      window.location.assign(url); // The button stays busy while the browser leaves for Stripe.
    } catch (e: unknown) {
      startingRef.current = false;
      setIsStarting(false);
      const status = statusOf(e);
      if (status === 409) {
        const real = conflictStatus(e);
        const next = await readInvoice(token);
        if (next.kind === "ready" && next.invoice.status === "open" && real && real !== "open") {
          setPhase({ kind: "ready", invoice: { ...next.invoice, status: real } });
        } else {
          setPhase(next);
        }
        return;
      }
      setPayError(status === 429 ? TOO_MANY : status === 404 ? PAY_GONE : PAY_FAILED);
    }
  }, [token]);

  return (
    <PayLayout title="Your invoice | Lifeline Wellness Institute">
      {phase.kind === "loading" && (
        <div className="space-y-4" aria-busy="true" aria-label="Loading your invoice">
          <div className="h-6 w-1/2 rounded bg-brand-primaryLight animate-pulse motion-reduce:animate-none" />
          <div className="h-24 rounded-xl bg-brand-primaryLight animate-pulse motion-reduce:animate-none" />
          <div className="h-12 rounded-full bg-brand-primaryLight animate-pulse motion-reduce:animate-none" />
        </div>
      )}

      {phase.kind === "missing" && (
        <div className="space-y-2 text-center">
          <h1 className="font-serif text-2xl font-semibold">We can't find this invoice</h1>
          <p className="text-base text-brand-textLight">Please check the link in your email, or contact us below.</p>
        </div>
      )}

      {phase.kind === "error" && (
        <div className="space-y-4 text-center">
          <p role="alert" className="text-base text-red-800">{phase.message}</p>
          <button
            type="button"
            onClick={retry}
            className="min-h-[48px] rounded-full border-2 border-brand-primaryDark px-6 text-base font-semibold text-brand-primaryDark hover:bg-brand-primaryLight focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand-primaryDark"
          >
            Try again
          </button>
        </div>
      )}

      {phase.kind === "ready" && (
        <div className="space-y-5">
          <div>
            <p className="text-lg text-brand-text">{phase.invoice.firstName ? `Hi ${phase.invoice.firstName},` : "Hello,"}</p>
            <h1 className="font-serif text-2xl font-semibold text-brand-text">Invoice #{phase.invoice.number}</h1>
          </div>

          {phase.invoice.status !== "open" && (
            <p
              role="status"
              className={`rounded-xl px-4 py-3 text-base font-semibold ${
                phase.invoice.status === "void" ? "bg-gray-100 text-gray-800" : "bg-brand-primaryLight text-brand-primaryDark"
              }`}
            >
              {STATUS_NOTE[phase.invoice.status]}
            </p>
          )}

          {phase.invoice.status !== "void" && (
            <>
              <PayProgramLine program={phase.invoice.program} />
              <PayInvoiceSummary invoice={phase.invoice} />
            </>
          )}

          {phase.invoice.note && phase.invoice.status === "open" && (
            <p className="whitespace-pre-line break-words border-l-4 border-brand-secondary bg-brand-bg py-2 pl-4 pr-2 text-base text-brand-text">
              {phase.invoice.note}
            </p>
          )}

          {phase.invoice.status === "open" && (
            <div>
              <button
                type="button"
                onClick={() => void pay()}
                disabled={isStarting}
                aria-busy={isStarting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-brand-primaryDark px-6 text-lg font-semibold text-white shadow-sm hover:bg-[#185645] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand-primaryDark disabled:cursor-wait disabled:opacity-80"
              >
                {isStarting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden /> Opening secure checkout…
                  </>
                ) : (
                  <>
                    <Lock className="h-5 w-5" aria-hidden /> Pay securely
                  </>
                )}
              </button>
              <p className="mt-3 text-center text-base text-brand-textLight">
                Card, bank transfer and pay-later options on the next page, by Stripe.
              </p>
              {payError && (
                <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-800">
                  {payError}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </PayLayout>
  );
}
