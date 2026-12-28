/**
 * StageSelector Component
 * Visual pipeline stage selector with click-to-change
 */
import { useState } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import type { LeadStage, PipelineType } from "../../../types/lead";
import { PIPELINE_STAGES, getStageConfig } from "../../../types/lead";

interface StageSelectorProps {
  currentStage: LeadStage;
  pipeline?: PipelineType;
  onChange: (stage: LeadStage, lostReason?: string) => Promise<void>;
  disabled?: boolean;
  compact?: boolean;
}

export default function StageSelector({
  currentStage,
  pipeline = 'program',
  onChange,
  disabled = false,
  compact = false,
}: StageSelectorProps) {
  const [isChanging, setIsChanging] = useState(false);
  const [showLostModal, setShowLostModal] = useState(false);
  const [lostReason, setLostReason] = useState("");
  const [pendingStage, setPendingStage] = useState<LeadStage | null>(null);

  const stages = PIPELINE_STAGES[pipeline];
  // Filter out lost from main pipeline view
  const pipelineStages = stages.filter((s) => s.id !== "lost");
  const currentConfig = getStageConfig(currentStage, pipeline);

  const handleStageClick = async (stage: LeadStage) => {
    if (disabled || stage === currentStage) return;

    // Show lost reason modal if moving to lost
    if (stage === "lost") {
      setPendingStage(stage);
      setShowLostModal(true);
      return;
    }

    try {
      setIsChanging(true);
      await onChange(stage);
    } catch (error) {
      console.error("Failed to change stage:", error);
    } finally {
      setIsChanging(false);
    }
  };

  const handleLostConfirm = async () => {
    if (!pendingStage) return;

    try {
      setIsChanging(true);
      await onChange(pendingStage, lostReason);
      setShowLostModal(false);
      setLostReason("");
      setPendingStage(null);
    } catch (error) {
      console.error("Failed to change stage:", error);
    } finally {
      setIsChanging(false);
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1">
        <span
          className={`
            px-2 py-1 rounded text-xs font-medium
            ${currentConfig.bgColor} ${currentConfig.color}
          `}
        >
          {currentConfig.label}
        </span>
        <select
          value={currentStage}
          onChange={(e) => handleStageClick(e.target.value as LeadStage)}
          disabled={disabled || isChanging}
          className="text-xs border border-gray-200 dark:border-dark-border rounded px-1 py-0.5
            bg-white dark:bg-dark-bg text-gray-700 dark:text-gray-300
            disabled:opacity-50"
        >
          {stages.map((stage) => (
            <option key={stage.id} value={stage.id}>
              {stage.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <>
      {/* Pipeline visualization */}
      <div className="relative">
        <div className="flex items-center overflow-x-auto pb-2">
          {pipelineStages.map((stage, index) => {
            const isActive = stage.id === currentStage;
            const isPast = stage.order < (getStageConfig(currentStage).order || 0);
            const isLost = currentStage === "lost";

            return (
              <div key={stage.id} className="flex items-center">
                {/* Stage button */}
                <button
                  onClick={() => handleStageClick(stage.id)}
                  disabled={disabled || isChanging}
                  className={`
                    relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium
                    transition-all duration-200 whitespace-nowrap
                    ${disabled || isChanging ? "cursor-not-allowed opacity-50" : "cursor-pointer"}
                    ${
                      isActive && !isLost
                        ? `${stage.bgColor} ${stage.color} ring-2 ring-offset-2 ring-${stage.color.split("-")[1]}-400`
                        : isPast && !isLost
                        ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                    }
                  `}
                >
                  {isPast && !isLost && <Check className="w-3.5 h-3.5" />}
                  <span>{stage.label}</span>
                </button>

                {/* Arrow connector */}
                {index < pipelineStages.length - 1 && (
                  <ChevronRight className="w-4 h-4 mx-1 text-gray-300 dark:text-gray-600 flex-shrink-0" />
                )}
              </div>
            );
          })}

          {/* Mark as Lost button */}
          <div className="flex items-center ml-2 pl-2 border-l border-gray-200 dark:border-dark-border">
            <button
              onClick={() => handleStageClick("lost")}
              disabled={disabled || isChanging || currentStage === "lost"}
              className={`
                px-3 py-2 rounded-lg text-sm font-medium transition-all
                ${
                  currentStage === "lost"
                    ? "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 ring-2 ring-offset-2 ring-red-400"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20"
                }
                ${disabled || isChanging ? "cursor-not-allowed opacity-50" : "cursor-pointer"}
              `}
            >
              <X className="w-4 h-4 inline mr-1" />
              Lost
            </button>
          </div>
        </div>
      </div>

      {/* Lost reason modal */}
      {showLostModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Mark Lead as Lost
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
              Why did this lead not convert? This helps improve future follow-ups.
            </p>
            <select
              value={lostReason}
              onChange={(e) => setLostReason(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white mb-4
                focus:outline-none focus:ring-2 focus:ring-brand-primary"
            >
              <option value="">Select a reason...</option>
              <option value="not-interested">Not interested</option>
              <option value="budget">Budget constraints</option>
              <option value="timing">Bad timing</option>
              <option value="competitor">Went with competitor</option>
              <option value="no-response">No response / Unresponsive</option>
              <option value="wrong-fit">Not a good fit</option>
              <option value="other">Other</option>
            </select>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowLostModal(false);
                  setLostReason("");
                  setPendingStage(null);
                }}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleLostConfirm}
                disabled={isChanging}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700
                  disabled:opacity-50 transition-colors"
              >
                {isChanging ? "Saving..." : "Mark as Lost"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Compact badge version for tables
export function StageBadge({ stage, pipeline }: { stage: LeadStage; pipeline?: PipelineType }) {
  const config = getStageConfig(stage, pipeline);

  return (
    <span
      className={`
        inline-flex items-center px-2 py-0.5 rounded text-xs font-medium
        ${config.bgColor} ${config.color}
      `}
    >
      {config.label}
    </span>
  );
}
