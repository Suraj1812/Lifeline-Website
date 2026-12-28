/**
 * Quick view: the facts staff need first. The contact's own fields draw at once from the contact record; the parts
 * the server works out (allergies, address rule, care partner, current program, spend) fill in when the Overview
 * arrives. Edit turns the card into inputs (QuickViewEditor).
 */
import { useState } from "react";
import { Pencil } from "lucide-react";
import type { Lead } from "@/types/lead";
import type { ContactOverview } from "@/types/contactRecord";
import { hearAboutUsLabel } from "@/constants/hearAboutUs";
import AllergyRow from "./AllergyRow";
import QuickViewEditor from "./QuickViewEditor";
import { FOCUS, fmtDay, money } from "./format";

interface Props {
  lead: Lead;
  overview: ContactOverview | null;
  loading: boolean;
  onLeadChanged: (updated: Lead) => void;
  editing: boolean;
  setEditing: (on: boolean) => void;
}

function Row({ label, value, source }: { label: string; value?: string | null; source?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--on-text-muted)]">{label}</dt>
      <dd className="text-sm break-words">
        {value ? value : <span className="text-[var(--on-text-muted)]">—</span>}
        {value && source && <span className="ml-1 text-xs text-[var(--on-text-muted)]">· {source}</span>}
      </dd>
    </div>
  );
}

function cf(lead: Lead, key: string): string {
  const v = lead.customFields?.[key];
  if (v === undefined || v === null) return "";
  return Array.isArray(v) ? v.join(", ") : String(v);
}

export default function QuickViewCard({ lead, overview, loading, onLeadChanged, editing, setEditing }: Props) {
  const q = overview?.quick;
  const [showAll, setShowAll] = useState(false);
  const address = q?.address
    ? [q.address.line, [q.address.city, q.address.state, q.address.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")
    : "";
  const pending = loading && !overview ? "…" : undefined;
  const health = q?.healthConcerns.length ? q.healthConcerns.map((h) => h.value).join(" · ") : cf(lead, "health_condition") || lead.healthCondition || "";

  return (
    <section aria-labelledby="quick-h" className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 id="quick-h" className="text-sm font-semibold">Quick view</h2>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className={`inline-flex items-center gap-1 text-xs text-[var(--on-blue-strong)] hover:underline ${FOCUS}`}>
            <Pencil className="w-3 h-3" aria-hidden="true" /> Edit
          </button>
        )}
      </div>
      <AllergyRow allergies={q?.allergies} medications={q?.medications} loading={loading} />
      {editing ? (
        <QuickViewEditor
          lead={lead}
          onSaved={(u) => {
            onLeadChanged(u);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
          <Row label="Phone" value={lead.phone} />
          <Row label="Email" value={lead.email} />
          <Row label="Gender" value={cf(lead, "gender")} />
          <Row label="Birthday" value={q?.birthday ? fmtDay(q.birthday.value) : cf(lead, "birthday") || pending} source={q?.birthday?.source} />
          <Row label="Address" value={address || pending} source={q?.address?.source} />
          <Row label="Care partner" value={q?.carePartner || pending} />
          <Row label="Language" value={cf(lead, "main_language") || q?.language || pending} />
          <Row label="Current program" value={q?.currentProgram || pending} />
          <Row label="Health concerns" value={health || pending} />
          <Row label="Heard about us" value={hearAboutUsLabel(lead.hearAboutUs || q?.heardAboutUs || "")} />
          {(showAll || !!q?.referralCode) && <Row label="Referral code" value={q?.referralCode} />}
          <Row
            label="Lifetime spend"
            value={q ? `Programs ${money(q.spend.programsCents)} · Store ${money(q.spend.storeCents)}` : pending}
          />
          {showAll && <Row label="Customer since" value={fmtDay(q?.customerSince)} />}
          {showAll && <Row label="Last activity" value={fmtDay(q?.lastActivityAt)} />}
        </dl>
      )}
      {!editing && (
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setShowAll((s) => !s)} className={`text-xs text-[var(--on-blue-strong)] hover:underline ${FOCUS}`}>
            {showAll ? "Show less" : "Show more"}
          </button>
          <span className="text-[11px] text-[var(--on-text-muted)]" title="Programs = website enrollments + app program payments (paid, not cancelled). Store = paid store orders since Feb 2026.">
            What spend counts
          </span>
        </div>
      )}
    </section>
  );
}
