/**
 * Which core details are missing (hidden when nothing is). "Request missing info" opens the request dialog, which
 * sends a short form with only the missing questions (programme §9).
 */
import type { MissingField } from "@/types/contactRecord";
import { FOCUS } from "./format";

const LABEL: Record<MissingField, string> = {
  birthday: "Birthday",
  gender: "Gender",
  language: "Language",
  healthConcerns: "Health concerns",
  allergies: "Allergies",
  address: "Address",
  phone: "Phone",
  email: "Email",
};

interface Props {
  missing: MissingField[];
  onRequest?: () => void;
  requestDisabledReason?: string;
}

export default function MissingInfoCard({ missing, onRequest, requestDisabledReason }: Props) {
  if (missing.length === 0) return null;
  return (
    <section aria-labelledby="missing-h" className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4">
      <h2 id="missing-h" className="text-sm font-semibold mb-2">Missing info</h2>
      <p className="text-sm">{missing.map((m) => LABEL[m]).join(" · ")}</p>
      {onRequest && (
        <button
          type="button"
          onClick={onRequest}
          disabled={!!requestDisabledReason}
          title={requestDisabledReason}
          className={`mt-2 rounded-md border border-[var(--on-border)] px-2.5 py-1 text-xs font-medium text-[var(--on-blue-strong)] hover:bg-[var(--on-row-hover)] disabled:opacity-60 disabled:cursor-not-allowed ${FOCUS}`}
        >
          Request missing info
        </button>
      )}
      {requestDisabledReason && <p className="mt-1 text-xs text-[var(--on-text-muted)]">{requestDisabledReason}</p>}
    </section>
  );
}
