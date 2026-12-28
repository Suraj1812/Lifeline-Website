/**
 * Where a programme kit ships, and whether it ever did.
 *
 * This exists because the CRM cutover lost it. The old lead page rendered the shipping address
 * from a hardcoded read; the new contact page is layout-driven and never showed it, so from
 * 2026-07-03 staff had nowhere to look. Measured at the time: 15 paying DYH customers had never
 * had a kit queued — 11 because no address was ever collected, 4 because the ShipStation push
 * failed silently and nothing surfaced it.
 *
 * Sourced from the ENROLLMENT document, never from the lead's `customFields.address_*` mirror:
 * that mirror is written only when the lead lookup resolves, so it is absent or on the wrong
 * duplicate for 10 of 30 enrolments. An empty panel for someone whose address we actually hold
 * is worse than no panel at all — staff chase a customer for nothing.
 *
 * Every state says what is true and what to do about it. A blank value must never be readable
 * as "no address".
 */
import { useState, type FC } from "react";
import { Package, AlertTriangle, Copy, Check } from "lucide-react";
import MatchChip from "./MatchChip";
import type { LinkedShipping, ShippingAddressLine } from "@/types/contactLinked";

/** Render-safe: never lets a non-primitive reach JSX. Mirrors LinkedRecordsTab's guard. */
function safe(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return "";
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[var(--on-text-muted)]">{label}</div>
      <div className="text-sm text-[var(--on-text)] break-words">{value || "—"}</div>
    </div>
  );
}

/** "12 Main St, Austin, TX 78701, US" — skips the parts we do not hold. */
function formatAddress(a: ShippingAddressLine | null): string | null {
  if (!a) return null;
  const cityLine = [safe(a.city), [safe(a.state), safe(a.zipCode)].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
  return [safe(a.street), cityLine, safe(a.country)].filter(Boolean).join(", ") || null;
}

/** Plain language, not a flag name. Staff should not have to decode this. */
const STATE_COPY: Record<
  LinkedShipping["state"],
  { label: string; tone: "ok" | "warn"; meaning: string }
> = {
  no_address: {
    label: "No address — never collected",
    tone: "warn",
    meaning:
      "We ask for the shipping address once, on the page shown right after payment. This customer closed the tab, and nothing has asked since. Send them the link below and the kit queues itself.",
  },
  not_queued: {
    label: "Address on file — kit never queued",
    tone: "warn",
    meaning:
      "We have everything needed to ship, but ShipStation was never given the order. Use Send to ShipStation on the Enrolments page to queue it.",
  },
  queued: {
    label: "Sent to ShipStation",
    tone: "ok",
    meaning: "Queued for fulfilment. A tracking number appears here once it ships.",
  },
  shipped: {
    label: "Shipped",
    tone: "ok",
    meaning: "On its way.",
  },
};

function CopyLink({ slug, sessionId }: { slug: string | null; sessionId: string | null }) {
  const [copied, setCopied] = useState(false);
  if (!slug || !sessionId) return null;

  const url = `${window.location.origin}/programs/${slug}/enroll/success?session_id=${sessionId}`;

  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard
          .writeText(url)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          })
          .catch(() => {
            /* clipboard blocked — the URL is still shown in the title attribute */
          });
      }}
      title={url}
      className="mt-2 inline-flex items-center gap-1.5 rounded border border-amber-400 bg-white px-2.5 py-1.5 text-[12px] font-medium text-amber-900 hover:bg-amber-100"
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? "Link copied" : "Copy details link"}
    </button>
  );
}

// Typed as FC so `key` is accepted at the call site — @types/react under React 19 rejects
// it on a plain function component's prop object. Same workaround as elsewhere in this repo.
const Row: FC<{ row: LinkedShipping }> = ({ row }) => {
  const copy = STATE_COPY[row.state] ?? STATE_COPY.no_address;
  const warn = copy.tone === "warn";
  const formatted = formatAddress(row.address);

  return (
    <div className="rounded border border-[var(--on-border)] p-3">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <Package className="w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" />
        <span className="text-sm font-medium text-[var(--on-text)]">
          {(safe(row.programSlug) || "Programme").toUpperCase()}
        </span>
        <span
          className={
            warn
              ? "rounded px-1.5 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-900"
              : "rounded px-1.5 py-0.5 text-[11px] font-semibold bg-[var(--on-blue-soft)] text-[var(--on-blue)]"
          }
        >
          {copy.label}
        </span>
        <MatchChip confidence={row.confidence} />
      </div>

      {warn ? (
        <div className="rounded border border-amber-300 bg-amber-50 p-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="text-[12px] text-amber-900">{copy.meaning}</p>
              {row.pushError && (
                <p className="text-[12px] text-amber-900 mt-1">
                  Last attempt failed: {safe(row.pushError)}
                </p>
              )}
              {row.state === "no_address" && (
                <CopyLink slug={row.programSlug} sessionId={row.resumeSessionId} />
              )}
            </div>
          </div>
        </div>
      ) : null}

      {formatted && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mt-3">
          <Field label="Ship to" value={formatted} />
          {row.shipStationOrderId && (
            <Field label="ShipStation order" value={safe(row.shipStationOrderId)} />
          )}
          {row.trackingNumber && <Field label="Tracking" value={safe(row.trackingNumber)} />}
        </div>
      )}

      {row.companion && (
        <div className="mt-3 border-t border-[var(--on-border)] pt-3">
          <div className="text-[11px] uppercase tracking-wide text-[var(--on-text-muted)] mb-2">
            Companion (1+1)
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Name" value={safe(row.companion.name) || null} />
            <Field label="Email" value={safe(row.companion.email) || null} />
            <Field label="Phone" value={safe(row.companion.phone) || null} />
            <Field
              label="Their kit ships to"
              value={
                // "Same address as above" is only true when there IS an address above. On the
                // no-address card it would assert we hold something we have never held.
                row.companion.usePrimaryAddress
                  ? formatted
                    ? "Same address as above"
                    : "Same as the buyer's — which we have not collected yet"
                  : formatAddress(row.companion.address) || "Not provided"
              }
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default function ShippingCard({ rows }: { rows: LinkedShipping[] }) {
  if (rows.length === 0) {
    // Reached only when a shipping programme exists but produced no row. Say what was
    // looked at, so silence never reads as "this person has nothing".
    return (
      <div className="flex items-start gap-3 text-sm text-[var(--on-text-muted)]">
        <Package className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <div>
          <div>No programme on this contact ships a kit.</div>
          <div className="text-[12px] mt-1">
            Checked every enrolment linked to this person. Programmes like TYH and SYH are digital
            and ship nothing.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <Row key={r.id} row={r} />
      ))}
    </div>
  );
}
