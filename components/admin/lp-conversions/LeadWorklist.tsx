/**
 * LeadWorklist — expandable card list on /admin/lp-conversions.
 *
 * Each card collapsed: name, contact, campaign/LP, stage, calls/notes counts, enrolled badge.
 * Click anywhere on the card header (or chevron) to expand → recent calls
 * (outcome/duration/agent/when), recent notes (content/agent/when), enrollment
 * details, and action buttons.
 *
 * Reuses existing LogCallModal + AddNoteModal (no changes to those files).
 */
import React, { useState } from "react";
import {
  Phone, FileText, ExternalLink, Mail, Tag, ChevronDown, ChevronLeft, ChevronRight,
  Check, Sparkles, GraduationCap, CalendarClock, MousePointer, ClipboardCheck, PhoneCall, PhoneIncoming,
  MessageSquareQuote, Megaphone,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { LeadTimeline, WorklistRow } from "@/types/lpConversions";
import { hearAboutUsLabel } from "@/constants/hearAboutUs";

interface Props {
  rows: WorklistRow[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  loading: boolean;
  onPageChange: (page: number) => void;
  onMutated: () => void;
}

function fmtDurationMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return "—";
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

function fmtTimestamp(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

interface TimelineProps {
  timeline: LeadTimeline;
}

function VisitToCallTimeline({ timeline }: TimelineProps) {
  const t = timeline;
  const milestones: Array<{
    icon: typeof MousePointer;
    label: string;
    at: string | null;
    durationFromPrev: number | null;
    durationLabel: string;
  }> = [
    {
      icon: MousePointer,
      label: "Landed",
      at: t.firstLandedAt,
      durationFromPrev: null,
      durationLabel: "",
    },
    {
      icon: ClipboardCheck,
      label: "Form filled",
      at: t.formFilledAt,
      durationFromPrev: t.timeToFillMs,
      durationLabel: "time on LP",
    },
    {
      icon: PhoneCall,
      label: "Call attempted",
      at: t.firstCallAttemptedAt,
      durationFromPrev: t.timeToFirstCallMs,
      durationLabel: "fill → call",
    },
    {
      icon: PhoneIncoming,
      label: "Connected",
      at: t.firstCallConnectedAt,
      durationFromPrev: t.timeToConnectMs,
      durationLabel: "attempt → connect",
    },
    {
      icon: GraduationCap,
      label: "Enrolled",
      at: t.firstEnrolledAt,
      durationFromPrev: t.timeToEnrollMs,
      durationLabel: "fill → enroll",
    },
  ];

  return (
    <section>
      <h4 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-3 flex items-center gap-1.5">
        <CalendarClock className="w-3 h-3" /> Visit-to-call timeline
      </h4>
      {/* Desktop: horizontal 5-step ribbon. Mobile: vertical stack. */}
      <div className="hidden md:grid grid-cols-9 items-start gap-x-1 gap-y-2 px-2">
        {milestones.map((m, idx) => {
          const reached = !!m.at;
          const Icon = m.icon;
          return (
            <React.Fragment key={m.label}>
              {/* Milestone node */}
              <div className="col-span-1 flex flex-col items-center text-center">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                    reached
                      ? "bg-brand-primary/10 border-brand-primary text-brand-primary"
                      : "bg-gray-50 dark:bg-gray-800/40 border-gray-200 dark:border-dark-border text-gray-400 dark:text-gray-600"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`mt-1 text-[11px] font-medium ${reached ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-gray-500"}`}>
                  {m.label}
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight" title={m.at || ""}>
                  {fmtTimestamp(m.at)}
                </span>
              </div>
              {/* Connector + duration */}
              {idx < milestones.length - 1 && (
                <div className="col-span-1 flex flex-col items-center pt-4">
                  <div className={`w-full h-px ${milestones[idx + 1].at ? "bg-brand-primary/40" : "bg-gray-200 dark:bg-dark-border/60"}`} />
                  <span className="text-[10px] text-gray-500 dark:text-gray-400 mt-1 tabular-nums">
                    {fmtDurationMs(milestones[idx + 1].durationFromPrev)}
                  </span>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
      {/* Mobile: vertical stack */}
      <ol className="md:hidden space-y-2">
        {milestones.map((m, idx) => {
          const reached = !!m.at;
          const Icon = m.icon;
          return (
            <li key={m.label} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center border shrink-0 ${
                    reached
                      ? "bg-brand-primary/10 border-brand-primary text-brand-primary"
                      : "bg-gray-50 dark:bg-gray-800/40 border-gray-200 dark:border-dark-border text-gray-400 dark:text-gray-600"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                {idx < milestones.length - 1 && (
                  <div className={`w-px flex-1 my-1 min-h-[16px] ${milestones[idx + 1].at ? "bg-brand-primary/40" : "bg-gray-200 dark:bg-dark-border/60"}`} />
                )}
              </div>
              <div className="flex-1 min-w-0 pb-2">
                <div className="flex items-baseline justify-between flex-wrap gap-x-2">
                  <span className={`text-xs font-medium ${reached ? "text-gray-900 dark:text-white" : "text-gray-400 dark:text-gray-500"}`}>
                    {m.label}
                  </span>
                  <span className="text-[11px] text-gray-500 dark:text-gray-400">{fmtTimestamp(m.at)}</span>
                </div>
                {m.durationFromPrev !== null && idx > 0 && (
                  <span className="text-[10px] text-gray-400 dark:text-gray-500">
                    {m.durationLabel}: {fmtDurationMs(m.durationFromPrev)}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {!t.firstLandedAt && (
        <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-2 italic">
          "Landed" timestamp requires a tracked journey session. Older leads (before journey tracking went live) won't have this.
        </p>
      )}
    </section>
  );
}

function relativeTime(iso: string): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 0) return "now";
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}

const STAGE_TONES: Record<string, string> = {
  new: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  contacted: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  qualified: "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
  "consultation-scheduled": "bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
  "consultation-done": "bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300",
  "proposal-sent": "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300",
  enrolled: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  purchased: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  lost: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
};

function StageBadge({ stage }: { stage: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium ${STAGE_TONES[stage] || "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"}`}>
      {stage}
    </span>
  );
}

/**
 * Read-only indicator that a lead is synced into Dialpad as a contact.
 * Green + contact id on success; red on sync error; grey "pending" until first sync.
 */
function DialpadChip({ contactId, syncedAt, syncError }: { contactId?: string; syncedAt?: string; syncError?: string }) {
  if (contactId || syncedAt) {
    return (
      <span
        title={contactId ? `Synced to Dialpad · contact ${contactId}` : "Synced to Dialpad"}
        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
      >
        <Check className="w-2.5 h-2.5" /> Dialpad
      </span>
    );
  }
  if (syncError) {
    return (
      <span
        title={`Dialpad sync error: ${syncError}`}
        className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"
      >
        Dialpad: error
      </span>
    );
  }
  return (
    <span
      title="Not yet synced to Dialpad"
      className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
    >
      Dialpad: pending
    </span>
  );
}

interface CardProps {
  row: WorklistRow;
  expanded: boolean;
  onToggle: () => void;
  onOpenDetail: () => void;
}

const LeadCard: React.FC<CardProps> = ({ row, expanded, onToggle, onOpenDetail }) => {
  return (
    <div className="border-b border-gray-100 dark:border-dark-border/40 last:border-b-0">
      {/* Header (always visible, clickable) */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-4 py-3 sm:px-5 sm:py-4 text-left hover:bg-gray-50 dark:hover:bg-gray-800/40 transition flex items-start gap-3"
      >
        {/* Chevron */}
        <ChevronDown
          className={`w-4 h-4 mt-1 text-gray-400 dark:text-gray-500 transition-transform shrink-0 ${expanded ? "rotate-0" : "-rotate-90"}`}
        />

        {/* Main row */}
        <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-start">
          {/* Name + assignedTo (4 cols) */}
          <div className="md:col-span-3 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-gray-900 dark:text-white truncate">
                {row.firstName} {row.lastName}
              </span>
              {row.isEnrolled && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/30 px-1.5 py-0.5 rounded">
                  <Check className="w-2.5 h-2.5" /> enrolled
                </span>
              )}
            </div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">
              {row.assignedToName || "unassigned"} · {relativeTime(row.createdAt)}
            </div>
          </div>

          {/* Contact (3 cols) */}
          <div className="md:col-span-3 min-w-0">
            {row.phone && (
              <a
                href={`tel:${row.phone}`}
                onClick={(e) => e.stopPropagation()}
                className="block text-xs text-brand-primary hover:underline truncate"
                title={row.phone}
              >
                <Phone className="w-3 h-3 inline mr-1" />{row.phone}
              </a>
            )}
            {row.email && (
              <a
                href={`mailto:${row.email}`}
                onClick={(e) => e.stopPropagation()}
                className="block text-xs text-gray-600 dark:text-gray-300 hover:underline truncate"
                title={row.email}
              >
                <Mail className="w-3 h-3 inline mr-1" />{row.email}
              </a>
            )}
          </div>

          {/* Campaign + LP (3 cols) */}
          <div className="md:col-span-3 min-w-0">
            <div className="text-xs text-gray-700 dark:text-gray-300 truncate" title={row.campaignSource || "(no campaign)"}>
              {row.campaignSource || "—"}
            </div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
              {row.landingPageSlug && <Tag className="w-2.5 h-2.5 inline mr-0.5" />}
              {row.landingPageSlug || ""}
              {row.kwVariant && row.kwVariant !== "DEFAULT" ? ` · ${row.kwVariant}` : ""}
            </div>
          </div>

          {/* Stage + Dialpad sync + activity counts (3 cols) */}
          <div className="md:col-span-3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <StageBadge stage={row.stage} />
            <DialpadChip contactId={row.raw.dialpadContactId} syncedAt={row.raw.dialpadSyncedAt} syncError={row.raw.dialpadSyncError} />
            <div className="text-[11px] text-gray-600 dark:text-gray-300 tabular-nums">
              <span className="font-medium">{row.callsInRange}</span> call{row.callsInRange === 1 ? "" : "s"} ·{" "}
              <span className="font-medium">{row.notesInRange}</span> note{row.notesInRange === 1 ? "" : "s"}
            </div>
            {row.lastActivityAt && (
              <div className="text-[11px] text-gray-400 dark:text-gray-500">
                last {relativeTime(row.lastActivityAt)}
              </div>
            )}
          </div>
        </div>
      </button>

      {/* Expanded body */}
      {expanded && (
        <div className="px-4 sm:px-5 pb-5 pt-1">
          <div className="border-l-2 border-gray-200 dark:border-dark-border/60 pl-4 ml-2 space-y-4">

            {/* Read-only view. All calling, dispositions, and notes happen in Dialpad —
                the CRM only mirrors what Dialpad syncs back. */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenDetail}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open lead detail
              </button>
              <span className="text-[11px] text-gray-400 dark:text-gray-500">
                Calls &amp; dispositions are managed in Dialpad.
              </span>
            </div>

            {/* Timeline first — visual story of this lead's journey */}
            <VisitToCallTimeline timeline={row.timeline} />

            {/* What the lead wrote in the hero form's health-challenge field.
                High-value call-prep context — surfaced prominently, above the calls. */}
            {row.goal && (
              <section className="rounded-lg border border-brand-primary/30 bg-brand-primary/5 dark:bg-brand-primary/10 px-3.5 py-3">
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-brand-primary mb-1 flex items-center gap-1.5">
                  <MessageSquareQuote className="w-3.5 h-3.5" /> What they told us — their health challenge
                </h4>
                <p className="text-sm italic text-gray-800 dark:text-gray-100 whitespace-pre-wrap break-words">
                  “{row.goal}”
                </p>
              </section>
            )}

            {/* Preferred callback time the lead picked on the LP (optional step).
                Shown in the lead's local tz so the rep calls at the right moment. */}
            {row.preferredCallbackDisplay && (
              <section className="flex items-center gap-2 rounded-lg border border-amber-300/60 bg-amber-50 px-3.5 py-2.5 dark:border-amber-500/40 dark:bg-amber-900/20">
                <CalendarClock className="w-4 h-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="text-sm text-gray-800 dark:text-gray-100">
                  <span className="font-semibold">Wants a call:</span> {row.preferredCallbackDisplay}
                </span>
              </section>
            )}

            {/* Self-reported attribution captured after enrollment ("Where did you hear about us?"). */}
            {row.raw.hearAboutUs && (
              <section className="flex items-center gap-2 rounded-lg border border-brand-primary/40 bg-brand-primaryLight/30 px-3.5 py-2.5 dark:border-brand-primary/40 dark:bg-brand-primary/10">
                <Megaphone className="w-4 h-4 flex-shrink-0 text-brand-primary" />
                <span className="text-sm text-gray-800 dark:text-gray-100">
                  <span className="font-semibold">Heard about us:</span>{" "}
                  <span className="capitalize">{hearAboutUsLabel(row.raw.hearAboutUs)}</span>
                  {row.raw.hearAboutUsDetail ? ` — ${row.raw.hearAboutUsDetail}` : ""}
                </span>
              </section>
            )}

            {/* Two-column body on desktop, stacked on mobile */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

              {/* Calls — synced from Dialpad */}
              <section>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
                  <Phone className="w-3 h-3" /> Calls from Dialpad ({row.callsInRange})
                </h4>
                {row.recentCalls.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                    No data from Dialpad yet. Calls appear here after a rep calls this lead from Dialpad.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {row.recentCalls.map((c) => (
                      <li key={c.id} className="rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50/40 dark:bg-gray-800/30 px-3 py-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-gray-900 dark:text-white">
                              {c.callOutcome || "call"}
                            </span>
                            {typeof c.callDuration === "number" && (
                              <span className="text-[11px] text-gray-500 dark:text-gray-400">· {c.callDuration} min</span>
                            )}
                          </div>
                          <span className="text-[11px] text-gray-500 dark:text-gray-400" title={c.createdAt}>
                            {relativeTime(c.createdAt)}
                          </span>
                        </div>
                        {c.description && (
                          <p className="text-xs text-gray-700 dark:text-gray-300 mt-1 whitespace-pre-wrap break-words">
                            {c.description}
                          </p>
                        )}
                        <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">
                          by {c.createdByName || "Unknown"}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Recent notes */}
              <section>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
                  <FileText className="w-3 h-3" /> Recent notes ({row.notesInRange})
                </h4>
                {row.recentNotes.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                    No notes from Dialpad in this range.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {row.recentNotes.map((n) => (
                      <li key={n.id} className="rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50/40 dark:bg-gray-800/30 px-3 py-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-gray-500 dark:text-gray-400" title={n.createdAt}>
                            {relativeTime(n.createdAt)} · by {n.createdByName || "Unknown"}
                          </span>
                        </div>
                        {n.description && (
                          <p className="text-xs text-gray-700 dark:text-gray-300 mt-1 whitespace-pre-wrap break-words">
                            {n.description}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Enrollment summary */}
            {row.isEnrolled && row.enrollmentSummaries.length > 0 && (
              <section>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
                  <GraduationCap className="w-3 h-3" /> Programs enrolled
                </h4>
                <ul className="space-y-1.5">
                  {row.enrollmentSummaries.map((e, i) => {
                    const sym = e.currency === "USD" ? "$" : e.currency === "INR" ? "₹" : "";
                    const amt = e.amount.toLocaleString();
                    return (
                      <li
                        key={`${e.programSlug}-${i}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-100 dark:border-emerald-900/30 bg-emerald-50/40 dark:bg-emerald-900/10 px-3 py-2"
                      >
                        <div className="flex items-center gap-2 flex-wrap min-w-0">
                          <span className="text-xs font-medium text-gray-900 dark:text-white truncate">{e.programSlug}</span>
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            e.status === "active"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                              : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                          }`}>
                            {e.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300">
                          <span className="tabular-nums">{sym}{amt}{sym ? "" : ` ${e.currency}`}</span>
                          <span className="text-gray-400 dark:text-gray-500 text-[11px]">
                            <CalendarClock className="w-3 h-3 inline mr-0.5" />
                            {relativeTime(e.enrolledAt)}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {/* Source/Attribution */}
            <section>
              <h4 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3 h-3" /> Source / Attribution
              </h4>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-xs">
                <div>
                  <dt className="text-gray-500 dark:text-gray-400">Lead source</dt>
                  <dd className="text-gray-900 dark:text-white">{row.source}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 dark:text-gray-400">Campaign</dt>
                  <dd className="text-gray-900 dark:text-white truncate" title={row.campaignSource}>{row.campaignSource || "—"}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 dark:text-gray-400">LP slug</dt>
                  <dd className="text-gray-900 dark:text-white truncate" title={row.landingPageSlug}>{row.landingPageSlug || "—"}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 dark:text-gray-400">Search keyword (utmTerm)</dt>
                  <dd className="text-gray-900 dark:text-white truncate" title={row.utmTerm}>{row.utmTerm || "—"}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 dark:text-gray-400">Keyword variant (kw)</dt>
                  <dd className="text-gray-900 dark:text-white">{row.kwVariant || "—"}</dd>
                </div>
                <div>
                  <dt className="text-gray-500 dark:text-gray-400">Current stage</dt>
                  <dd className="mt-0.5"><StageBadge stage={row.stage} /></dd>
                </div>
                <div>
                  <dt className="text-gray-500 dark:text-gray-400">Converted?</dt>
                  <dd className={row.isEnrolled ? "text-emerald-700 dark:text-emerald-300 font-medium" : "text-gray-700 dark:text-gray-300"}>
                    {row.isEnrolled ? "Yes — enrolled" : "Not yet"}
                  </dd>
                </div>
              </dl>
            </section>

          </div>
        </div>
      )}
    </div>
  );
};

export default function LeadWorklist({ rows, page, pageSize, total, hasMore, loading, onPageChange }: Props) {
  const navigate = useNavigate();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startIdx = page * pageSize + 1;
  const endIdx = Math.min(page * pageSize + rows.length, total);

  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
      <div className="px-5 py-3 border-b border-gray-200 dark:border-dark-border flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Lead worklist</h3>
        <div className="flex items-center gap-3">
          {!loading && rows.length > 0 && (
            <button
              type="button"
              onClick={() => setExpandedIds(expandedIds.size === rows.length ? new Set() : new Set(rows.map((r) => r.id)))}
              className="text-[11px] text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 underline"
            >
              {expandedIds.size === rows.length ? "Collapse all" : "Expand all"}
            </button>
          )}
          <p className="text-[11px] text-gray-500 dark:text-gray-400 tabular-nums">
            {loading ? "Loading…" : total === 0 ? "No leads" : `${startIdx}–${endIdx} of ${total}`}
          </p>
        </div>
      </div>

      {/* Cards */}
      {loading && (
        <div className="p-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-lg border border-gray-200 dark:border-dark-border animate-pulse bg-gray-50 dark:bg-gray-800/40" />
          ))}
        </div>
      )}
      {!loading && rows.length === 0 && (
        <div className="p-12 text-center text-sm text-gray-500 dark:text-gray-400">
          No leads in this filter. Try widening the date range or clearing source filters.
        </div>
      )}
      {!loading && rows.length > 0 && (
        <div>
          {rows.map((r) => (
            <LeadCard
              key={r.id}
              row={r}
              expanded={expandedIds.has(r.id)}
              onToggle={() => toggleExpand(r.id)}
              onOpenDetail={() => navigate(`/admin/crm/leads/${r.id}`)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      <div className="px-5 py-3 border-t border-gray-200 dark:border-dark-border flex items-center justify-between">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(0, page - 1))}
          disabled={page === 0 || loading}
          className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>
        <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
          Page {page + 1}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={!hasMore || loading}
          className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-40 transition"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
