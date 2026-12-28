/**
 * CardModal — Ontraport "New / View / Edit credit card" modal for a CRM contact.
 *  • new  — vault a card via a Stripe SetupIntent (PaymentElement + billing address form),
 *           optionally mark it as the default for off-session charges.
 *  • view — read-only summary of a saved card (billing + card info) with Set-default / Remove.
 *  • edit — edit the billing address on a saved card.
 * Card numbers never touch our servers — Stripe Elements collects them on-device.
 */
import { useEffect, useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { X, Loader2, CreditCard, Trash2, Star, Pencil, AlertCircle } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { paymentsCrmApi, type CardOnFile, type CardBilling } from "@/services/paymentsCrmApi";

const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

const FIELD =
  "w-full px-3 py-2 rounded border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--on-blue)]/40";
const LABEL = "block text-xs font-medium text-[var(--on-text-muted)] mb-1";
const HEADING = "text-xs font-semibold tracking-wide text-[var(--on-header-text)] uppercase mb-3";

type Mode = "new" | "view" | "edit";

interface Props {
  mode: Mode;
  leadId: string;
  card?: CardOnFile;
  onClose: () => void;
  onChanged: () => void;
}

/** Split a stored full name into first + remaining for the billing form. */
function splitName(name?: string): { first: string; last: string } {
  const trimmed = (name || "").trim();
  if (!trimmed) return { first: "", last: "" };
  const idx = trimmed.indexOf(" ");
  if (idx === -1) return { first: trimmed, last: "" };
  return { first: trimmed.slice(0, idx), last: trimmed.slice(idx + 1) };
}

export default function CardModal({ mode: initialMode, leadId, card, onClose, onChanged }: Props) {
  const [mode, setMode] = useState<Mode>(initialMode);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-[var(--on-surface)] rounded max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[var(--on-text)] flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[var(--on-text-muted)]" />
            {mode === "new" ? "New credit card" : mode === "edit" ? "Edit credit card" : "View credit card"}
          </h2>
          <button type="button" onClick={onClose} className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === "new" ? (
          <NewCardPanel leadId={leadId} onClose={onClose} onChanged={onChanged} />
        ) : mode === "edit" && card ? (
          <EditCardPanel card={card} onClose={onClose} onChanged={onChanged} />
        ) : card ? (
          <ViewCardPanel
            card={card}
            leadId={leadId}
            onEdit={() => setMode("edit")}
            onClose={onClose}
            onChanged={onChanged}
          />
        ) : null}
      </div>
    </div>
  );
}

// ── New (vault a card) ───────────────────────────────────────────────────────────────────
function NewCardPanel({ leadId, onClose, onChanged }: { leadId: string; onClose: () => void; onChanged: () => void }) {
  const { error } = useToast();
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    paymentsCrmApi
      .setupIntent(leadId)
      .then((r) => {
        if (!cancelled) setClientSecret(r.clientSecret);
      })
      .catch((e: unknown) => {
        if (!cancelled) error("Couldn't start card setup", e instanceof Error ? e.message : "Please try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [leadId, error]);

  if (!stripePromise) {
    return (
      <p className="text-sm text-amber-600 dark:text-amber-400 flex items-center gap-2">
        <AlertCircle className="w-4 h-4" /> Card vaulting isn't configured (missing Stripe key).
      </p>
    );
  }

  if (loading || !clientSecret) {
    return (
      <div className="flex items-center justify-center py-10 text-[var(--on-text-muted)]">
        <Loader2 className="w-5 h-5 animate-spin" />
      </div>
    );
  }

  return (
    <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: "stripe" } }}>
      <NewCardForm leadId={leadId} onClose={onClose} onChanged={onChanged} />
    </Elements>
  );
}

