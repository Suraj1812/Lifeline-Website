/** Ontraport-style full-page "Send Invoice" builder — line items + charge/send. */
import { useEffect, useMemo, useState, useCallback } from "react";
import { ArrowLeft, Plus, Search, Trash2, X } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { invoicesApi, type CreateInvoiceItem } from "@/services/invoicesApi";
import { paymentsCrmApi, type CardOnFile } from "@/services/paymentsCrmApi";
import { firestoreProductsApi } from "@/services/firestoreProducts";
import { firestoreProgramsApi } from "@/services/firestorePrograms";
import type { Lead } from "@/types/lead";
import InvoiceProgramPicker, { type ProgramChoice } from "@/components/admin/contacts/detail/purchases/InvoiceProgramPicker";
import InvoiceSentNotice from "@/components/admin/contacts/detail/purchases/InvoiceSentNotice";
import { PAYMENT_STARTED, POSSIBLE_DUPLICATE } from "@/components/admin/contacts/detail/purchases/paymentLabels";

interface Props {
  lead: Lead;
  onClose: () => void;
  onSubmitted: () => void;
}

/** A normalized catalog entry (product or program) for the "Add Product" picker. */
interface CatalogEntry {
  label: string;
  unitAmountCents: number;
  productId?: string;
  programId?: string;
}

/** An editable invoice line in the builder. */
interface LineItem {
  key: string;
  name: string;
  productId?: string;
  programId?: string;
  quantity: number;
  unitAmountCents: number;
  isCustom: boolean;
}

const fmt = (c: number) => `$${(c / 100).toFixed(2)}`;

/** Best-effort program price in cents: prefer enrollmentConfig, else parse the "$975" string. */
function programPriceCents(program: {
  price?: string;
  enrollmentConfig?: { priceInCents?: number };
}): number {
  const cfg = program.enrollmentConfig?.priceInCents;
  if (typeof cfg === "number" && cfg > 0) return cfg;
  if (program.price) {
    const parsed = parseFloat(program.price.replace(/[^0-9.]/g, ""));
    if (!Number.isNaN(parsed)) return Math.round(parsed * 100);
  }
  return 0;
}

let lineSeq = 0;
const nextKey = () => `line-${Date.now()}-${lineSeq++}`;

