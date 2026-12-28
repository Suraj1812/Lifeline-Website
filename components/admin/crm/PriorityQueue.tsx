/**
 * Priority Queue Component
 * A prioritized list of leads that need attention, shown at the top of the CRM dashboard.
 * Ranks leads by urgency: overdue follow-ups, hot+new, stale leads, workshop attendees not enrolled.
 */
import { useMemo, useState } from "react";
import { Phone, Mail, ArrowRight, ClipboardList, CheckCircle2, ChevronDown } from "lucide-react";
import type { Lead } from "@/types/lead";
import { formatLeadName, getTerminalStages } from "@/types/lead";

interface PriorityQueueProps {
  leads: Lead[];
  onAction: (leadId: string, action: "call" | "email" | "view") => void;
  maxItems?: number;
}

type PriorityReason =
  | "overdue-followup"
  | "hot-not-contacted"
  | "stale"
  | "workshop-not-enrolled";

interface PrioritizedLead {
  lead: Lead;
  reason: PriorityReason;
  reasonLabel: string;
  priority: number; // lower = higher priority
}

const STALE_THRESHOLD_DAYS = 7;

function getDaysDiff(dateStr: string, now: Date): number {
  const date = new Date(dateStr);
  return Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
}

function computePrioritizedLeads(leads: Lead[]): PrioritizedLead[] {
  const now = new Date();
  const results: PrioritizedLead[] = [];
  const seenIds = new Set<string>();

  const addIfNew = (lead: Lead, reason: PriorityReason, reasonLabel: string, priority: number) => {
    if (seenIds.has(lead.id)) return;
    seenIds.add(lead.id);
    results.push({ lead, reason, reasonLabel, priority });
  };

  // 1. Overdue follow-ups (highest priority)
  for (const lead of leads) {
    if (!lead.nextFollowUpAt) continue;
    const followUpDate = new Date(lead.nextFollowUpAt);
    if (followUpDate >= now) continue;
    const daysOverdue = getDaysDiff(lead.nextFollowUpAt, now);
    const label =
      daysOverdue === 0
        ? "Overdue follow-up (today)"
        : daysOverdue === 1
        ? "Overdue follow-up (1 day)"
        : `Overdue follow-up (${daysOverdue} days)`;
    addIfNew(lead, "overdue-followup", label, 1);
  }

  // 2. Hot + not contacted
  for (const lead of leads) {
    if (lead.temperature === "hot" && lead.stage === "new") {
      addIfNew(lead, "hot-not-contacted", "Hot lead, not contacted yet", 2);
    }
  }

  // 3. Stale leads (in non-terminal stage for > 7 days)
  for (const lead of leads) {
    const terminalStages = getTerminalStages(lead.pipeline);
    if (terminalStages.includes(lead.stage)) continue;
    if (!lead.stageChangedAt) continue;
    const daysInStage = getDaysDiff(lead.stageChangedAt, now);
    if (daysInStage <= STALE_THRESHOLD_DAYS) continue;
    const stageLabel = lead.stage
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    addIfNew(
      lead,
      "stale",
      `Stuck at ${stageLabel} (${daysInStage} days)`,
      3
    );
  }

  // 4. Recent workshop attendees not enrolled
  for (const lead of leads) {
    if (
      lead.tags.includes("workshop-registrant") &&
      lead.stage !== "enrolled"
    ) {
      addIfNew(
        lead,
        "workshop-not-enrolled",
        "Workshop attendee, not enrolled",
        4
      );
    }
  }

  // Sort by priority bucket, then within each bucket by most urgent first
  results.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    // Within same priority, sort by most recent activity (updatedAt desc)
    return new Date(b.lead.updatedAt).getTime() - new Date(a.lead.updatedAt).getTime();
  });

  return results;
}

const REASON_STYLES: Record<PriorityReason, { dot: string; dotBg: string }> = {
  "overdue-followup": {
    dot: "bg-red-500",
    dotBg: "bg-red-50 dark:bg-red-900/20",
  },
  "hot-not-contacted": {
    dot: "bg-amber-500",
    dotBg: "bg-amber-50 dark:bg-amber-900/20",
  },
  stale: {
    dot: "bg-orange-500",
    dotBg: "bg-orange-50 dark:bg-orange-900/20",
  },
  "workshop-not-enrolled": {
    dot: "bg-purple-500",
    dotBg: "bg-purple-50 dark:bg-purple-900/20",
  },
};

export default function PriorityQueue({
  leads,
  onAction,
  maxItems = 10,
}: PriorityQueueProps) {
  const [expanded, setExpanded] = useState(false);
  const allPrioritizedLeads = useMemo(
    () => computePrioritizedLeads(leads),
    [leads]
  );
  const visibleLeads = expanded ? allPrioritizedLeads : allPrioritizedLeads.slice(0, maxItems);
  const hasMore = allPrioritizedLeads.length > maxItems;

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
        <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-brand-primary" />
          Priority Queue
        </h2>
        <span className="px-2.5 py-0.5 bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 rounded-full text-sm font-medium">
          {allPrioritizedLeads.length} {allPrioritizedLeads.length === 1 ? "lead" : "leads"}
        </span>
      </div>

      {/* Items */}
      {allPrioritizedLeads.length === 0 ? (
        <div className="p-8 text-center text-gray-500 dark:text-gray-400">
          <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-green-500 opacity-70" />
          <p className="font-medium">No urgent actions — all caught up!</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 dark:divide-dark-border">
          {visibleLeads.map(({ lead, reason, reasonLabel }) => {
            const style = REASON_STYLES[reason];
            return (
              <div
                key={lead.id}
                className="flex items-center justify-between px-4 py-3 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors group"
              >
                {/* Lead info */}
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${style.dot}`}
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white text-sm truncate">
                      {formatLeadName(lead)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {reasonLabel}
                    </p>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-1 flex-shrink-0 ml-3 opacity-70 group-hover:opacity-100 transition-opacity">
                  {lead.phone && (
                    <button
                      onClick={() => onAction(lead.id, "call")}
                      className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400
                        hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition-colors"
                      title="Call"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => onAction(lead.id, "email")}
                    className="p-1.5 text-gray-400 hover:text-green-600 dark:hover:text-green-400
                      hover:bg-green-50 dark:hover:bg-green-900/20 rounded transition-colors"
                    title="Email"
                  >
                    <Mail className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onAction(lead.id, "view")}
                    className="p-1.5 text-gray-400 hover:text-brand-primary
                      hover:bg-gray-100 dark:hover:bg-dark-bg rounded transition-colors"
                    title="View lead"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {hasMore && (
        <button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="w-full px-4 py-2.5 text-sm text-brand-primary hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors border-t border-gray-100 dark:border-dark-border flex items-center justify-center gap-1"
        >
          {expanded ? "Show less" : `Show all ${allPrioritizedLeads.length} leads`}
          <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
        </button>
      )}
    </div>
  );
}
