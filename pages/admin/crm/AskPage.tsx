/**
 * CRM › Ask — type a question about customers or guests; the server gathers the records, the AI answers,
 * and the page shows the answer, the filters used and a table to download, save or email.
 */
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Loader2, Search, Sparkles } from "lucide-react";
import "@/styles/ontraport.css";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { askApi } from "@/services/askApi";
import AskHistory from "@/components/admin/crm/ask/AskHistory";
import AskSavedLists from "@/components/admin/crm/ask/AskSavedLists";
import AskThread from "@/components/admin/crm/ask/AskThread";
import { isWorking, useAskJob } from "@/components/admin/crm/ask/useAskJob";

function nextSunday(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

const EXAMPLES = [
  `Guest chart for residential guests arriving ${nextSunday()}: allergies, weight and blood pressure before and after, water intake, and what needs attention`,
  "Which residential guests have a food allergy recorded? Show the allergy and the room",
  "Store buyers with 3 or more orders in the last 12 months who never took a program, Spanish speakers first",
  "How many people enrolled in each program this year, by care partner?",
  "KYH sessions done more than 30 days ago with no DYH, TYH or SYH since",
  "Workshop sign-ups this month who also bought something in the store",
];

const fallback = <p className="text-sm text-red-600 dark:text-red-400 p-4">This part of the page failed to load. Reload the page to try again.</p>;

export default function AskPage() {
  const { jobId } = useParams<{ jobId?: string }>();
  const navigate = useNavigate();
  const { error } = useToast();
  const { isSuperAdmin } = useAuth();
  const location = useLocation();
  // The Contacts find box hands over its text ("Ask Welly: …"); it fills the box, it never sends by itself.
  const [question, setQuestion] = useState(() => {
    const q = (location.state as { question?: unknown } | null)?.question;
    return typeof q === "string" ? q.slice(0, 1000) : "";
  });
  const [sending, setSending] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tab, setTab] = useState<"questions" | "lists">("questions");
  const [replyKey, setReplyKey] = useState(0);
  const { job, loadError, stalled } = useAskJob(jobId, replyKey);
  const working = isWorking(job) && !stalled;
  const lastTurn = job ? (job.thread?.length ? job.thread[job.thread.length - 1] : job) : null;
  const finishedStatus = job && lastTurn && !working ? `${lastTurn.id}:${lastTurn.status}` : "";

  // Refresh the history list when a question finishes, so it never keeps saying "Waiting".
  useEffect(() => {
    if (finishedStatus) setRefreshKey((k) => k + 1);
  }, [finishedStatus]);

  const open = (id: string) => {
    navigate(`/admin/crm/ask/${id}`);
    setRefreshKey((k) => k + 1);
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = question.trim();
    if (!q) return;
    setSending(true);
    try {
      const r = await askApi.ask(q);
      setQuestion("");
      open(r.jobId);
    } catch (err: unknown) {
      error("Could not ask", err instanceof Error ? err.message : undefined);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="on-crm min-h-full -m-4 sm:-m-6 p-4 sm:p-6">
      <div className="mx-auto max-w-[1400px] grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <main className="flex flex-col gap-5 min-w-0">
          <header className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--on-blue)]" aria-hidden="true" />
            <h1 className="text-xl font-semibold text-[var(--on-text)]">Ask Welly</h1>
            <span className="text-sm text-[var(--on-text-muted)] hidden sm:inline">Questions about your customers and guests, answered from every record</span>
            {isSuperAdmin && <Link to="/admin/crm/ask/settings" className="ml-auto text-sm text-[var(--on-blue-strong)] hover:underline">Settings</Link>}
          </header>

          <form onSubmit={submit} className="flex flex-col gap-2">
            <label htmlFor="ask-question" className="sr-only">Your question</label>
            <textarea
              id="ask-question"
              rows={3}
              maxLength={1000}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
              }}
              placeholder="e.g. Guest chart for guests arriving next Sunday: allergies, weight, blood pressure, water and what needs attention"
              className="w-full rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] px-3 py-2.5 text-[15px] text-[var(--on-text)] focus:outline-none focus:ring-2 focus:ring-[var(--on-blue)]/40"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[var(--on-text-muted)]">Reads only. Nothing is changed or sent. ⌘/Ctrl + Enter to ask.</span>
              <button type="submit" disabled={sending || !question.trim()} className="inline-flex items-center gap-2 rounded-md bg-[var(--on-blue)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--on-blue)]">
                {sending ? <Loader2 className="w-4 h-4 animate-spin motion-reduce:animate-none" /> : <Search className="w-4 h-4" />} Ask
              </button>
            </div>
          </form>

          {!jobId && (
            <section aria-label="Examples" className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold text-[var(--on-text)]">Try one</h2>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button key={ex} type="button" onClick={() => setQuestion(ex)} className="text-left text-sm rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] px-3 py-1.5 text-[var(--on-text)] hover:bg-[var(--on-row-hover)] max-w-full">
                    {ex}
                  </button>
                ))}
              </div>
            </section>
          )}

          <ErrorBoundary fallback={fallback}>
            {jobId && !job && !loadError && <p className="text-sm text-[var(--on-text-muted)]">Loading…</p>}
            {loadError && !job && <p className="text-sm text-red-600 dark:text-red-400">{loadError}</p>}
            {job && (
              <AskThread
                job={job}
                stalled={stalled}
                onRerun={open}
                onReplied={() => {
                  setReplyKey((k) => k + 1);
                  setRefreshKey((k) => k + 1);
                }}
              />
            )}
          </ErrorBoundary>
        </main>

        <aside className="flex flex-col gap-3 lg:sticky lg:top-4 self-start w-full">
          <div role="tablist" aria-label="Ask sidebar" className="flex gap-1 rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] p-1">
            {(["questions", "lists"] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={`flex-1 rounded px-2 py-1 text-sm ${tab === t ? "bg-[var(--on-blue-soft)] text-[var(--on-blue-strong)] font-medium" : "text-[var(--on-text-muted)]"}`}>
                {t === "questions" ? "Questions" : "Saved lists"}
              </button>
            ))}
          </div>
          <ErrorBoundary fallback={fallback}>
            {tab === "questions" ? <AskHistory activeId={jobId} refreshKey={refreshKey} /> : <AskSavedLists />}
          </ErrorBoundary>
        </aside>
      </div>
    </div>
  );
}
