/**
 * AutomationLogs Component
 * Timeline view of automation execution runs
 */
import { useState, useEffect } from "react";
import type { ElementType } from "react";
import {
  Clock,
  Check,
  X,
  Loader2,
  Mail,
  Tag,
  ArrowRight,
  GitBranch,
  Timer,
  AlertCircle,
  Pause,
  User,
} from "lucide-react";
import { firestoreCRMAutomationsApi } from "../../../services/firestoreCRMAutomations";
import type { AutomationRun, ActionResult } from "../../../types/automation";
import { formatWaitDuration } from "../../../types/automation";

interface AutomationLogsProps {
  automationId?: string;
}

const STATUS_CONFIG = {
  running: { icon: Loader2, color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-900/20', label: 'Running', animate: true },
  waiting: { icon: Pause, color: 'text-yellow-500', bg: 'bg-yellow-50 dark:bg-yellow-900/20', label: 'Waiting', animate: false },
  completed: { icon: Check, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/20', label: 'Completed', animate: false },
  failed: { icon: X, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20', label: 'Failed', animate: false },
  cancelled: { icon: X, color: 'text-gray-400', bg: 'bg-gray-50 dark:bg-gray-800', label: 'Cancelled', animate: false },
};

const ACTION_ICONS: Record<string, ElementType> = {
  'send-email': Mail,
  'add-tag': Tag,
  'remove-tag': Tag,
  'change-stage': ArrowRight,
  'check-condition': GitBranch,
  'wait': Timer,
  'assign-to': User,
};

export default function AutomationLogs({ automationId }: AutomationLogsProps) {
  const [runs, setRuns] = useState<AutomationRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedRunId, setExpandedRunId] = useState<string | null>(null);

  useEffect(() => {
    loadRuns();
  }, [automationId]);

  const loadRuns = async () => {
    setLoading(true);
    try {
      const data = await firestoreCRMAutomationsApi.listRuns(automationId, 50);
      setRuns(data);
    } catch (error) {
      console.error("Error loading runs:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelRun = async (runId: string) => {
    if (!confirm("Cancel this automation run?")) return;
    await firestoreCRMAutomationsApi.cancelRun(runId);
    loadRuns();
  };

  const formatTime = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-brand-primary" />
      </div>
    );
  }

  if (runs.length === 0) {
    return (
      <div className="text-center py-12">
        <Clock className="w-10 h-10 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
        <p className="text-gray-500 dark:text-gray-400">No automation runs yet</p>
        <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
          Runs will appear here when automations are triggered
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {runs.map(run => {
        const statusConfig = STATUS_CONFIG[run.status] || STATUS_CONFIG.running;
        const StatusIcon = statusConfig.icon;
        const isExpanded = expandedRunId === run.id;

        return (
          <div
            key={run.id}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden"
          >
            {/* Run header */}
            <button
              onClick={() => setExpandedRunId(isExpanded ? null : run.id)}
              className="w-full p-4 flex items-center gap-3 text-left hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
            >
              <div className={`p-2 rounded-full ${statusConfig.bg}`}>
                <StatusIcon className={`w-4 h-4 ${statusConfig.color} ${statusConfig.animate ? 'animate-spin' : ''}`} />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-gray-900 dark:text-white truncate">
                    {run.automationName}
                  </span>
                  <span className={`px-2 py-0.5 text-xs rounded ${statusConfig.bg} ${statusConfig.color}`}>
                    {statusConfig.label}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  <span>{run.leadEmail || run.leadName}</span>
                  <span>{formatTime(run.startedAt)}</span>
                  {run.totalActions > 0 && (
                    <span>Step {Math.min(run.currentActionIndex + 1, run.totalActions)}/{run.totalActions}</span>
                  )}
                </div>
              </div>

              {(run.status === 'running' || run.status === 'waiting') && (
                <button
                  onClick={(e) => { e.stopPropagation(); handleCancelRun(run.id); }}
                  className="px-2 py-1 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                >
                  Cancel
                </button>
              )}
            </button>

            {/* Expanded timeline */}
            {isExpanded && (
              <div className="px-4 pb-4 pt-1 border-t border-gray-100 dark:border-dark-border">
                <div className="ml-4 border-l-2 border-gray-200 dark:border-dark-border pl-4 space-y-3">
                  {run.actionResults.map((result, idx) => (
                    <ActionResultItem key={idx} result={result} />
                  ))}

                  {/* Show pending steps */}
                  {run.status === 'waiting' && (
                    <div className="flex items-center gap-2 text-gray-400 text-sm">
                      <Timer className="w-4 h-4" />
                      <span>Waiting for next step...</span>
                    </div>
                  )}
                </div>

                {run.error && (
                  <div className="mt-3 p-2 bg-red-50 dark:bg-red-900/20 rounded text-sm text-red-600 dark:text-red-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" />
                    {run.error}
                  </div>
                )}

                <div className="mt-3 text-xs text-gray-400">
                  Triggered by: {run.triggeredBy} | Started: {formatTime(run.startedAt)}
                  {run.completedAt && ` | Completed: ${formatTime(run.completedAt)}`}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ActionResultItem({ result }: { result: ActionResult }) {
  const Icon = ACTION_ICONS[result.actionType] || Clock;
  const isExecuted = result.status === 'executed';
  const isFailed = result.status === 'failed';
  const isSkipped = result.status === 'skipped';

  return (
    <div className="flex items-start gap-2">
      <div className={`mt-0.5 ${isExecuted ? 'text-green-500' : isFailed ? 'text-red-500' : 'text-gray-400'}`}>
        {isExecuted ? <Check className="w-4 h-4" /> : isFailed ? <X className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
      </div>
      <div className="flex-1">
        <div className="text-sm text-gray-700 dark:text-gray-300">
          {getActionLabel(result)}
        </div>
        {result.result && (
          <div className="text-xs text-gray-400 mt-0.5">
            {formatActionResult(result)}
          </div>
        )}
        {result.error && (
          <div className="text-xs text-red-500 mt-0.5">{result.error}</div>
        )}
        {result.executedAt && (
          <div className="text-xs text-gray-400 mt-0.5">
            {new Date(result.executedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
          </div>
        )}
      </div>
    </div>
  );
}

function getActionLabel(result: ActionResult): string {
  switch (result.actionType) {
    case 'send-email': return 'Send Email';
    case 'add-tag': return `Add Tag: ${result.result?.tagName || ''}`;
    case 'remove-tag': return `Remove Tag: ${result.result?.tagName || ''}`;
    case 'change-stage': return `Change Stage: ${result.result?.fromStage || ''} → ${result.result?.toStage || ''}`;
    case 'check-condition':
      return `Condition: ${result.result?.field || ''} ${result.result?.operator || ''} "${result.result?.value || ''}" → ${result.branchTaken === 'true' ? 'TRUE' : 'FALSE'}`;
    case 'wait': return 'Wait';
    case 'assign-to': return `Assign To: ${result.result?.userName || ''}`;
    default: return result.actionType;
  }
}

function formatActionResult(result: ActionResult): string {
  if (result.actionType === 'send-email' && result.result?.messageId) {
    return `Delivered (${result.result.messageId.slice(0, 20)}...)`;
  }
  if (result.status === 'skipped' && result.result?.reason) {
    return `Skipped: ${result.result.reason}`;
  }
  return '';
}
