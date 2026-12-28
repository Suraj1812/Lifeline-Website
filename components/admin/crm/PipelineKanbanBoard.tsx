/**
 * PipelineKanbanBoard Component
 * Visual kanban board showing leads organized by pipeline stage.
 * Uses HTML5 native drag-and-drop for simplicity (no library dependency).
 */
import { useState, useRef, useCallback, useMemo } from "react";
import { X } from "lucide-react";
import type { Lead, LeadStage } from "@/types/lead";
import { PROGRAM_STAGES, LOST_REASONS } from "@/types/lead";
import LeadCard from "@/components/admin/crm/LeadCard";

// ── Props ────────────────────────────────────────────────────────────────────

interface PipelineKanbanBoardProps {
  leads: Lead[];
  onStageChange: (leadId: string, newStage: string, lostReason?: string) => Promise<void>;
  onLeadClick: (leadId: string) => void;
  isLoading: boolean;
}

// ── Kanban stage definitions ─────────────────────────────────────────────────

/** Simplified stage set for the kanban view */
const KANBAN_STAGES: { id: LeadStage; label: string; headerBg: string; headerText: string; headerBorder: string; dropHighlight: string }[] = [
  {
    id: "new",
    label: "New",
    headerBg: "bg-blue-100 dark:bg-blue-900/30",
    headerText: "text-blue-700 dark:text-blue-300",
    headerBorder: "border-blue-300 dark:border-blue-700",
    dropHighlight: "ring-blue-400/50 bg-blue-50 dark:bg-blue-900/20",
  },
  {
    id: "contacted",
    label: "Contacted",
    headerBg: "bg-yellow-100 dark:bg-yellow-900/30",
    headerText: "text-yellow-700 dark:text-yellow-300",
    headerBorder: "border-yellow-300 dark:border-yellow-700",
    dropHighlight: "ring-yellow-400/50 bg-yellow-50 dark:bg-yellow-900/20",
  },
  {
    id: "qualified",
    label: "Qualified",
    headerBg: "bg-purple-100 dark:bg-purple-900/30",
    headerText: "text-purple-700 dark:text-purple-300",
    headerBorder: "border-purple-300 dark:border-purple-700",
    dropHighlight: "ring-purple-400/50 bg-purple-50 dark:bg-purple-900/20",
  },
  {
    id: "consultation-scheduled",
    label: "Consultation",
    headerBg: "bg-indigo-100 dark:bg-indigo-900/30",
    headerText: "text-indigo-700 dark:text-indigo-300",
    headerBorder: "border-indigo-300 dark:border-indigo-700",
    dropHighlight: "ring-indigo-400/50 bg-indigo-50 dark:bg-indigo-900/20",
  },
  {
    id: "enrolled",
    label: "Enrolled",
    headerBg: "bg-green-100 dark:bg-green-900/30",
    headerText: "text-green-700 dark:text-green-300",
    headerBorder: "border-green-300 dark:border-green-700",
    dropHighlight: "ring-green-400/50 bg-green-50 dark:bg-green-900/20",
  },
  {
    id: "lost",
    label: "Lost",
    headerBg: "bg-red-100 dark:bg-red-900/30",
    headerText: "text-red-700 dark:text-red-300",
    headerBorder: "border-red-300 dark:border-red-700",
    dropHighlight: "ring-red-400/50 bg-red-50 dark:bg-red-900/20",
  },
];

// ── Skeleton loader ──────────────────────────────────────────────────────────

function SkeletonCard() {
  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-lg border border-gray-200 dark:border-dark-border p-3 animate-pulse">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-2 h-2 rounded-full bg-gray-300 dark:bg-gray-600" />
        <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-24" />
        <div className="ml-auto h-3 bg-gray-200 dark:bg-gray-700 rounded w-6" />
      </div>
      <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-32 mb-1.5" />
      <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-20" />
    </div>
  );
}

