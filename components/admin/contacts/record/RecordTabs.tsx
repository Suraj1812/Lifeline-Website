/**
 * The tab row (programme §6): sentence-case labels in one row, a "More" menu for tabs that don't fit, ARIA tablist
 * with roving tabindex and MANUAL activation (arrow keys move focus; Enter/Space opens), so arrowing never opens
 * "Everything" or writes audit rows. Below 768 px the row scrolls sideways instead of using "More".
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { FOCUS } from "./format";

export interface RecordTab {
  id: string;
  label: string;
}

interface Props {
  tabs: RecordTab[];
  active: string;
  onSelect: (id: string) => void;
  /** At most this many tabs show in the row on wide screens; the rest go under "More". */
  maxVisible?: number;
}

const MORE_WIDTH = 92;

export default function RecordTabs({ tabs, active, onSelect, maxVisible }: Props) {
  const rowRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(tabs.length);
  const [focusId, setFocusId] = useState(active);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreBtnRef = useRef<HTMLButtonElement>(null);

  // The "More" menu closes on Esc (focus back to its button) and on a click outside it.
  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent) => { if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setMoreOpen(false); moreBtnRef.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [moreOpen]);
  const [narrow, setNarrow] = useState(false);

  // Work out how many tabs fit; the rest go under "More" (wide screens only).
  useLayoutEffect(() => {
    const row = rowRef.current;
    const measure = measureRef.current;
    if (!row || !measure) return;
    const fit = () => {
      const width = row.clientWidth;
      const isNarrow = window.innerWidth < 768;
      setNarrow(isNarrow);
      if (isNarrow) {
        setVisibleCount(tabs.length);
        return;
      }
      const cap = Math.min(maxVisible ?? tabs.length, tabs.length);
      const widths = Array.from(measure.children).map((c) => (c as HTMLElement).offsetWidth);
      const total = widths.reduce((a, b) => a + b, 0);
      if (cap === tabs.length && total <= width) {
        setVisibleCount(tabs.length);
        return;
      }
      let used = MORE_WIDTH;
      let n = 0;
      for (const w of widths.slice(0, cap)) {
        if (used + w > width) break;
        used += w;
        n++;
      }
      setVisibleCount(Math.max(1, n));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(row);
    return () => ro.disconnect();
  }, [tabs, maxVisible]);

  const visible = tabs.slice(0, visibleCount);
  const hidden = tabs.slice(visibleCount);
  const activeHidden = hidden.some((t) => t.id === active);

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const list = visible;
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % list.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + list.length) % list.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = list.length - 1;
    else return;
    e.preventDefault();
    setFocusId(list[next].id);
    rowRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${list[next].id}"]`)?.focus();
  };

  const tabClass = (on: boolean) =>
    `shrink-0 px-3 py-2 text-sm rounded-md whitespace-nowrap ${FOCUS} ${
      on ? "bg-[var(--on-tab-active)] text-white font-medium" : "text-[var(--on-text)] hover:bg-[var(--on-row-hover)]"
    }`;

  return (
    <div className="relative border-b border-[var(--on-border)] bg-[var(--on-surface)]">
      {/* Hidden copy used only to measure tab widths. */}
      <div ref={measureRef} aria-hidden="true" className="absolute invisible flex gap-1 px-3 h-0 overflow-hidden">
        {tabs.map((t) => (
          <span key={t.id} className="shrink-0 px-3 py-2 text-sm whitespace-nowrap">{t.label}</span>
        ))}
      </div>
      <div
        ref={rowRef}
        role="tablist"
        aria-label="Contact sections"
        className={`flex items-center gap-1 px-3 py-1.5 ${narrow ? "overflow-x-auto [mask-image:linear-gradient(to_right,black_90%,transparent)]" : ""}`}
      >
        {visible.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            data-tab={t.id}
            aria-selected={t.id === active}
            aria-controls={`panel-${t.id}`}
            tabIndex={t.id === (visible.some((v) => v.id === focusId) ? focusId : visible[0]?.id) ? 0 : -1}
            onClick={() => onSelect(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={tabClass(t.id === active)}
          >
            {t.label}
          </button>
        ))}
        {hidden.length > 0 && (
          <div className="relative shrink-0" ref={moreRef}>
            <button
              ref={moreBtnRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((o) => !o)}
              className={`${tabClass(activeHidden)} inline-flex items-center gap-1`}
            >
              {activeHidden ? hidden.find((t) => t.id === active)?.label : "More"} <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {moreOpen && (
              <div role="menu" className="absolute right-0 z-20 mt-1 min-w-[10rem] rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] shadow-lg py-1">
                {hidden.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      onSelect(t.id);
                    }}
                    className={`block w-full text-left px-3 py-1.5 text-sm hover:bg-[var(--on-row-hover)] ${FOCUS} ${t.id === active ? "font-medium text-[var(--on-blue-strong)]" : ""}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
