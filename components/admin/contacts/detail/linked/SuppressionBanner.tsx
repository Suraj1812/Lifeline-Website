/**
 * Warns when a duplicate record for this person is MORE restrictive about email than the
 * record currently open.
 *
 * Production holds 65 redundant duplicate leads across 54 people. If one copy says
 * unsubscribed and another says subscribed, treating them as one person without honouring
 * the restrictive value would quietly make an unsubscribed contact emailable again.
 */
import { AlertTriangle } from "lucide-react";
import type { SuppressionState } from "@/types/contactLinked";

const LABEL: Record<string, string> = {
  unsubscribed: "unsubscribed",
  legacy: "legacy consent (no explicit opt-in)",
  subscribed: "subscribed",
  "hard-bounced": "hard bounced",
  complained: "marked as spam",
  active: "deliverable",
};

export default function SuppressionBanner({ suppression }: { suppression: SuppressionState }) {
  if (!suppression?.conflicts?.length) return null;

  const { self, effective, conflicts } = suppression;

  return (
    <div
      role="status"
      className="mb-4 rounded border border-amber-300 bg-amber-50 p-3 flex items-start gap-3"
    >
      <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-700 shrink-0" aria-hidden="true" />
      <div className="text-[13px] text-amber-900">
        <div className="font-medium">
          Another record for this person is more restrictive about email
        </div>
        <p className="mt-1">
          This record says <strong>{LABEL[self.marketing] || self.marketing}</strong>, but the
          person should be treated as{" "}
          <strong>{LABEL[effective.marketing] || effective.marketing}</strong>
          {effective.delivery !== "active" && (
            <> and their address is <strong>{LABEL[effective.delivery] || effective.delivery}</strong></>
          )}
          .
        </p>
        <ul className="mt-2 space-y-0.5">
          {conflicts.map((c) => (
            <li key={`${c.leadId}-${c.field}`} className="font-mono text-[11px]">
              {c.leadId} · {c.field}: {LABEL[c.value] || c.value}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