function SkeletonColumn() {
  return (
    <div className="min-w-[280px] flex-shrink-0">
      <div className="p-3 rounded-t-lg bg-gray-100 dark:bg-gray-800 animate-pulse">
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20" />
      </div>
      <div className="p-2 space-y-2 bg-gray-50 dark:bg-dark-bg rounded-b-lg border border-t-0 border-gray-200 dark:border-dark-border min-h-[300px]">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}

// ── Lost Reason Modal ────────────────────────────────────────────────────────

const LOST_REASON_OPTIONS = LOST_REASONS.map((r) => ({
  value: r.toLowerCase().replace(/[\s\/]+/g, '-'),
  label: r,
}));

function LostReasonModal({
  onConfirm,
  onCancel,
  isSaving,
}: {
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  isSaving: boolean;
}) {
  const [reason, setReason] = useState("");

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Mark Lead as Lost
          </h3>
          <button
            onClick={onCancel}
            className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Why did this lead not convert? This helps improve future follow-ups.
        </p>

        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
            bg-white dark:bg-dark-bg text-gray-900 dark:text-white mb-4
            focus:outline-none focus:ring-2 focus:ring-brand-primary"
        >
          <option value="">Select a reason...</option>
          {LOST_REASON_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(reason)}
            disabled={isSaving}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700
              disabled:opacity-50 transition-colors"
          >
            {isSaving ? "Saving..." : "Mark as Lost"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────

export default function PipelineKanbanBoard({
  leads,
  onStageChange,
  onLeadClick,
  isLoading,
}: PipelineKanbanBoardProps) {
  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  const [lostModal, setLostModal] = useState<{ leadId: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Ref to track the drag data across event handlers
  const dragDataRef = useRef<string | null>(null);

  // ── Group leads by stage ───────────────────────────────────────────────────

  const leadsByStage = useMemo(() => {
    const groups: Record<string, Lead[]> = {};
    for (const stage of KANBAN_STAGES) {
      groups[stage.id] = [];
    }
    for (const lead of leads) {
      if (groups[lead.stage]) {
        groups[lead.stage].push(lead);
      } else {
        // Leads in stages not in KANBAN_STAGES (e.g. consultation-done, proposal-sent)
        // get bucketed into the closest visible column
        if (lead.stage === "consultation-done" || lead.stage === "proposal-sent") {
          // These are between consultation-scheduled and enrolled
          groups["consultation-scheduled"]?.push(lead);
        } else {
          groups["new"]?.push(lead);
        }
      }
    }
    // Sort each group by score descending
    for (const key of Object.keys(groups)) {
      groups[key].sort((a, b) => b.score - a.score);
    }
    return groups;
  }, [leads]);

  // ── HTML5 Drag handlers ────────────────────────────────────────────────────

  const handleDragStart = useCallback((e: React.DragEvent, leadId: string) => {
    dragDataRef.current = leadId;
    setDraggedLeadId(leadId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", leadId);
    // Slight delay for the browser to capture the drag image before we apply opacity
    requestAnimationFrame(() => {
      // The isDragging prop on the card handles visual feedback
    });
  }, []);

  const handleDragEnd = useCallback(() => {
    dragDataRef.current = null;
    setDraggedLeadId(null);
    setOverColumnId(null);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setOverColumnId(stageId);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent, stageId: string) => {
    // Only clear if we're actually leaving the column (not entering a child)
    const relatedTarget = e.relatedTarget as HTMLElement | null;
    const currentTarget = e.currentTarget as HTMLElement;
    if (!relatedTarget || !currentTarget.contains(relatedTarget)) {
      setOverColumnId((prev) => (prev === stageId ? null : prev));
    }
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent, targetStage: string) => {
      e.preventDefault();
      const leadId = e.dataTransfer.getData("text/plain") || dragDataRef.current;
      setOverColumnId(null);
      setDraggedLeadId(null);
      dragDataRef.current = null;

      if (!leadId) return;

      const lead = leads.find((l) => l.id === leadId);
      if (!lead || lead.stage === targetStage) return;

      // If dropping to "lost", show the lost reason modal
      if (targetStage === "lost") {
        setLostModal({ leadId });
        return;
      }

      try {
        setIsSaving(true);
        await onStageChange(leadId, targetStage);
      } catch (error: unknown) {
        if (error instanceof Error) {
          console.error("Failed to change lead stage:", error.message);
        }
      } finally {
        setIsSaving(false);
      }
    },
    [leads, onStageChange]
  );

  // ── Lost modal handlers ────────────────────────────────────────────────────

  const handleLostConfirm = useCallback(
    async (reason: string) => {
      if (!lostModal) return;
      try {
        setIsSaving(true);
        await onStageChange(lostModal.leadId, "lost", reason || undefined);
        setLostModal(null);
      } catch (error: unknown) {
        if (error instanceof Error) {
          console.error("Failed to mark lead as lost:", error.message);
        }
      } finally {
        setIsSaving(false);
      }
    },
    [lostModal, onStageChange]
  );

  const handleLostCancel = useCallback(() => {
    setLostModal(null);
  }, []);

  // ── Loading state ──────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max">
          {KANBAN_STAGES.map((stage) => (
            <SkeletonColumn key={stage.id} />
          ))}
        </div>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
      <div className="overflow-x-auto pb-4 -mx-1 px-1">
        <div className="flex gap-4 min-w-max">
          {KANBAN_STAGES.map((stage) => {
            const stageLeads = leadsByStage[stage.id] || [];
            const isOver = overColumnId === stage.id && draggedLeadId !== null;

            return (
              <div key={stage.id} className="min-w-[280px] w-[280px] flex-shrink-0 flex flex-col">
                {/* Column header */}
                <div
                  className={`
                    px-3 py-2.5 rounded-t-lg border-b-2
                    ${stage.headerBg} ${stage.headerBorder}
                  `}
                >
                  <div className="flex items-center justify-between">
                    <h3 className={`text-sm font-semibold ${stage.headerText}`}>
                      {stage.label}
                    </h3>
                    <span
                      className={`
                        inline-flex items-center justify-center min-w-[22px] h-[22px]
                        px-1.5 text-xs font-bold rounded-full
                        ${stage.headerBg} ${stage.headerText}
                      `}
                    >
                      {stageLeads.length}
                    </span>
                  </div>
                </div>

                {/* Column body — drop zone */}
                <div
                  onDragOver={(e) => handleDragOver(e, stage.id)}
                  onDragLeave={(e) => handleDragLeave(e, stage.id)}
                  onDrop={(e) => handleDrop(e, stage.id)}
                  className={`
                    flex-1 min-h-[300px] max-h-[calc(100vh-280px)] overflow-y-auto
                    p-2 space-y-2 rounded-b-lg
                    border border-t-0 border-gray-200 dark:border-dark-border
                    bg-gray-50 dark:bg-dark-bg
                    transition-all duration-150
                    ${isOver ? `ring-2 ${stage.dropHighlight}` : ""}
                  `}
                >
                  {stageLeads.length === 0 ? (
                    <div
                      className={`
                        flex items-center justify-center h-24
                        text-xs text-gray-400 dark:text-gray-500
                        border-2 border-dashed border-gray-200 dark:border-dark-border
                        rounded-lg
                        ${isOver ? "border-brand-primary/40 text-brand-primary" : ""}
                      `}
                    >
                      {isOver ? "Drop here" : "No leads"}
                    </div>
                  ) : (
                    stageLeads.map((lead) => (
                      <div
                        key={lead.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, lead.id)}
                        onDragEnd={handleDragEnd}
                        className="cursor-grab active:cursor-grabbing"
                      >
                        <LeadCard
                          lead={lead}
                          onClick={() => onLeadClick(lead.id)}
                          isDragging={draggedLeadId === lead.id}
                        />
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lost reason modal */}
      {lostModal && (
        <LostReasonModal
          onConfirm={handleLostConfirm}
          onCancel={handleLostCancel}
          isSaving={isSaving}
        />
      )}
    </>
  );
}
