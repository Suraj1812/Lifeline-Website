import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  X, PhoneIncoming, PhoneOutgoing, Star, Voicemail, Mic, ExternalLink, ArrowUpRight, Clock, Activity,
} from "lucide-react";
import type { EnrichedCall } from "@/types/dialpad";
import { dialpadApi } from "@/services/dialpadApi";
import { fmtPhone, fmtDuration, fmtDateTimeFull, fmtTime, OUTCOME_META } from "./format";

interface Props {
  call: EnrichedCall | null;
  allCalls: EnrichedCall[];
  onClose: () => void;
  onSelectCall: (call: EnrichedCall) => void;
}

export default function CallDetailDrawer({ call, allCalls, onClose, onSelectCall }: Props) {
  const [transcript, setTranscript] = useState<string | null>(null);
  const [transcriptState, setTranscriptState] = useState<"idle" | "loading" | "done" | "error">("idle");

  const callId = call?.callId;
  // Dialpad Ai transcribes any ANSWERED 1:1 call, not just recorded ones — so attempt the
  // transcript whenever the call connected, regardless of wasRecorded.
  const wasAnswered = call?.outcome === "answered";

  const loadTranscript = useCallback(async (id: string) => {
    setTranscriptState("loading");
    try {
      const r = await dialpadApi.getTranscript(id);
      setTranscript(r.transcript);
      setTranscriptState("done");
    } catch {
      setTranscriptState("error");
    }
  }, []);

  // When switching calls: reset, then auto-load the AI transcript for any answered call.
  useEffect(() => {
    setTranscript(null);
    setTranscriptState("idle");
    if (callId && wasAnswered) loadTranscript(callId);
  }, [callId, wasAnswered, loadTranscript]);

  // Close on Escape.
  useEffect(() => {
    if (!call) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [call, onClose]);

  if (!call) return null;

  const om = OUTCOME_META[call.outcome];
  const DirIcon = call.direction === "outbound" ? PhoneOutgoing : PhoneIncoming;
  const otherCalls = allCalls
    .filter((c) => c.externalNumber === call.externalNumber && c.callId !== call.callId)
    .slice(0, 25);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />
      <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-white dark:bg-dark-bgSecondary shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-4 border-b border-gray-200 dark:border-dark-border">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`flex items-center justify-center w-8 h-8 rounded-full ${call.direction === "outbound" ? "bg-sky-100 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300" : "bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300"}`}>
                <DirIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white truncate">{fmtPhone(call.externalNumber)}</h2>
                  {call.isLead && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
                      <Star className="w-2.5 h-2.5" /> LEAD
                    </span>
                  )}
                </div>
                {call.contactName && <div className="text-xs text-gray-500 dark:text-gray-400">{call.contactName}</div>}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {/* Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium ${om.chip}`}>{om.label}</span>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-gray-200 dark:border-dark-border text-xs text-gray-600 dark:text-gray-300 capitalize">{call.direction}</span>
            {call.wasRecorded && <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-gray-200 dark:border-dark-border text-xs text-gray-600 dark:text-gray-300"><Mic className="w-3 h-3" /> Recorded</span>}
            {call.needsCallback && <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">Needs callback</span>}
          </div>

          {/* Facts */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Fact label="When" value={fmtDateTimeFull(call.startedAtMs)} full />
            <Fact label="Agent / line" value={call.agentName} />
            <Fact label="Talk time" value={fmtDuration(call.talkSec)} />
            <Fact label="Total (ring+talk)" value={fmtDuration(call.totalSec)} />
            <Fact label="Line dialed" value={call.internalNumber ? fmtPhone(call.internalNumber) : "—"} />
            <Fact label="Call quality" value={call.mosScore != null ? `${call.mosScore} MOS` : "—"} />
          </dl>

          {/* Lead link */}
          {call.leadId && (
            <Link
              to={`/admin/crm/leads/${call.leadId}`}
              className="flex items-center justify-between rounded-lg border border-violet-200 dark:border-violet-800/40 bg-violet-50 dark:bg-violet-900/15 px-3 py-2.5 text-sm font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900/25"
            >
              <span className="flex items-center gap-2"><Star className="w-4 h-4" /> View matched campaign lead</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}

          {/* Voicemail */}
          {call.outcome === "voicemail" && (
            <Section icon={Voicemail} title="Voicemail">
              {call.voicemailTranscript ? (
                <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">{call.voicemailTranscript}</p>
              ) : (
                <p className="text-sm text-gray-400">No transcription available.</p>
              )}
              {call.voicemailLink && (
                <a href={call.voicemailLink} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-primary hover:underline">
                  <ExternalLink className="w-3 h-3" /> Play in Dialpad
                </a>
              )}
            </Section>
          )}

          {/* AI transcript — auto-loaded for any answered call (Ai transcribes live, not just recordings) */}
          {wasAnswered && (
            <Section icon={Mic} title="Call transcript">
              {transcriptState === "loading" && <p className="text-sm text-gray-400">Loading transcript…</p>}
              {transcriptState === "error" && (
                <button onClick={() => loadTranscript(call.callId)} className="text-sm text-rose-500 hover:underline">Couldn't load — tap to retry</button>
              )}
              {transcriptState === "done" && (
                transcript
                  ? <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">{transcript}</p>
                  : (
                    <p className="text-sm text-gray-400">
                      No transcript yet. Dialpad Ai posts it a few minutes after the call — and produces a
                      fuller transcript when <span className="font-medium">call recording</span> is enabled in Dialpad settings.
                    </p>
                  )
              )}
              {call.wasRecorded && (
                <a href={`https://dialpad.com/v/${call.callId}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-primary hover:underline">
                  <ExternalLink className="w-3 h-3" /> Listen to recording in Dialpad
                </a>
              )}
            </Section>
          )}

          {/* History from this number */}
          {otherCalls.length > 0 && (
            <Section icon={Activity} title={`Other calls from this number (${otherCalls.length})`}>
              <ul className="space-y-1.5">
                {otherCalls.map((c) => {
                  const cm = OUTCOME_META[c.outcome];
                  const Icon = c.direction === "outbound" ? PhoneOutgoing : PhoneIncoming;
                  return (
                    <li key={c.callId}>
                      <button onClick={() => onSelectCall(c)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary text-left">
                        <Icon className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                        <span className="text-xs text-gray-600 dark:text-gray-300 flex-1">{fmtTime(c.startedAtMs)}</span>
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-medium ${cm.chip}`}>{cm.label}</span>
                        <span className="text-[11px] text-gray-400 tabular-nums w-12 text-right">{fmtDuration(c.talkSec)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}
        </div>

        <div className="p-3 border-t border-gray-200 dark:border-dark-border flex items-center gap-2 text-[11px] text-gray-400">
          <Clock className="w-3 h-3" /> Call ID {call.callId}
        </div>
      </aside>
    </>
  );
}

function Fact({ label, value, full }: { label: string; value: string; full?: boolean }) {
  return (
    <div className={full ? "col-span-2" : ""}>
      <dt className="text-[11px] uppercase tracking-wide text-gray-400">{label}</dt>
      <dd className="mt-0.5 text-gray-900 dark:text-white">{value}</dd>
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-gray-200 dark:border-dark-border p-3">
      <div className="flex items-center gap-1.5 mb-2 text-xs font-semibold text-gray-700 dark:text-gray-300">
        <Icon className="w-3.5 h-3.5" /> {title}
      </div>
      {children}
    </div>
  );
}