function NewCardForm({ leadId, onClose, onChanged }: { leadId: string; onClose: () => void; onChanged: () => void }) {
  const { success, error } = useToast();
  const stripe = useStripe();
  const elements = useElements();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");
  const [country, setCountry] = useState("US");
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!stripe || !elements || saving) return;
    setSaving(true);
    try {
      const name = `${firstName} ${lastName}`.trim();
      const { error: err, setupIntent } = await stripe.confirmSetup({
        elements,
        confirmParams: {
          payment_method_data: {
            billing_details: {
              name: name || undefined,
              address: {
                line1: line1 || undefined,
                line2: line2 || undefined,
                city: city || undefined,
                state: state || undefined,
                postal_code: zip || undefined,
                country: country || undefined,
              },
            },
          },
          return_url: window.location.href,
        },
        redirect: "if_required",
      });

      if (err) {
        error("Couldn't save the card", err.message || "The card was declined.");
        setSaving(false);
        return;
      }

      const pmId = typeof setupIntent?.payment_method === "string" ? setupIntent.payment_method : setupIntent?.payment_method?.id;
      if (isDefault && pmId) {
        try {
          await paymentsCrmApi.setDefaultCard(leadId, pmId);
        } catch {
          /* non-fatal — card is still saved, just not defaulted */
        }
      }
      success("Card saved");
      onChanged();
      onClose();
    } catch (e: unknown) {
      error("Couldn't save the card", e instanceof Error ? e.message : "Please try again.");
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Billing address */}
        <div>
          <h3 className={HEADING}>Billing address</h3>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Billing first name</label>
                <input className={FIELD} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </div>
              <div>
                <label className={LABEL}>Billing last name</label>
                <input className={FIELD} value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </div>
            </div>
            <div>
              <label className={LABEL}>Billing address</label>
              <input className={FIELD} value={line1} onChange={(e) => setLine1(e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Billing address 2</label>
              <input className={FIELD} value={line2} onChange={(e) => setLine2(e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Billing city</label>
              <input className={FIELD} value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Billing state</label>
                <input className={FIELD} value={state} onChange={(e) => setState(e.target.value)} />
              </div>
              <div>
                <label className={LABEL}>Billing zip</label>
                <input className={FIELD} value={zip} onChange={(e) => setZip(e.target.value)} />
              </div>
            </div>
            <div>
              <label className={LABEL}>Billing country</label>
              <input className={FIELD} value={country} onChange={(e) => setCountry(e.target.value)} />
            </div>
          </div>
        </div>

        {/* Card information */}
        <div>
          <h3 className={HEADING}>Card information</h3>
          <label className="flex items-center gap-2 text-sm text-[var(--on-text)] mb-3">
            <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
            <span>Set as default card</span>
          </label>
          <PaymentElement />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-[var(--on-border)]">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="px-4 py-2 rounded text-sm font-medium border border-[var(--on-border)] text-[var(--on-text)] hover:bg-[var(--on-row-hover)] disabled:opacity-60"
        >
          CANCEL
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving || !stripe}
          className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-semibold text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          SAVE
        </button>
      </div>
    </div>
  );
}

// ── View (read-only) ─────────────────────────────────────────────────────────────────────
function ViewCardPanel({
  card,
  leadId,
  onEdit,
  onClose,
  onChanged,
}: {
  card: CardOnFile;
  leadId: string;
  onEdit: () => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { success, error } = useToast();
  const [busy, setBusy] = useState<null | "default" | "remove">(null);
  const b = card.billing || {};

  const setDefault = async () => {
    setBusy("default");
    try {
      await paymentsCrmApi.setDefaultCard(leadId, card.id);
      success("Default card updated");
      onChanged();
      onClose();
    } catch (e: unknown) {
      error("Couldn't set default", e instanceof Error ? e.message : "Please try again.");
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!window.confirm("Remove this saved card? This can't be undone.")) return;
    setBusy("remove");
    try {
      await paymentsCrmApi.deleteCard(card.id);
      success("Card removed");
      onChanged();
      onClose();
    } catch (e: unknown) {
      error("Couldn't remove the card", e instanceof Error ? e.message : "Please try again.");
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className={HEADING}>Billing address</h3>
          <dl className="space-y-2 text-sm">
            <Row label="Name" value={b.name} />
            <Row label="Address" value={b.line1} />
            <Row label="Address 2" value={b.line2} />
            <Row label="City" value={b.city} />
            <Row label="State" value={b.state} />
            <Row label="Zip" value={b.postalCode} />
            <Row label="Country" value={b.country} />
          </dl>
        </div>
        <div>
          <h3 className={HEADING}>Card information</h3>
          <dl className="space-y-2 text-sm">
            <Row label="Status" value={card.isDefault ? "Active (Default)" : "Active"} />
            <Row label="Credit card number (Last 4)" value={`••${card.last4}`} />
            <Row label="Card type" value={card.brand} />
            <Row label="Exp Month" value={String(card.expMonth)} />
            <Row label="Exp Year" value={String(card.expYear)} />
          </dl>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--on-border)]">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded text-sm font-medium border border-[var(--on-border)] text-[var(--on-text)] hover:bg-[var(--on-row-hover)]"
        >
          CLOSE
        </button>
        {!card.isDefault && (
          <button
            type="button"
            onClick={setDefault}
            disabled={busy !== null}
            className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-medium border border-[var(--on-border)] text-[var(--on-text)] hover:bg-[var(--on-row-hover)] disabled:opacity-60"
          >
            {busy === "default" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Star className="w-4 h-4" />}
            Set default
          </button>
        )}
        <button
          type="button"
          onClick={remove}
          disabled={busy !== null}
          className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-medium border border-[var(--on-border)] text-red-600 dark:text-red-400 hover:bg-[var(--on-row-hover)] disabled:opacity-60"
        >
          {busy === "remove" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
          Remove
        </button>
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-semibold text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)]"
        >
          <Pencil className="w-4 h-4" />
          EDIT
        </button>
      </div>
    </div>
  );
}

