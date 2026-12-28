/**
 * The 8 Journey tiles in fixed places (KYH · DYH · TYH · SYH/EYH · Residential · Store · Workshops · App).
 * An empty tile shows a muted "—"; a tile whose source failed says "Couldn't load · Retry" — never "—", because an
 * empty tile reads as "this person has none" (the avocado mistake). A tile opens in place (aria-expanded).
 */
import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import type { JourneyTile } from "@/types/contactRecord";
import { FOCUS, TONE_CLASS, fmtDay } from "./format";

interface Props {
  tiles: JourneyTile[];
  onRetry: () => void;
  /** Wide content shown under the grid while that tile is open (e.g. check-ups on KYH). */
  extra?: Partial<Record<JourneyTile["key"], ReactNode>>;
  /** Store tile opens by scrolling to the store history card. */
  onOpenStore?: () => void;
}

function TileBody({ tile }: { tile: JourneyTile }) {
  return (
    <div className="mt-2 border-t border-[var(--on-border)] pt-2 space-y-1.5">
      {tile.items.length === 0 && <p className="text-xs text-[var(--on-text-muted)]">No records behind this yet.</p>}
      {tile.items.map((it, i) => (
        <div key={i} className="text-xs">
          <span className="text-[var(--on-text-muted)]">{it.at ? fmtDay(it.at) : "Date unknown"}</span>
          <span className="mx-1">·</span>
          <span>{it.text}</span>
          {it.detail && <div className="text-[var(--on-text-muted)]">{it.detail}</div>}
        </div>
      ))}
    </div>
  );
}

function Tile({ tile, onRetry, open, setOpen, onOpenStore }: { tile: JourneyTile; onRetry: () => void; open: boolean; setOpen: (o: boolean) => void; onOpenStore?: () => void }) {
  const panelId = `tile-${tile.key}`;
  const empty = tile.state === "none";
  const toggle = () => {
    if (tile.key === "store" && onOpenStore) onOpenStore();
    else setOpen(!open);
  };
  return (
    <div className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-3 min-h-[92px]">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={tile.key === "store" ? undefined : open}
        aria-controls={tile.key === "store" ? undefined : panelId}
        className={`w-full text-left ${FOCUS} rounded`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-wide text-[var(--on-text-muted)]">
            {tile.label}
            {tile.count > 0 && <span className="font-normal"> ({tile.count})</span>}
          </span>
          {tile.key !== "store" && (open ? <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />)}
        </div>
        {tile.failed ? (
          <div className="mt-1.5 text-sm text-[var(--on-warning)]">Couldn&rsquo;t load</div>
        ) : empty ? (
          <div className="mt-1.5 text-sm text-[var(--on-text-muted)]">—</div>
        ) : (
          <span className={`mt-1.5 inline-block rounded px-1.5 py-0.5 text-sm font-medium ${TONE_CLASS[tile.tone]}`}>{tile.stateLabel}</span>
        )}
        {!tile.failed && tile.detail && <div className="mt-1 text-xs text-[var(--on-text-muted)]">{tile.detail}</div>}
        {tile.flags.length > 0 && <div className="mt-1 text-xs text-[var(--on-warning)]">{tile.flags.join(" · ")}</div>}
        {tile.key === "store" && !empty && <div className="mt-1 text-xs text-[var(--on-text-muted)]">Data since Feb 2026</div>}
      </button>
      {tile.failed && (
        <button type="button" onClick={onRetry} className={`mt-1 inline-flex items-center gap-1 text-xs text-[var(--on-blue-strong)] hover:underline ${FOCUS}`}>
          <RefreshCw className="w-3 h-3" aria-hidden="true" /> Retry
        </button>
      )}
      {open && (
        <div id={panelId}>
          <TileBody tile={tile} />
        </div>
      )}
    </div>
  );
}

export default function JourneyTiles({ tiles, onRetry, extra, onOpenStore }: Props) {
  const [openKeys, setOpenKeys] = useState<Set<JourneyTile["key"]>>(new Set());
  const setOpen = (key: JourneyTile["key"], on: boolean) =>
    setOpenKeys((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const wide = tiles.filter((t) => openKeys.has(t.key) && extra?.[t.key]);
  return (
    <section aria-labelledby="journey-h" className="space-y-3">
      <h2 id="journey-h" className="text-sm font-semibold">Journey <span className="font-normal text-[var(--on-text-muted)]">· fills itself</span></h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <Tile key={t.key} tile={t} onRetry={onRetry} open={openKeys.has(t.key)} setOpen={(o) => setOpen(t.key, o)} onOpenStore={onOpenStore} />
        ))}
      </div>
      {wide.map((t) => (
        <div key={t.key} className="rounded-lg border border-[var(--on-border)] bg-[var(--on-surface)] p-4">
          {extra?.[t.key]}
        </div>
      ))}
    </section>
  );
}
