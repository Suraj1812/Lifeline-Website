import { PhoneIncoming, PhoneOutgoing, PhoneMissed, Voicemail, PhoneCall, Clock, Users, Star, PhoneForwarded } from "lucide-react";
import type { DialpadKpis as Kpis } from "@/types/dialpad";
import { fmtDuration } from "./format";

interface Props {
  kpis: Kpis;
  loading?: boolean;
}

interface Tile {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  accent: string; // text color for icon
  highlight?: boolean;
}

export default function DialpadKpis({ kpis, loading }: Props) {
  const tiles: Tile[] = [
    { label: "Total calls", value: String(kpis.total), sub: `${kpis.inbound} in · ${kpis.outbound} out`, icon: PhoneCall, accent: "text-brand-primary" },
    { label: "Answered", value: String(kpis.answered), sub: `${kpis.answerRatePct}% answer rate`, icon: PhoneIncoming, accent: "text-emerald-500" },
    { label: "Missed", value: String(kpis.missed), icon: PhoneMissed, accent: "text-rose-500" },
    { label: "Voicemails", value: String(kpis.voicemail), icon: Voicemail, accent: "text-amber-500" },
    { label: "Needs callback", value: String(kpis.needsCallback), sub: "unanswered, no follow-up", icon: PhoneForwarded, accent: "text-rose-600", highlight: kpis.needsCallback > 0 },
    { label: "Avg talk time", value: fmtDuration(kpis.avgTalkSec), icon: Clock, accent: "text-sky-500" },
    { label: "Unique callers", value: String(kpis.uniqueCallers), icon: Users, accent: "text-indigo-500" },
    { label: "Lead calls", value: String(kpis.leadCalls), sub: "matched to a campaign lead", icon: Star, accent: "text-violet-500" },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {tiles.map((t) => {
        const Icon = t.icon;
        return (
          <div
            key={t.label}
            className={`rounded-xl border p-4 transition-colors ${
              t.highlight
                ? "border-rose-300 bg-rose-50 dark:border-rose-800/50 dark:bg-rose-900/15"
                : "border-gray-200 bg-white dark:border-dark-border dark:bg-dark-bgSecondary"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{t.label}</span>
              <Icon className={`w-4 h-4 ${t.accent}`} />
            </div>
            <div className={`mt-2 text-2xl sm:text-3xl font-semibold tabular-nums ${t.highlight ? "text-rose-700 dark:text-rose-300" : "text-gray-900 dark:text-white"}`}>
              {loading ? <span className="inline-block h-7 w-12 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" /> : t.value}
            </div>
            {t.sub && <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">{t.sub}</div>}
          </div>
        );
      })}
    </div>
  );
}
