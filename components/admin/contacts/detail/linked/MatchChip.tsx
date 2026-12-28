/**
 * Shows HOW a record was matched to this person.
 *
 * Confidence is never conveyed by colour alone — each level carries its own icon and text
 * label, with colour as reinforcement only. This is a WCAG 1.4.1 requirement, but it also
 * matters practically: this chip is the cue staff use to decide whether two records are the
 * same human, and a colourblind reviewer must be able to make that call.
 */
import { ShieldCheck, Mail, Phone } from "lucide-react";
import type { MatchConfidence } from "@/types/contactLinked";

const STYLES: Record<
  MatchConfidence,
  { label: string; className: string; Icon: typeof ShieldCheck; title: string }
> = {
  certain: {
    label: "Verified",
    Icon: ShieldCheck,
    className: "bg-[var(--on-row-hover)] text-[var(--on-text)] border-[var(--on-border)]",
    title: "Linked by app ID or the login system — this is definitely the same person.",
  },
  strong: {
    label: "Email match",
    Icon: Mail,
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    title: "Matched on a unique identifier such as email address.",
  },
  weak: {
    label: "Phone only",
    Icon: Phone,
    className: "bg-amber-50 text-amber-900 border-amber-300",
    title:
      "Matched on phone number only. Shared phone numbers are common within families — verify before acting on this record.",
  },
};

export default function MatchChip({ confidence }: { confidence: MatchConfidence }) {
  const s = STYLES[confidence] || STYLES.weak;
  const { Icon } = s;
  return (
    <span
      title={s.title}
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${s.className}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      {s.label}
    </span>
  );
}
