/**
 * Colored status/value chip (Ontraport-style). Used for select-type fields like
 * Status (Prospect / Confirmed / Alumni…), Stage, and Temperature so they read at
 * a glance. Known values get a fixed color; unknown values get a stable color from
 * a small palette (hashed by string) so the same value is always the same color.
 */
const PALETTE: Record<string, string> = {
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
  green: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  purple: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
  cyan: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300",
  teal: "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300",
  orange: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
  slate: "bg-slate-200 text-slate-700 dark:bg-slate-700/50 dark:text-slate-300",
};

const KNOWN: Record<string, keyof typeof PALETTE> = {
  prospect: "blue",
  new: "blue",
  lead: "blue",
  confirmed: "indigo",
  "consultation-scheduled": "cyan",
  "consultation-done": "cyan",
  "proposal-sent": "orange",
  contacted: "amber",
  qualified: "amber",
  "cart-abandoned": "amber",
  warm: "amber",
  alumni: "green",
  enrolled: "green",
  purchased: "green",
  customer: "green",
  repeat: "green",
  active: "green",
  lost: "rose",
  "do-not-contact": "rose",
  hot: "rose",
  cold: "slate",
  inactive: "slate",
  // The team's work values in the Status field (Dec 2026).
  "new inquiry": "purple",
  "needs a call": "amber",
  "interested in a program": "blue",
  "follow-up needed": "orange",
  handled: "green",
};

const HASH_COLORS: (keyof typeof PALETTE)[] = [
  "blue", "indigo", "green", "amber", "rose", "purple", "cyan", "teal", "orange",
];

/** Tailwind classes (light + dark, AA) for a value's chip. */
export function chipClassFor(value: string): string {
  return colorFor(value);
}

function colorFor(value: string): string {
  const key = value.toLowerCase().trim();
  if (KNOWN[key]) return PALETTE[KNOWN[key]];
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return PALETTE[HASH_COLORS[h % HASH_COLORS.length]];
}

export default function ValueChip({ value }: { value: string }) {
  if (!value) return <span className="text-[var(--on-text-muted)]">—</span>;
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${colorFor(value)}`}
    >
      {value}
    </span>
  );
}
