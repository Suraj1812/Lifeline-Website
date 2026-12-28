/**
 * Program Payment Links catalog — the reusable list of Stripe payment links staff can send
 * from a contact's Collect-payment modal. Add/edit/remove without code. Seeds the confirmed
 * Lifeline program links on first use.
 */
import { useCallback, useEffect, useState } from "react";
import { Link2, Plus, Trash2, Loader2, Save, X, Sparkles } from "lucide-react";
import { useToast } from "@/contexts/ToastContext";
import { paymentsCrmApi, type CatalogLink } from "@/services/paymentsCrmApi";

/** Confirmed Lifeline program links (2026-07-03). #8 "4-Day Boost Deposit" was truncated in
 *  the source and is intentionally omitted — add it via the form once the full URL is known. */
const SEED_LINKS: { label: string; url: string }[] = [
  { label: "LT Program Deposit", url: "https://buy.stripe.com/14A4gA4mzcMg5eF6wG0VO14" },
  { label: "Cancer Wellness Package", url: "https://buy.stripe.com/28E7sM7yL6nS36xaMW0VO15" },
  { label: "Life Transformation (LT) Program (w/o deposit)", url: "https://buy.stripe.com/eVq4gA5qD5jObD32gq0VO16" },
  { label: "LT Participant Companion (PC)", url: "https://buy.stripe.com/aFa14o8CP7rW9uVaMW0VO17" },
  { label: "LT Non-participant Companion (NPC)", url: "https://buy.stripe.com/28EbJ2f1d8w07mN4oy0VO18" },
  { label: "Residential Refresh Program", url: "https://buy.stripe.com/fZu14o3ivcMg22tcV40VO19" },
  { label: "4-Day Boost Program", url: "https://buy.stripe.com/3cIbJ27yL3bGePfbR00VO1a" },
];

const INPUT =
  "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500/50 text-sm";

export default function PaymentLinksPage() {
  const { success, error } = useToast();
  const [items, setItems] = useState<CatalogLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<{ label: string; url: string; amount: string }>({ label: "", url: "", amount: "" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await paymentsCrmApi.listCatalog();
      setItems(r.items || []);
    } catch (e) {
      error("Couldn't load links", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setForm({ label: "", url: "", amount: "" });
    setEditId(null);
  };

  const submit = async () => {
    const label = form.label.trim();
    const url = form.url.trim();
    if (!label || !url) {
      error("Label and URL are required");
      return;
    }
    if (!/^https?:\/\//.test(url)) {
      error("URL must start with http:// or https://");
      return;
    }
    const amountCents = form.amount.trim() ? Math.round(Number.parseFloat(form.amount) * 100) : null;
    setSaving(true);
    try {
      if (editId) {
        await paymentsCrmApi.updateCatalog(editId, { label, url, amountCents });
        success("Link updated");
      } else {
        await paymentsCrmApi.createCatalog({ label, url, amountCents });
        success("Link added");
      }
      resetForm();
      await load();
    } catch (e) {
      error("Save failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const beginEdit = (it: CatalogLink) => {
    setEditId(it.id);
    setForm({ label: it.label, url: it.url, amount: it.amountCents ? String(it.amountCents / 100) : "" });
  };

  const remove = async (it: CatalogLink) => {
    if (!window.confirm(`Remove "${it.label}"?`)) return;
    try {
      await paymentsCrmApi.deleteCatalog(it.id);
      success("Removed");
      await load();
    } catch (e) {
      error("Delete failed", e instanceof Error ? e.message : "Please try again.");
    }
  };

  const seed = async () => {
    setSeeding(true);
    try {
      const existingUrls = new Set(items.map((i) => i.url));
      let added = 0;
      for (const s of SEED_LINKS) {
        if (existingUrls.has(s.url)) continue;
        await paymentsCrmApi.createCatalog({ label: s.label, url: s.url });
        added++;
      }
      success("Seeded", `${added} program link${added === 1 ? "" : "s"} added.`);
      await load();
    } catch (e) {
      error("Seed failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <Link2 className="text-green-600 dark:text-green-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Payment Links</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Program payment links staff can send from a contact's Collect-payment screen.</p>
        </div>
      </div>

      {/* Add / edit form */}
      <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary space-y-3">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">{editId ? "Edit link" : "Add a link"}</h2>
        <input className={INPUT} placeholder="Label (e.g. 4-Day Boost Program)" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        <input className={INPUT} placeholder="https://buy.stripe.com/..." value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
        <input className={INPUT} inputMode="decimal" placeholder="Amount in USD (optional, for display)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        <div className="flex gap-2">
          <button onClick={submit} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-green-500 text-white hover:bg-green-600 disabled:opacity-60">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {editId ? "Save changes" : "Add link"}
          </button>
          {editId && (
            <button onClick={resetForm} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300">
              <X className="w-4 h-4" /> Cancel
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div className="p-5 rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
        {loading ? (
          <div className="flex items-center gap-2 justify-center py-8 text-gray-500"><Loader2 className="animate-spin" size={16} /> Loading…</div>
        ) : items.length === 0 ? (
          <div className="text-center py-8 space-y-3">
            <p className="text-sm text-gray-500 dark:text-gray-400">No payment links yet.</p>
            <button onClick={seed} disabled={seeding} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-green-500 text-white hover:bg-green-600 disabled:opacity-60">
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Add the Lifeline program links
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-dark-border">
            {items.map((it) => (
              <div key={it.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {it.label}
                    {it.amountCents ? <span className="ml-2 text-gray-500 dark:text-gray-400">${(it.amountCents / 100).toFixed(2)}</span> : null}
                  </div>
                  <a href={it.url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 dark:text-blue-400 truncate block hover:underline">{it.url}</a>
                </div>
                <button onClick={() => beginEdit(it)} className="text-xs px-2 py-1 rounded border border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary">Edit</button>
                <button onClick={() => remove(it)} className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20" title="Remove"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
