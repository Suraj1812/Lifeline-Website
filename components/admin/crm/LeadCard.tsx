/**
 * LeadCard Component
 * Compact card showing key lead info, used in the pipeline kanban board.
 * Uses HTML5 drag-and-drop (no library dependency).
 */
import { Phone, AlertTriangle } from "lucide-react";
import type { Lead } from "@/types/lead";
import {
  getTemperatureConfig,
  formatLeadName,
  getSourceConfig,
} from "@/types/lead";

interface LeadCardProps {
  lead: Lead;
  onClick: () => void;
  isDragging?: boolean;
}

/** Returns a human-readable relative time string ("just now", "3 days ago", etc.) */
function relativeTime(isoDate: string | undefined): string {
  if (!isoDate) return "";
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  const diffMs = now - then;
  if (diffMs < 0) return "just now";

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;

  const years = Math.floor(months / 12);
  return `${years}y ago`;
}

/** Number of days since the lead entered the current stage */
function daysInStage(stageChangedAt: string | undefined): number {
  if (!stageChangedAt) return 0;
  const diffMs = Date.now() - new Date(stageChangedAt).getTime();
  return Math.floor(diffMs / 86_400_000);
}

const TEMPERATURE_BORDER: Record<string, string> = {
  hot: "border-l-red-500",
  warm: "border-l-orange-500",
  cold: "border-l-blue-500",
};

export default function LeadCard({ lead, onClick, isDragging }: LeadCardProps) {
  const tempConfig = getTemperatureConfig(lead.temperature);
  const sourceConfig = getSourceConfig(lead.source);
  const stale = daysInStage(lead.stageChangedAt) > 7;
  const lastActivity = lead.lastContactedAt || lead.updatedAt;
  const borderColor = TEMPERATURE_BORDER[lead.temperature] || "border-l-gray-300";

  return (
    <div
      onClick={onClick}
      className={`
        bg-white dark:bg-dark-bgSecondary rounded-lg
        border border-gray-200 dark:border-dark-border
        border-l-[3px] ${borderColor}
        px-3 py-2.5 cursor-pointer select-none
        transition-all duration-150
        hover:shadow-md hover:-translate-y-0.5
        ${isDragging ? "opacity-40 shadow-xl ring-2 ring-brand-primary/40 scale-[1.02]" : ""}
      `}
    >
      {/* Row 1: Temperature dot + Name + Score */}
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${
              lead.temperature === "hot"
                ? "bg-red-500"
                : lead.temperature === "warm"
                ? "bg-amber-500"
                : "bg-blue-500"
            }`}
            title={tempConfig.label}
          />
          <h4 className="font-medium text-sm text-gray-900 dark:text-white truncate">
            {formatLeadName(lead)}
          </h4>
          {stale && (
            <AlertTriangle
              className="w-3.5 h-3.5 text-amber-500 flex-shrink-0"
              title="Stale — over 7 days in this stage"
            />
          )}
        </div>
        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap tabular-nums">
          {lead.score}
        </span>
      </div>

      {/* Row 2: Source + relative time */}
      <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 mb-1">
        <span className="truncate">{sourceConfig.label}{lead.sourceDetail ? ` · ${lead.sourceDetail}` : ''}</span>
        {lastActivity && (
          <>
            <span className="text-gray-300 dark:text-gray-600">&middot;</span>
            <span className="whitespace-nowrap">{relativeTime(lastActivity)}</span>
          </>
        )}
      </div>

      {/* Row 3: Program interest (if set) */}
      {lead.programInterest && (
        <div className="text-xs text-gray-600 dark:text-gray-300 truncate mb-1">
          {lead.programInterest}
        </div>
      )}

      {/* Row 4: Phone (truncated) */}
      {lead.phone && (
        <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
          <Phone className="w-3 h-3 flex-shrink-0" />
          <span className="truncate">{lead.phone}</span>
        </div>
      )}
    </div>
  );
}
