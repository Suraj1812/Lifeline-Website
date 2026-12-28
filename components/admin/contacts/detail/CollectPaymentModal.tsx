/**
 * CollectPaymentModal — take a payment from a CRM contact (Phase 1).
 *  • Send link: a catalog program link OR a trackable custom-amount Checkout Session,
 *    delivered via Copy / WhatsApp / Email.
 *  • Charge now: Stripe PaymentElement (card entered on-device; never touches our servers),
 *    with an optional consented "save this card" (banks consent for Phase-2 off-session charges).
 * Gated by the caller (payments.charge). Idempotency: one attemptId per attempt.
 */
import { useEffect, useMemo, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { X, Link2, CreditCard, Copy, MessageCircle, Mail, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import type { Lead } from "@/types/lead";
import { useToast } from "@/contexts/ToastContext";
import { sendWhatsApp } from "@/services/whatsappService";
import { paymentsCrmApi, type CatalogLink } from "@/services/paymentsCrmApi";
import { PAYMENT_STARTED } from "@/components/admin/contacts/detail/purchases/paymentLabels";

const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

const MANDATE_TEXT =
  "I authorize Lifeline Wellness Institute to securely store this card and charge it for future payments related to my program(s).";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead;
  onChanged: () => void;
}

function newAttemptId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `att-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  }
}

function dollarsToCents(v: string): number | null {
  const n = Number.parseFloat(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100);
}

const INPUT =
  "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500/50";

export default function CollectPaymentModal({ isOpen, onClose, lead, onChanged }: Props) {
  const { success, error } = useToast();
  const [tab, setTab] = useState<"link" | "charge">("link");

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Collect payment</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"><X className="w-5 h-5" /></button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-2 border-b border-gray-200 dark:border-dark-border">
          <button
            onClick={() => setTab("link")}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium ${tab === "link" ? "bg-green-500 text-white" : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"}`}
          >
            <Link2 className="w-4 h-4" /> Send link
          </button>
          <button
            onClick={() => setTab("charge")}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium ${tab === "charge" ? "bg-green-500 text-white" : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"}`}
          >
            <CreditCard className="w-4 h-4" /> Charge now
          </button>
        </div>

        <div className="p-4">
          {tab === "link" ? (
            <SendLinkPanel lead={lead} onChanged={onChanged} success={success} error={error} />
          ) : (
            <ChargeNowPanel lead={lead} onChanged={onChanged} onClose={onClose} success={success} error={error} />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Send link ────────────────────────────────────────────────────────────────────────────
function SendLinkPanel({
  lead,
  onChanged,
  success,
  error,
}: {
  lead: Lead;
  onChanged: () => void;
  success: (t: string, d?: string) => void;
  error: (t: string, d?: string) => void;
}) {
  const [source, setSource] = useState<"catalog" | "custom">("catalog");
  const [catalog, setCatalog] = useState<CatalogLink[]>([]);
  const [linkId, setLinkId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<null | "copy" | "whatsapp" | "email">(null);
  // Set when an email link was made but the email did not go: show why, with the link to copy.
  const [unsentLink, setUnsentLink] = useState<{ url: string; reason: string } | null>(null);

  const copyUnsent = (url: string) => {
    navigator.clipboard
      .writeText(url)
      .then(() => success("Link copied", "Paste it wherever you need."))
      .catch(() => error("Couldn't copy", "Select the link and copy it."));
  };

  useEffect(() => {
    paymentsCrmApi
      .listCatalog()
      .then((r) => {
        const active = (r.items || []).filter((i) => i.active !== false);
        setCatalog(active);
        if (active.length) setLinkId(active[0].id);
        else setSource("custom");
      })
      .catch(() => setSource("custom"));
  }, []);

  const send = async (channel: "copy" | "whatsapp" | "email") => {
    setBusy(channel);
    setUnsentLink(null);
    try {
      const amountCents = source === "custom" ? dollarsToCents(amount) : undefined;
      if (source === "custom" && amountCents == null) {
        error("Enter a valid amount");
        setBusy(null);
        return;
      }
      if (source === "catalog" && !linkId) {
        error("Pick a program link");
        setBusy(null);
        return;
      }
      if (channel === "whatsapp" && !lead.phone) {
        error("This contact has no phone number");
        setBusy(null);
        return;
      }
      if (channel === "email" && !lead.email) {
        error("This contact has no email address");
        setBusy(null);
        return;
      }
      const { url, emailed, reason } = await paymentsCrmApi.prepareLink({
        leadId: lead.id,
        attemptId: newAttemptId(),
        source,
        ...(source === "catalog" ? { linkId } : { amountCents: amountCents! }),
        note: note.trim() || undefined,
        channel,
      });

      if (channel === "copy") {
        await navigator.clipboard.writeText(url);
        success("Link copied", "Paste it wherever you need.");
      } else if (channel === "email") {
        if (emailed === false) setUnsentLink({ url, reason: reason || "" });
        else success("Emailed", `Payment link sent to ${lead.email}.`);
      } else {
        // WhatsApp: reuse the existing sender (handles the 24h window / approved template).
        const msg = `${note.trim() ? note.trim() + "\n\n" : ""}Here's your secure payment link: ${url}`;
        const r = await sendWhatsApp({ phone: lead.phone!, leadId: lead.id, freeformMessage: msg });
        if (r.fallbackToWaMe) {
          window.open(`https://wa.me/${lead.phone!.replace(/[^\d]/g, "")}?text=${encodeURIComponent(msg)}`, "_blank");
          success("Opening WhatsApp", "Finish sending in the WhatsApp tab.");
        } else if (r.success) {
          success("Sent on WhatsApp");
        } else {
          error("WhatsApp send failed", r.error || "The contact may be outside the 24h window — use Email or Copy, or approve a payment-link template.");
        }
      }
      onChanged();
    } catch (e) {
      error("Couldn't create the link", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setSource("catalog")}
          className={`flex-1 py-2 rounded-lg text-sm font-medium border ${source === "catalog" ? "border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400" : "border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-300"}`}
        >
          Program link
        </button>
        <button
          onClick={() => setSource("custom")}
          className={`flex-1 py-2 rounded-lg text-sm font-medium border ${source === "custom" ? "border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400" : "border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-300"}`}
        >
          Custom amount
        </button>
      </div>

      {source === "catalog" ? (
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Program</label>
          {catalog.length ? (
            <select className={INPUT} value={linkId} onChange={(e) => setLinkId(e.target.value)}>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>{c.label}{c.amountCents ? ` — $${(c.amountCents / 100).toFixed(2)}` : ""}</option>
              ))}
            </select>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">No program links yet. Add them under Admin → Payment Links, or use a custom amount.</p>
          )}
        </div>
      ) : (
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Amount (USD)</label>
          <input className={INPUT} inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Note (optional)</label>
        <input className={INPUT} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Program deposit" />
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1">
        {([
          ["copy", Copy, "Copy"],
          ["whatsapp", MessageCircle, "WhatsApp"],
          ["email", Mail, "Email"],
        ] as const).map(([ch, Icon, label]) => (
          <button
            key={ch}
            onClick={() => send(ch)}
            disabled={busy !== null}
            className="inline-flex flex-col items-center gap-1 py-3 rounded-lg border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary disabled:opacity-60"
          >
            {busy === ch ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon className="w-5 h-5" />}
            <span className="text-xs font-medium">{label}</span>
          </button>
        ))}
      </div>

      {unsentLink && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20 p-3 space-y-2 text-sm text-amber-900 dark:text-amber-200">
          <p>Link made. Email not sent: {unsentLink.reason.trim().replace(/\.+$/, "") || "the email service did not accept it"}.</p>
          <div className="flex gap-2">
            <input readOnly value={unsentLink.url} aria-label="Payment link" className={`${INPUT} text-xs`} onFocus={(e) => e.currentTarget.select()} />
            <button
              type="button"
              onClick={() => copyUnsent(unsentLink.url)}
              className="inline-flex items-center gap-1 px-3 rounded-lg text-sm font-semibold bg-green-500 text-white hover:bg-green-600"
            >
              <Copy className="w-4 h-4" /> Copy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Charge now ───────────────────────────────────────────────────────────────────────────
function ChargeNowPanel({
  lead,
  onChanged,
  onClose,
  success,
  error,
}: {
  lead: Lead;
  onChanged: () => void;
  onClose: () => void;
  success: (t: string, d?: string) => void;
  error: (t: string, d?: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saveCard, setSaveCard] = useState(false);
  const [repAttested, setRepAttested] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [amountCents, setAmountCents] = useState<number>(0);
  const [attemptId, setAttemptId] = useState("");
  const [paymentIntentId, setPaymentIntentId] = useState("");
  const [starting, setStarting] = useState(false);

  const startCharge = async () => {
    const cents = dollarsToCents(amount);
    if (cents == null) {
      error("Enter a valid amount");
      return;
    }
    if (saveCard && !repAttested) {
      error("Confirm consent to save the card");
      return;
    }
    setStarting(true);
    try {
      const id = newAttemptId();
      const { clientSecret: cs, paymentIntentId: piId } = await paymentsCrmApi.createIntent({
        leadId: lead.id,
        attemptId: id,
        amountCents: cents,
        note: note.trim() || undefined,
        saveCard,
        ...(saveCard ? { consent: { agreed: true, mandateText: MANDATE_TEXT, consentedBy: "rep" as const } } : {}),
      });
      setAmountCents(cents);
      setAttemptId(id);
      setPaymentIntentId(piId);
      setClientSecret(cs);
    } catch (e) {
      error("Couldn't start the charge", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setStarting(false);
    }
  };

  if (!stripePromise) {
    return <p className="text-sm text-amber-600 dark:text-amber-400 flex items-center gap-2"><AlertCircle className="w-4 h-4" /> Card charging isn't configured (missing Stripe key).</p>;
  }

  if (clientSecret) {
    return (
      <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: "stripe" } }}>
        <CardForm
          amountCents={amountCents}
          attemptId={attemptId}
          paymentIntentId={paymentIntentId}
          onDone={(isProcessing) => {
            if (isProcessing) success(PAYMENT_STARTED.title, PAYMENT_STARTED.body);
            else success("Payment successful", `Charged $${(amountCents / 100).toFixed(2)}.`);
            onChanged();
            onClose();
          }}
          onError={(m) => error("Charge failed", m)}
          onBack={() => setClientSecret(null)}
        />
      </Elements>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Amount (USD)</label>
        <input className={INPUT} inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Note (optional)</label>
        <input className={INPUT} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Program deposit" />
      </div>

      <label className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
        <input type="checkbox" className="mt-1" checked={saveCard} onChange={(e) => { setSaveCard(e.target.checked); if (!e.target.checked) setRepAttested(false); }} />
        <span>Save this card for future charges</span>
      </label>
      {saveCard && (
        <div className="pl-6 space-y-2 text-xs text-gray-500 dark:text-gray-400">
          <p className="italic">"{MANDATE_TEXT}"</p>
          <label className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
            <input type="checkbox" className="mt-0.5" checked={repAttested} onChange={(e) => setRepAttested(e.target.checked)} />
            <span>The customer has agreed to the above (verbal consent for phone orders).</span>
          </label>
        </div>
      )}

      <button
        onClick={startCharge}
        disabled={starting}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg font-semibold text-sm bg-green-500 text-white hover:bg-green-600 disabled:opacity-60"
      >
        {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
        Continue to card
      </button>
    </div>
  );
}

function CardForm({ amountCents, attemptId, paymentIntentId, onDone, onError, onBack }: { amountCents: number; attemptId: string; paymentIntentId: string; onDone: (isProcessing: boolean) => void; onError: (m: string) => void; onBack: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);

  const pay = async () => {
    if (!stripe || !elements || submitting) return;
    setSubmitting(true);
    try {
      const { error: err, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: window.location.href },
        redirect: "if_required",
      });
      if (err) {
        onError(err.message || "The card was declined.");
        setSubmitting(false);
        return;
      }
      if (paymentIntent && (paymentIntent.status === "succeeded" || paymentIntent.status === "processing")) {
        // Flip the ledger row + capture card details immediately (webhook is the backup).
        // "processing" (a bank debit that has not cleared) is not a failure.
        let isProcessing = paymentIntent.status === "processing";
        try {
          const confirmed = await paymentsCrmApi.confirm({ attemptId, paymentIntentId });
          if (confirmed.status === "processing") isProcessing = true;
        } catch {
          /* non-fatal — the webhook will reconcile */
        }
        onDone(isProcessing);
      } else {
        onError("Payment did not complete. Please try again.");
        setSubmitting(false);
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : "Payment failed.");
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <PaymentElement />
      <div className="flex gap-2">
        <button onClick={onBack} disabled={submitting} className="px-4 py-2.5 rounded-lg text-sm font-medium border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 disabled:opacity-60">Back</button>
        <button
          onClick={pay}
          disabled={submitting || !stripe}
          className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg font-semibold text-sm bg-green-500 text-white hover:bg-green-600 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
          Charge ${(amountCents / 100).toFixed(2)}
        </button>
      </div>
    </div>
  );
}
