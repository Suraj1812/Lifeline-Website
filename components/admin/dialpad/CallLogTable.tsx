import { useMemo, useState } from "react";
import { PhoneIncoming, PhoneOutgoing, Star, Mic, Voicemail, Search, PhoneForwarded } from "lucide-react";
import type { AgentStat, CallLogFilters, EnrichedCall } from "@/types/dialpad";
import { DEFAULT_CALL_FILTERS } from "@/types/dialpad";
import { fmtPhone, fmtDuration, fmtTime, OUTCOME_META } from "./format";

interface Props {
  calls: EnrichedCall[];
  agents: AgentStat[];
  onSelectCall: (call: EnrichedCall) => void;
  selectedCallId?: string | null;
}

const PAGE = 50;

export default function CallLogTable({ calls, agents, onSelectCall, selectedCallId }: Props) {
  const [filters, setFilters] = useState<CallLogFilters>(DEFAULT_CALL_FILTERS);
  const [visible, setVisible] = useState(PAGE);

  const set = <K extends keyof CallLogFilters>(k: K, v: CallLogFilters[K]) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setVisible(PAGE);
  };

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return calls.filter((c) => {
      if (filters.direction !== "all" && c.direction !== filters.direction) return false;
      if (filters.outcome !== "all" && c.outcome !== filters.outcome) return false;
      if (filters.agentId !== "all" && c.agentId !== filters.agentId) return false;
      if (filters.leadOnly && !c.isLead) return false;
      if (filters.recordedOnly && !c.wasRecorded) return false;
      if (filters.needsCallbackOnly && !c.needsCallback) return false;
      if (q) {
        const hay = `${c.externalNumber} ${c.contactName} ${c.agentName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [calls, filters]);

  const page = filtered.slice(0, visible);
  const activeFilterCount =
    (filters.direction !== "all" ? 1 : 0) + (filters.outcome !== "all" ? 1 : 0) + (filters.agentId !== "all" ? 1 : 0) +
    (filters.leadOnly ? 1 : 0) + (filters.recordedOnly ? 1 : 0) + (filters.needsCallbackOnly ? 1 : 0) + (filters.search ? 1 : 0);

  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary overflow-hidden">
      {/* Filter bar */}
      <div className="p-3 border-b border-gray-100 dark:border-dark-border flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={filters.search}
            onChange={(e) => set("search", e.target.value)}
            placeholder="Search number, name, agent…"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-brand-primary"
          />
        </div>
        <Select value={filters.direction} onChange={(v) => set("direction", v as CallLogFilters["direction"])} options={[["all", "All directions"], ["inbound", "Inbound"], ["outbound", "Outbound"]]} />
        <Select value={filters.outcome} onChange={(v) => set("outcome", v as CallLogFilters["outcome"])} options={[["all", "All outcomes"], ["answered", "Answered"], ["voicemail", "Voicemail"], ["missed", "Missed"]]} />
        <Select
          value={filters.agentId}
          onChange={(v) => set("agentId", v)}
          options={[["all", "All agents"], ...agents.map((a) => [a.id, a.name] as [string, string])]}
        />
        <Toggle active={filters.needsCallbackOnly} onClick={() => set("needsCallbackOnly", !filters.needsCallbackOnly)} icon={PhoneForwarded} label="Callbacks" activeClass="bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 border-rose-300 dark:border-rose-800/50" />
        <Toggle active={filters.leadOnly} onClick={() => set("leadOnly", !filters.leadOnly)} icon={Star} label="Leads" activeClass="bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300 border-violet-300 dark:border-violet-800/50" />
        <Toggle active={filters.recordedOnly} onClick={() => set("recordedOnly", !filters.recordedOnly)} icon={Mic} label="Recorded" activeClass="bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600" />
        {activeFilterCount > 0 && (
          <button onClick={() => { setFilters(DEFAULT_CALL_FILTERS); setVisible(PAGE); }} className="text-xs text-gray-500 hover:text-brand-primary underline ml-auto">
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="px-4 py-12 text-center text-sm text-gray-400">No calls match these filters.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-dark-border">
                <th className="text-left font-semibold px-4 py-2">When</th>
                <th className="text-left font-semibold px-3 py-2">Caller</th>
                <th className="text-left font-semibold px-3 py-2 hidden sm:table-cell">Agent</th>
                <th className="text-left font-semibold px-3 py-2">Outcome</th>
                <th className="text-right font-semibold px-4 py-2">Talk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-dark-border/60">
              {page.map((c) => {
                const om = OUTCOME_META[c.outcome];
                const DirIcon = c.direction === "outbound" ? PhoneOutgoing : PhoneIncoming;
                return (
                  <tr
                    key={c.callId}
                    onClick={() => onSelectCall(c)}
                    className={`cursor-pointer transition-colors ${selectedCallId === c.callId ? "bg-brand-primary/5" : "hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"}`}
                  >
                    <td className="px-4 py-2.5 whitespace-nowrap text-gray-600 dark:text-gray-300">
                      <div className="flex items-center gap-1.5">
                        {c.needsCallback && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 flex-shrink-0" title="Needs callback" />}
                        {fmtTime(c.startedAtMs)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <DirIcon className={`w-3.5 h-3.5 flex-shrink-0 ${c.direction === "outbound" ? "text-sky-500" : "text-indigo-500"}`} />
                        <span className="font-medium text-gray-900 dark:text-white truncate">{fmtPhone(c.externalNumber)}</span>
                        {c.isLead && <Star className="w-3 h-3 text-violet-500 flex-shrink-0" />}
                        {c.wasRecorded && <Mic className="w-3 h-3 text-gray-400 flex-shrink-0" />}
                        {c.outcome === "voicemail" && <Voicemail className="w-3 h-3 text-amber-500 flex-shrink-0" />}
                      </div>
                      {c.contactName && <div className="text-[11px] text-gray-400 ml-5 truncate">{c.contactName}</div>}
                      {c.outcome === "voicemail" && c.voicemailTranscript && (
                        <div className="text-[11px] text-amber-600/90 dark:text-amber-400/80 ml-5 truncate italic max-w-[420px]">“{c.voicemailTranscript}”</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 hidden sm:table-cell text-gray-600 dark:text-gray-400 truncate max-w-[140px]">{c.agentName}</td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-medium ${om.chip}`}>{om.label}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-300">{fmtDuration(c.talkSec)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-2.5 border-t border-gray-100 dark:border-dark-border flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>Showing {page.length} of {filtered.length}{filtered.length !== calls.length ? ` (filtered from ${calls.length})` : ""}</span>
        {visible < filtered.length && (
          <button onClick={() => setVisible((v) => v + PAGE)} className="px-3 py-1 rounded-lg border border-gray-200 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bgTertiary font-medium">
            Load more
          </button>
        )}
      </div>
    </div>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-sm text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-1 focus:ring-brand-primary max-w-[150px]"
    >
      {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
    </select>
  );
}

function Toggle({ active, onClick, icon: Icon, label, activeClass }: { active: boolean; onClick: () => void; icon: React.ElementType; label: string; activeClass: string }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
        active ? activeClass : "border-gray-200 dark:border-dark-border text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
      }`}
    >
      <Icon className="w-3.5 h-3.5" /> {label}
    </button>
  );
}
