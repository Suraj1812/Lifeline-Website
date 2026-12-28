/**
 * Conversations: the person's own, or everyone's (any Ask user may see them, Aditya 3 Nov 2026). Ones waiting for an
 * answer to Ask's question come first. Opening one shows the whole conversation.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { askApi, type AskHistoryItem } from "@/services/askApi";

interface Props {
  activeId?: string;
  refreshKey: number;
}

const STATUS_LABEL: Record<string, string> = {
  queued: "Starting", running: "Working", done: "Done", partial: "Partly done", failed: "Failed", cancelled: "Cancelled", refused: "Not run",
  waiting: "Waiting for an answer",
};

export default function AskHistory({ activeId, refreshKey }: Props) {
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [items, setItems] = useState<AskHistoryItem[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    setState("loading");
    try {
      const r = await askApi.history(scope);
      setItems(r.items);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [scope]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  return (
    <nav aria-label="Your questions" className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[var(--on-text)]">{scope === "mine" ? "Your questions" : "Everyone's questions"}</h2>
        <button type="button" className="text-xs text-[var(--on-blue-strong)] hover:underline" onClick={() => setScope((s) => (s === "mine" ? "all" : "mine"))}>
          {scope === "mine" ? "Show everyone's" : "Show mine"}
        </button>
      </div>
      {state === "loading" && <p className="text-xs text-[var(--on-text-muted)]">Loading…</p>}
      {state === "error" && (
        <p className="text-xs text-red-600 dark:text-red-400">Could not load questions. <button type="button" className="underline" onClick={() => void load()}>Retry</button></p>
      )}
      {state === "ready" && items.length === 0 && <p className="text-xs text-[var(--on-text-muted)]">No questions yet.</p>}
      <ul className="flex flex-col gap-1">
        {items.map((it) => (
          <li key={it.id}>
            <Link
              to={`/admin/crm/ask/${it.id}`}
              aria-current={it.id === activeId ? "page" : undefined}
              className={`block rounded-md px-2 py-1.5 text-sm hover:bg-[var(--on-row-hover)] ${it.id === activeId ? "bg-[var(--on-blue-soft)]" : ""}`}
            >
              <span className="line-clamp-2 text-[var(--on-text)]">{it.question}</span>
              <span className={`text-xs ${it.status === "waiting" ? "font-medium text-[var(--on-blue-strong)]" : "text-[var(--on-text-muted)]"}`}>
                {STATUS_LABEL[it.status] ?? it.status}
                {it.status === "waiting" ? "" : ` · ${new Date(it.lastActivityAt || it.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`}
                {it.replies > 0 ? ` · ${it.replies} ${it.replies === 1 ? "reply" : "replies"}` : ""}
                {scope === "all" && it.senderName ? ` · ${it.senderName.split("@")[0]}` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
