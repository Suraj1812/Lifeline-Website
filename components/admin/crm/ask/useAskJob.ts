/**
 * Follow one Ask Welly conversation. It loads the whole conversation once, then every 2 s polls only the message
 * being worked on (a long conversation's tables are not re-sent each time), and reloads the whole conversation once
 * when that message finishes. It stops when nothing is being worked on (or Welly is waiting for a reply), or the page
 * closes. `refreshKey` restarts it after a reply is sent.
 */
import { useEffect, useState } from "react";
import { askApi } from "@/services/askApi";
import type { AskJobView } from "@/types/ask";

const ACTIVE = new Set(["queued", "running"]);
const POLL_MS = 2000;
const GIVE_UP_MS = 10.5 * 60 * 1000;

/** True while the conversation (or the single answer) still has a message being worked on. */
export function isWorking(view: AskJobView | null): boolean {
  if (!view) return false;
  return (view.thread ?? [view]).some((t) => ACTIVE.has(t.status));
}

function activeTurn(view: AskJobView): AskJobView | undefined {
  return (view.thread ?? [view]).find((t) => ACTIVE.has(t.status));
}

/** Put a fresh copy of one message into the conversation view. */
function mergeTurn(view: AskJobView, one: AskJobView): AskJobView {
  const base = view.id === one.id ? { ...view, ...one } : view;
  return { ...base, ...(view.thread ? { thread: view.thread.map((t) => (t.id === one.id ? one : t)) } : {}) };
}

export function useAskJob(jobId: string | undefined, refreshKey = 0) {
  const [job, setJob] = useState<AskJobView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stalled, setStalled] = useState(false);

  // Opening a different conversation must not show the previous one while it loads.
  useEffect(() => {
    setJob(null);
  }, [jobId]);

  useEffect(() => {
    setLoadError(null);
    setStalled(false);
    if (!jobId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let view: AskJobView | null = null;
    let reloadWhole = true;
    const started = Date.now();
    const tick = async () => {
      try {
        const active = view && !reloadWhole ? activeTurn(view) : undefined;
        if (!view || reloadWhole || !active) {
          view = await askApi.get(jobId);
          reloadWhole = false;
        } else {
          const one = await askApi.getOne(active.id);
          view = mergeTurn(view, one);
          // When that message finishes, reload the whole conversation once (costs, the next message).
          if (!ACTIVE.has(one.status)) reloadWhole = true;
        }
        if (stopped) return;
        setJob(view);
        setLoadError(null);
        if (!isWorking(view) && !reloadWhole) return;
        if (Date.now() - started > GIVE_UP_MS) {
          setStalled(true);
          return;
        }
      } catch (e: unknown) {
        if (stopped) return;
        setLoadError(e instanceof Error ? e.message : "Could not load the answer");
      }
      timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [jobId, refreshKey]);

  return { job, loadError, stalled };
}
