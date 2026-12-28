/**
 * The app account behind a CRM contact — the thing the CRM previously could not see.
 *
 * `users.email` is a mixed column, so a plaintext-only lookup found 0 app accounts across the
 * 30 most recent customers; querying both storage forms plus Firebase Auth finds 15.
 */
import { Smartphone } from "lucide-react";
import MatchChip from "./MatchChip";
import type { AppAccount, MatchProvenance } from "@/types/contactLinked";

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[var(--on-text-muted)]">{label}</div>
      <div className="text-sm text-[var(--on-text)] break-words">{value || "—"}</div>
    </div>
  );
}

export default function AppAccountCard({
  account,
  ambiguous,
}: {
  account: AppAccount | null;
  ambiguous: { uid: string; matchedBy: MatchProvenance }[];
}) {
  if (!account) {
    return (
      <div className="flex items-start gap-3 text-sm text-[var(--on-text-muted)]">
        <Smartphone className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <div>
          No app account found for this contact.
          <div className="text-[12px] mt-1">
            Searched by app ID, login email and phone number.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <Smartphone className="w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" />
        <span className="text-sm font-medium text-[var(--on-text)]">
          {account.name || "App user"}
        </span>
        <MatchChip confidence={account.matchedBy.confidence} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Login email" value={account.email} />
        <Field label="Phone" value={account.phone} />
        <Field label="Joined" value={account.createdAt?.slice(0, 10) || null} />
        <Field
          label="Current program"
          value={
            account.registeredProgram
              ? account.registeredProgram.toUpperCase() +
                (account.isResidential
                  ? ` — Residential${account.batch ? ` (batch ${account.batch})` : ""}`
                  : account.isDigital
                    ? ` — Digital${account.batch ? ` (batch ${account.batch})` : ""}`
                    : "")
              : null
          }
        />
        <Field label="Care partner" value={account.assignedApName || account.assignedAp} />
        {/* App user ID removed — an opaque Firebase uid staff have no use for. It is still
            returned by the endpoint, because the merge and linking logic keys on it. */}
      </div>

      {ambiguous.length > 0 && (
        <div className="mt-4 rounded border border-amber-300 bg-amber-50 p-3">
          <div className="text-sm font-medium text-amber-900">
            {ambiguous.length + 1} app accounts matched this contact
          </div>
          <p className="text-[12px] text-amber-900 mt-1">
            More than one app account matches. They are listed rather than merged — someone has to
            decide which is correct.
          </p>
          <ul className="mt-2 space-y-1">
            {ambiguous.map((a) => (
              <li key={a.uid} className="flex items-center gap-2 text-[12px] text-amber-900">
                <code className="font-mono">{a.uid}</code>
                <MatchChip confidence={a.matchedBy.confidence} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