// ── Edit (billing address only) ──────────────────────────────────────────────────────────
function EditCardPanel({ card, onClose, onChanged }: { card: CardOnFile; onClose: () => void; onChanged: () => void }) {
  const { success, error } = useToast();
  const initial = splitName(card.billing?.name);
  const [firstName, setFirstName] = useState(initial.first);
  const [lastName, setLastName] = useState(initial.last);
  const [line1, setLine1] = useState(card.billing?.line1 || "");
  const [line2, setLine2] = useState(card.billing?.line2 || "");
  const [city, setCity] = useState(card.billing?.city || "");
  const [state, setState] = useState(card.billing?.state || "");
  const [zip, setZip] = useState(card.billing?.postalCode || "");
  const [country, setCountry] = useState(card.billing?.country || "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const name = `${firstName} ${lastName}`.trim();
      const billing: CardBilling = {
        name: name || undefined,
        line1: line1 || undefined,
        line2: line2 || undefined,
        city: city || undefined,
        state: state || undefined,
        postalCode: zip || undefined,
        country: country || undefined,
      };
      await paymentsCrmApi.updateCard(card.id, billing);
      success("Billing address updated");
      onChanged();
      onClose();
    } catch (e: unknown) {
      error("Couldn't update the card", e instanceof Error ? e.message : "Please try again.");
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className={HEADING}>Billing address</h3>
        <div className="space-y-3 max-w-md">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Billing first name</label>
              <input className={FIELD} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Billing last name</label>
              <input className={FIELD} value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={LABEL}>Billing address</label>
            <input className={FIELD} value={line1} onChange={(e) => setLine1(e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Billing address 2</label>
            <input className={FIELD} value={line2} onChange={(e) => setLine2(e.target.value)} />
          </div>
          <div>
            <label className={LABEL}>Billing city</label>
            <input className={FIELD} value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={LABEL}>Billing state</label>
              <input className={FIELD} value={state} onChange={(e) => setState(e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Billing zip</label>
              <input className={FIELD} value={zip} onChange={(e) => setZip(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={LABEL}>Billing country</label>
            <input className={FIELD} value={country} onChange={(e) => setCountry(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2 border-t border-[var(--on-border)]">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className="px-4 py-2 rounded text-sm font-medium border border-[var(--on-border)] text-[var(--on-text)] hover:bg-[var(--on-row-hover)] disabled:opacity-60"
        >
          CANCEL
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 rounded text-sm font-semibold text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
          SAVE
        </button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-[var(--on-text-muted)]">{label}</dt>
      <dd className="text-[var(--on-text)] text-right">{value && value.trim() ? value : "—"}</dd>
    </div>
  );
}