export default function SendInvoiceBuilder({ lead, onClose, onSubmitted }: Props) {
  const { success, error, info, warning } = useToast();

  const [lines, setLines] = useState<LineItem[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [action, setAction] = useState<"charge" | "send">("send");
  const [channel, setChannel] = useState<"email" | "copy">("email");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [programChoices, setProgramChoices] = useState<ProgramChoice[]>([]);
  const [programPick, setProgramPick] = useState({ programId: "", scheduleId: "" });
  // Set when the invoice was saved but its email did not go: the builder stays open to show why.
  const [unsent, setUnsent] = useState<{ invoiceId: string; number: number; reason: string } | null>(null);

  const [cards, setCards] = useState<CardOnFile[]>([]);
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { cards: list } = await paymentsCrmApi.cards(lead.id);
        if (cancelled) return;
        setCards(list);
        const def = list.find((c) => c.isDefault) || list[0];
        if (def) setPaymentMethodId(def.id);
      } catch (e: unknown) {
        console.error("Failed to load saved cards", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lead.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [{ products }, { programs }] = await Promise.all([
          firestoreProductsApi.list({}),
          firestoreProgramsApi.list({}),
        ]);
        if (cancelled) return;
        const productEntries: CatalogEntry[] = products.map((p) => ({
          label: p.name,
          unitAmountCents: Math.round((p.price || 0) * 100),
          productId: p.id,
        }));
        const programEntries: CatalogEntry[] = programs.map((p) => ({
          label: p.name,
          unitAmountCents: programPriceCents(p),
          programId: p.id,
        }));
        setCatalog([...productEntries, ...programEntries]);
        setProgramChoices(
          programs.filter((p) => p.isPublished).map((p) => ({ id: p.id, slug: p.slug, name: p.name })),
        );
      } catch (e: unknown) {
        console.error("Failed to load catalog", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const subtotalCents = useMemo(
    () => lines.reduce((sum, l) => sum + l.quantity * l.unitAmountCents, 0),
    [lines],
  );

  const addCatalogLine = useCallback((entry: CatalogEntry) => {
    setLines((prev) => [
      ...prev,
      {
        key: nextKey(),
        name: entry.label,
        productId: entry.productId,
        programId: entry.programId,
        quantity: 1,
        unitAmountCents: entry.unitAmountCents,
        isCustom: false,
      },
    ]);
    setPickerOpen(false);
    setPickerSearch("");
  }, []);

  const addCustomLine = useCallback(() => {
    setLines((prev) => [
      ...prev,
      { key: nextKey(), name: "", quantity: 1, unitAmountCents: 0, isCustom: true },
    ]);
    setPickerOpen(false);
    setPickerSearch("");
  }, []);

  const updateLine = useCallback((key: string, patch: Partial<LineItem>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }, []);

  const removeLine = useCallback((key: string) => {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((c) => c.label.toLowerCase().includes(q));
  }, [catalog, pickerSearch]);

  const handleSubmit = useCallback(async () => {
    if (submitting || unsent) return;
    if (lines.length === 0) {
      error("Add a product", "Add at least one line item before submitting.");
      return;
    }
    const items: CreateInvoiceItem[] = lines.map((l) => ({
      name: l.name.trim() || "Item",
      productId: l.productId,
      programId: l.programId,
      quantity: l.quantity,
      // Only send an explicit price for custom lines; server prices catalog lines.
      unitAmountCents: l.isCustom ? l.unitAmountCents : undefined,
    }));

    setSubmitting(true);
    try {
      const res = await invoicesApi.create({
        leadId: lead.id,
        items,
        couponCode: couponCode.trim() || undefined,
        action,
        paymentMethodId: action === "charge" ? paymentMethodId || undefined : undefined,
        channel: action === "send" ? channel : undefined,
        customerNote: customerNote.trim() || undefined,
        internalNote: internalNote.trim() || undefined,
        programId: programPick.programId || undefined,
        scheduleId: (programPick.programId && programPick.scheduleId) || undefined,
      });

      if (res.error) {
        error("Could not create invoice", res.error);
        return;
      }

      if (action === "charge") {
        if (res.duplicate) warning(POSSIBLE_DUPLICATE.title, POSSIBLE_DUPLICATE.body);
        if (res.status === "applied" || res.status === "paid") {
          success("Payment applied", `Invoice #${res.number} charged successfully.`);
          onSubmitted();
          onClose();
        } else if (res.status === "processing") {
          success(PAYMENT_STARTED.title, PAYMENT_STARTED.body);
          onSubmitted();
          onClose();
        } else if (res.needsAuth || res.status === "requires_action") {
          info(
            "Card needs authentication",
            "This card requires customer authentication — send the invoice instead.",
          );
        } else if (res.status === "declined") {
          error("Card declined", "The saved card was declined. Try another card or send the invoice.");
        } else {
          info("Invoice created", `Invoice #${res.number} is ${res.status}.`);
          onSubmitted();
        }
      } else {
        if (channel === "copy" && res.url) {
          try {
            await navigator.clipboard.writeText(res.url);
            success("Invoice ready", "Pay link copied to clipboard.");
          } catch {
            info("Invoice ready", res.url);
          }
        } else if (channel === "email" && res.emailed === false) {
          // Saved, but the email did not go: say why here and offer the link to copy.
          setUnsent({ invoiceId: res.invoiceId, number: res.number, reason: res.reason || "" });
          return;
        } else {
          success(`Invoice #${res.number} emailed`);
        }
        onSubmitted();
        onClose();
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      error("Could not create invoice", msg);
    } finally {
      setSubmitting(false);
    }
  }, [
    submitting,
    lines,
    lead.id,
    couponCode,
    action,
    paymentMethodId,
    channel,
    customerNote,
    internalNote,
    programPick,
    unsent,
    success,
    error,
    info,
    warning,
    onSubmitted,
    onClose,
  ]);

  const inputCls =
    "w-full px-3 py-2 rounded border border-[var(--on-border)] bg-[var(--on-surface)] text-[var(--on-text)] text-sm focus:outline-none focus:border-[var(--on-blue)]";
  const cardCls = "bg-[var(--on-surface)] border border-[var(--on-border)] rounded";

  return (
    <div className="fixed inset-0 z-50 bg-[var(--on-page-bg)] overflow-auto">
      {/* Top bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-3 bg-[var(--on-nav-bg)] border-b border-[var(--on-border)]">
        <button
          type="button"
          onClick={unsent ? onSubmitted : onClose}
          className="inline-flex items-center gap-2 text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)]"
        >
          <ArrowLeft className="w-4 h-4" /> {unsent ? "CLOSE" : "CANCEL"}
        </button>
        <h1 className="text-base font-semibold text-[var(--on-text)] tracking-wide">Send Invoice</h1>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || unsent !== null}
          className="px-4 py-2 rounded text-sm font-semibold text-white bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] disabled:opacity-60"
        >
          {submitting ? "SUBMITTING…" : "SUBMIT"}
        </button>
      </div>

      {unsent && (
        <div className="max-w-5xl mx-auto px-6 pt-6">
          <InvoiceSentNotice
            invoiceId={unsent.invoiceId}
            number={unsent.number}
            reason={unsent.reason}
            onDone={onSubmitted}
          />
        </div>
      )}

      <div className="max-w-5xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column — product + payment */}
        <div className="lg:col-span-2 space-y-6">
          {/* Product Information */}
          <div className={cardCls}>
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--on-border)]">
              <h2 className="font-semibold text-sm text-[var(--on-text)] tracking-wide">
                PRODUCT INFORMATION
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled
                  className="text-xs text-[var(--on-text-muted)] opacity-50 cursor-not-allowed"
                >
                  Load a saved offer ▾
                </button>
                <button
                  type="button"
                  disabled
                  className="text-xs text-[var(--on-text-muted)] opacity-50 cursor-not-allowed"
                >
                  Save Offer
                </button>
              </div>
            </div>
            <div className="p-4">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-[var(--on-text)]">
                  <thead>
                    <tr className="border-b border-[var(--on-border)]">
                      <th className="px-2 py-2 text-left font-medium text-[var(--on-header-text)]">ITEM</th>
                      <th className="px-2 py-2 text-left font-medium text-[var(--on-header-text)] w-24">QUANTITY</th>
                      <th className="px-2 py-2 text-right font-medium text-[var(--on-header-text)] w-28">PRICE</th>
                      <th className="px-2 py-2 text-right font-medium text-[var(--on-header-text)] w-20">TAX</th>
                      <th className="px-2 py-2 text-right font-medium text-[var(--on-header-text)] w-28">TOTAL</th>
                      <th className="px-2 py-2 w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-2 py-6 text-center text-[var(--on-text-muted)]">
                          No products yet. Add one below.
                        </td>
                      </tr>
                    ) : (
                      lines.map((l) => (
                        <tr key={l.key} className="border-b border-[var(--on-border)] last:border-0">
                          <td className="px-2 py-2">
                            {l.isCustom ? (
                              <input
                                value={l.name}
                                onChange={(e) => updateLine(l.key, { name: e.target.value })}
                                placeholder="Custom item name"
                                className={inputCls}
                              />
                            ) : (
                              <span>{l.name}</span>
                            )}
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min={1}
                              value={l.quantity}
                              onChange={(e) =>
                                updateLine(l.key, {
                                  quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                                })
                              }
                              className={`${inputCls} w-20`}
                            />
                          </td>
                          <td className="px-2 py-2 text-right">
                            {l.isCustom ? (
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={(l.unitAmountCents / 100).toString()}
                                onChange={(e) =>
                                  updateLine(l.key, {
                                    unitAmountCents: Math.round((parseFloat(e.target.value) || 0) * 100),
                                  })
                                }
                                className={`${inputCls} w-24 text-right`}
                              />
                            ) : (
                              fmt(l.unitAmountCents)
                            )}
                          </td>
                          <td className="px-2 py-2 text-right text-[var(--on-text-muted)]">{fmt(0)}</td>
                          <td className="px-2 py-2 text-right font-medium">
                            {fmt(l.quantity * l.unitAmountCents)}
                          </td>
                          <td className="px-2 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => removeLine(l.key)}
                              className="text-[var(--on-text-muted)] hover:text-red-500"
                              aria-label="Remove line"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="inline-flex items-center gap-1 text-sm font-medium text-[var(--on-blue)] hover:underline"
                >
                  <Plus className="w-4 h-4" /> ADD PRODUCT
                </button>
                <button
                  type="button"
                  onClick={addCustomLine}
                  className="inline-flex items-center gap-1 text-sm font-medium text-[var(--on-blue)] hover:underline"
                >
                  <Plus className="w-4 h-4" /> Custom line
                </button>
              </div>
            </div>
          </div>

          <InvoiceProgramPicker
            programs={programChoices}
            programId={programPick.programId}
            scheduleId={programPick.scheduleId}
            onChange={setProgramPick}
          />

          {/* Payment Information */}
          <div className={cardCls}>
            <div className="px-4 py-3 border-b border-[var(--on-border)]">
              <h2 className="font-semibold text-sm text-[var(--on-text)] tracking-wide">
                PAYMENT INFORMATION
              </h2>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">
                  I would like to
                </label>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value === "charge" ? "charge" : "send")}
                  className={inputCls}
                >
                  <option value="charge">Charge credit card</option>
                  <option value="send">Send invoice</option>
                </select>
              </div>

              {action === "charge" ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">
                      Credit card
                    </label>
                    <select
                      value={paymentMethodId}
                      onChange={(e) => setPaymentMethodId(e.target.value)}
                      className={inputCls}
                    >
                      {cards.length === 0 && <option value="">No saved cards</option>}
                      {cards.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.brand} ••{c.last4}
                          {c.isDefault ? " (default)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">
                      Payment Gateway
                    </label>
                    <input value="Stripe (Default)" readOnly className={`${inputCls} opacity-70`} />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">
                    Delivery
                  </label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value === "copy" ? "copy" : "email")}
                    className={inputCls}
                  >
                    <option value="email">Email</option>
                    <option value="copy">Copy link</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">
                  Customer note
                </label>
                <textarea
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  rows={2}
                  className={inputCls}
                  placeholder="Visible to the customer on the invoice"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">
                  Internal note
                </label>
                <textarea
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  rows={2}
                  className={inputCls}
                  placeholder="Internal only — not shown to the customer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right column — summary */}
        <div className="lg:col-span-1">
          <div className={`${cardCls} sticky top-20`}>
            <div className="px-4 py-3 border-b border-[var(--on-border)]">
              <h2 className="font-semibold text-sm text-[var(--on-text)] tracking-wide">SUMMARY</h2>
            </div>
            <div className="p-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--on-text-muted)]">Subtotal</span>
                <span className="text-[var(--on-text)]">{fmt(subtotalCents)}</span>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--on-text-muted)] mb-1">
                  Coupon Code
                </label>
                <input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Enter code"
                  className={inputCls}
                />
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--on-border)]">
                <span className="font-semibold text-[var(--on-text)]">Today's total</span>
                <span className="font-semibold text-[var(--on-text)]">{fmt(subtotalCents)}</span>
              </div>
              <p className="text-xs text-[var(--on-text-muted)]">
                Estimate only — coupons and tax are finalized by the server.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add Product picker */}
      {pickerOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg bg-[var(--on-surface)] border border-[var(--on-border)] rounded shadow-lg max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--on-border)]">
              <h3 className="font-semibold text-sm text-[var(--on-text)]">Add a product</h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="text-[var(--on-text-muted)] hover:text-[var(--on-text)]"
                aria-label="Close picker"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-[var(--on-border)]">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--on-text-muted)]" />
                <input
                  autoFocus
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search products & programs"
                  className={`${inputCls} pl-9`}
                />
              </div>
            </div>
            <div className="overflow-y-auto p-2">
              {filteredCatalog.length === 0 ? (
                <div className="px-3 py-6 text-center text-sm text-[var(--on-text-muted)]">
                  No matches.
                </div>
              ) : (
                filteredCatalog.map((entry, i) => (
                  <button
                    key={`${entry.productId || entry.programId || "x"}-${i}`}
                    type="button"
                    onClick={() => addCatalogLine(entry)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded text-sm text-left text-[var(--on-text)] hover:bg-[var(--on-row-hover)]"
                  >
                    <span>{entry.label}</span>
                    <span className="text-[var(--on-text-muted)]">{fmt(entry.unitAmountCents)}</span>
                  </button>
                ))
              )}
            </div>
            <div className="px-4 py-3 border-t border-[var(--on-border)]">
              <button
                type="button"
                onClick={addCustomLine}
                className="inline-flex items-center gap-1 text-sm font-medium text-[var(--on-blue)] hover:underline"
              >
                <Plus className="w-4 h-4" /> Add a custom line instead
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
