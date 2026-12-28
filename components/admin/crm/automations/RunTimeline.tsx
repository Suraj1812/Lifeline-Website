/**
 * RunTimeline — the detailed, step-by-step view of a single automation run.
 * Fetches GET /:id/runs/:runId/timeline and renders a header (contact, automation, status,
 * version, dry-run badge, timings, step count) above an ordered vertical timeline of steps.
 * Self-contained: owns its own loading / empty / error states. Uses the `.on-crm` design tokens.
 */
import { useEffect, useState } from "react";
import {
  Loader2, Zap, Mail, MessageCircle, MessageSquare, BellRing, Tag, GitBranch, Split, UserPlus,
  Webhook, Clock, CornerUpLeft, Flag, Square, Circle, SlidersHorizontal, type LucideIcon,
} from "lucide-react";
import { automationsGraphApi, type RunTimeline as RunTimelineData } from "@/services/automationsGraphApi";
import { NODE_META } from "./nodeCatalog";
import { fmtTs, relTs } from "./runTime";
import type { NodeType } from "@/types/automationGraph";

interface Props {
  automationId: string;
  runId: string;
}

const STATUS_STYLES: Record<string, string> = {
  active: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
  completed: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  circuit_tripped: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  cancelled: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
};

/** Icon per node type (independent of the palette catalog so the run log reads its own way). */
const STEP_ICON: Record<NodeType, LucideIcon> = {
  trigger: Zap,
  "send-email": Mail,
  "send-whatsapp": MessageCircle,
  "send-sms": MessageSquare,
  "notify-staff": BellRing,
  "add-tag": Tag,
  "remove-tag": Tag,
  "change-stage": GitBranch,
  "change-field": SlidersHorizontal,
  "assign-to": UserPlus,
  webhook: Webhook,
  condition: GitBranch,
  split: GitBranch,
  fork: Split,
  wait: Clock,
  "go-to": CornerUpLeft,
  goal: Flag,
  end: Square,
  "create-task": Circle,
};

const DELIVERY_STYLES: Record<string, string> = {
  sent: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
  failed: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
  sending: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  would_send: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
};

/** "sent" only means the mail/SMS service accepted it — never say "delivered". */
const DELIVERY_LABEL: Record<string, string> = {
  sent: "Sent (accepted by the mail service)",
  failed: "Failed",
  sending: "Sending",
  would_send: "Would send (dry run)",
};

/** Failed / skipped steps (action_failed / action_skipped events). */
function stepProblem(step: RunTimelineData["steps"][number]): { kind: "failed" | "skipped"; detail?: string } | null {
  if (step.event === "action_failed" || step.outcome === "failed") return { kind: "failed", detail: step.detail };
  if (step.event === "action_skipped" || step.outcome === "skipped") return { kind: "skipped", detail: step.detail };
  return null;
}

function StatusPill({ status }: { status: string }) {
  return (
    <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${STATUS_STYLES[status] || "bg-gray-100 text-gray-600"}`}>
      {(status || "—").replace(/_/g, " ")}
    </span>
  );
}

export default function RunTimeline({ automationId, runId }: Props) {
  const [data, setData] = useState<RunTimelineData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErrMsg(null);
    automationsGraphApi
      .getRunTimeline(automationId, runId)
      .then((res) => { if (alive) setData(res); })
      .catch((e) => { if (alive) setErrMsg(e instanceof Error ? e.message : "Couldn't load run timeline"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [automationId, runId]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 justify-center py-10 text-[var(--on-text-muted)]">
        <Loader2 className="animate-spin" size={16} /> Loading run…
      </div>
    );
  }

  if (errMsg) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 text-[12px] px-4 py-3">
        {errMsg}
      </div>
    );
  }

  if (!data) {
    return <div className="py-10 text-center text-[13px] text-[var(--on-text-muted)]">Run not found.</div>;
  }

  const { run, steps } = data;

  return (
    <div className="on-crm">
      {/* Header */}
      <div className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4 mb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-[var(--on-text)] truncate">
              {run.contactName?.trim() || "Contact"}
            </div>
            <div className="text-[12px] text-[var(--on-text-muted)] truncate">{run.automationName}</div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {run.testMode && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold uppercase tracking-wide">
                Dry-run
              </span>
            )}
            <StatusPill status={run.status} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--on-text-muted)]">
          {typeof run.versionRan === "number" && <span>Version v{run.versionRan}</span>}
          <span>Started {fmtTs(run.startedAt)}</span>
          {run.completedAt && <span>Completed {fmtTs(run.completedAt)}</span>}
          <span>{run.stepCount} {run.stepCount === 1 ? "step" : "steps"}</span>
        </div>
      </div>

      {/* Steps */}
      {steps.length === 0 ? (
        <div className="py-10 text-center text-[13px] text-[var(--on-text-muted)]">No step details for this run.</div>
      ) : (
        <ol className="relative">
          {steps.map((step, i) => {
            const Icon = STEP_ICON[step.nodeType] || Circle;
            const color = NODE_META[step.nodeType]?.color || "#64748b";
            const isLast = i === steps.length - 1;
            const problem = stepProblem(step);
            return (
              <li key={`${step.seq}-${step.nodeId}`} className="relative flex gap-3 pb-4">
                {/* Connector rail */}
                {!isLast && <span className="absolute left-[15px] top-8 bottom-0 w-px bg-[var(--on-border)]" aria-hidden />}
                {/* Icon */}
                <span
                  className="relative z-10 flex items-center justify-center w-8 h-8 rounded-full shrink-0"
                  style={{ background: `${color}1a`, color }}
                >
                  <Icon size={15} />
                </span>
                {/* Body */}
                <div className="min-w-0 flex-1 pt-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13px] text-[var(--on-text)] font-medium break-words">{step.label}</span>
                    {step.delivery && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${DELIVERY_STYLES[step.delivery.status] || "bg-gray-100 text-gray-600"}`}>
                        {DELIVERY_LABEL[step.delivery.status] || step.delivery.status}
                      </span>
                    )}
                    {problem && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${problem.kind === "failed" ? DELIVERY_STYLES.failed : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"}`}>
                        {problem.kind === "failed" ? "Failed" : "Skipped"}
                      </span>
                    )}
                  </div>
                  {problem?.detail && (
                    <div className={`text-[12px] mt-0.5 ${problem.kind === "failed" ? "text-red-600" : "text-[var(--on-text-muted)]"}`}>
                      {problem.detail}
                    </div>
                  )}
                  <div className="text-[11px] text-[var(--on-text-muted)] mt-0.5" title={fmtTs(step.ts)}>
                    {relTs(step.ts)}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
