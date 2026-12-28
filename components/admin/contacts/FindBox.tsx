/**
 * "Find a person, or ask a question" (programme §6). Exact lookups run at once and do not wait for the full list:
 * a full email, a phone (10+ digits, extension ignored, every contact sharing it), or a 5–6 digit client ID.
 * Names match word by word, ignoring accents, grouped by person ("+2 other records"). It never says "no match"
 * while contacts are still loading. ARIA combobox with People and Ask groups; "/" focuses; Esc closes, a second Esc
 * clears; plain Enter never picks Ask (↓ to it, or ⌘/Ctrl+Enter).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Search, Sparkles } from "lucide-react";
import type { Lead } from "@/types/lead";
import { firestoreLeadsApi } from "@/services/firestoreLeads";
import { contactRecordApi } from "@/services/contactRecordApi";
import { groupHits, phoneDigits, type PersonHit } from "./findMatch";

interface Props {
  leads: Lead[];
  isFullyLoaded: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  showAsk: boolean;
  regionLabel: string;
}

interface Row {
  id: string;
  kind: "person" | "ask";
  hit?: PersonHit;
  tag?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function FindBox({ leads, isFullyLoaded, query, onQueryChange, showAsk, regionLabel }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [exact, setExact] = useState<{ lead: Lead; tag: string }[]>([]);

  // "/" focuses the box from anywhere on the page (not while typing elsewhere).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "/" || t?.closest("input,textarea,select,[contenteditable=true]")) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Exact lookups, independent of the bulk load.
  useEffect(() => {
    const q = query.trim();
    let alive = true;
    setExact([]);
    const digits = phoneDigits(q);
    const run = async () => {
      const found: { lead: Lead; tag: string }[] = [];
      if (EMAIL.test(q)) {
        const l = await firestoreLeadsApi.getByEmail(q).catch(() => null);
        if (l) found.push({ lead: l, tag: "Email" });
      } else if (/^\d{5,6}$/.test(q)) {
        const r = await contactRecordApi.leadForClientId(q).catch(() => null);
        const l = r ? leads.find((x) => x.id === r.leadId) ?? (await firestoreLeadsApi.get(r.leadId).catch(() => null)) : null;
        if (l) found.push({ lead: l, tag: `Client ID ${q}` });
      } else if (digits.length >= 10) {
        const l = await firestoreLeadsApi.getByPhone(q).catch(() => null);
        if (l) found.push({ lead: l, tag: "Phone" });
      }
      if (alive) setExact(found);
    };
    const timer = setTimeout(() => void run(), 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, leads]);

  const rows = useMemo<Row[]>(() => {
    const q = query.trim();
    if (!q) return [];
    const seen = new Set(exact.map((e) => e.lead.id));
    const hits = groupHits(leads, q).filter((h) => !seen.has(h.lead.id));
    const people: Row[] = [
      ...exact.map((e) => ({ id: `p-${e.lead.id}`, kind: "person" as const, hit: { lead: e.lead, others: 0 }, tag: e.tag })),
      ...hits.map((h) => ({ id: `p-${h.lead.id}`, kind: "person" as const, hit: h })),
    ];
    return showAsk && q.length >= 3 ? [...people, { id: "ask", kind: "ask" }] : people;
  }, [query, leads, exact, showAsk]);
  const people = rows.filter((r) => r.kind === "person");

  const movedToAsk = useRef(false);
  useEffect(() => {
    setActive(0);
    movedToAsk.current = false;
  }, [query]);

  const openPerson = (lead: Lead) => navigate(`/admin/crm/contacts/${lead.id}`, { state: { from: location.pathname + location.search, label: "Back to Contacts" } });
  const ask = () => navigate("/admin/crm/ask", { state: { question: query.trim() } });

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      if (open && rows.length) setOpen(false);
      else onQueryChange("");
      return;
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && showAsk && query.trim()) {
      e.preventDefault();
      return ask();
    }
    if (!rows.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      movedToAsk.current = true;
      setActive((a) => Math.min(rows.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const row = rows[active];
      // Plain Enter opens a person; it reaches Ask only when the user moved to the Ask row with ↓.
      if (row?.kind === "ask" && movedToAsk.current) ask();
      else if (row?.hit) openPerson(row.hit.lead);
      else if (people[0]?.hit) openPerson(people[0].hit.lead);
    }
  };

  const status = !query.trim()
    ? ""
    : !isFullyLoaded
      ? `Searching the first ${leads.length} contacts… the rest are still loading.`
      : people.length === 0
        ? `No contact matches in ${regionLabel}.`
        : `${people.length} ${people.length === 1 ? "person" : "people"} found.`;

  const placeholder = showAsk ? "Find a person, or ask a question" : "Find a person by name, email, phone or client ID";
  return (
    <div className="relative w-full max-w-2xl">
      <div className="flex items-center gap-2 rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] px-3 py-2 focus-within:outline focus-within:outline-2 focus-within:outline-[var(--on-focus)]">
        <Search className="w-4 h-4 text-[var(--on-text-muted)]" aria-hidden="true" />
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={open && rows.length > 0}
          aria-controls={open && query.trim() ? "findbox-list" : undefined}
          aria-activedescendant={open && rows[active] ? `fb-${rows[active].id}` : undefined}
          aria-autocomplete="list"
          aria-label={placeholder}
          value={query}
          placeholder={placeholder}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
          className="flex-1 bg-transparent text-sm outline-none"
        />
        <kbd className="hidden sm:inline text-[10px] text-[var(--on-text-muted)] border border-[var(--on-border)] rounded px-1">/</kbd>
      </div>
      <div role="status" aria-live="polite" className="sr-only">{status}</div>
      {open && query.trim() && (
        <div id="findbox-list" role="listbox" className="absolute z-30 mt-1 w-full rounded-md border border-[var(--on-border)] bg-[var(--on-surface)] shadow-lg py-1">
          <div role="group" aria-label="People">
            <div className="px-3 pt-1 pb-0.5 text-[11px] font-semibold text-[var(--on-text-muted)]">People</div>
            {people.length === 0 && <div className="px-3 py-1.5 text-sm text-[var(--on-text-muted)]">{status}</div>}
            {people.map((r) => {
              const i = rows.indexOf(r);
              const l = r.hit!.lead;
              return (
                <div
                  key={r.id}
                  id={`fb-${r.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    openPerson(l);
                  }}
                  onMouseEnter={() => setActive(i)}
                  className={`px-3 py-1.5 text-sm cursor-pointer ${i === active ? "bg-[var(--on-blue-soft)]" : ""}`}
                >
                  <span className="font-medium">{`${l.firstName ?? ""} ${l.lastName ?? ""}`.trim() || "(no name)"}</span>
                  <span className="text-[var(--on-text-muted)]"> · {l.email || l.phone || "no email"}</span>
                  {r.tag && <span className="ml-2 rounded bg-[var(--on-muted-soft)] px-1 text-[11px]">{r.tag}</span>}
                  {r.hit!.others > 0 && <span className="ml-2 text-xs text-[var(--on-text-muted)]">+{r.hit!.others} other record{r.hit!.others > 1 ? "s" : ""}</span>}
                </div>
              );
            })}
            {people.length > 0 && !isFullyLoaded && <div className="px-3 py-1 text-xs text-[var(--on-text-muted)]">{status}</div>}
          </div>
          {rows.some((r) => r.kind === "ask") && (
            <div role="group" aria-label="Ask" className="border-t border-[var(--on-border)] mt-1 pt-1">
              {(() => {
                const i = rows.findIndex((r) => r.kind === "ask");
                return (
                  <div
                    id="fb-ask"
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      ask();
                    }}
                    onMouseEnter={() => setActive(i)}
                    className={`flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer ${i === active ? "bg-[var(--on-blue-soft)]" : ""}`}
                  >
                    <Sparkles className="w-4 h-4 text-[var(--on-blue-strong)]" aria-hidden="true" />
                    Ask Welly: <span className="truncate">&ldquo;{query.trim()}&rdquo;</span>
                    <span className="ml-auto text-[11px] text-[var(--on-text-muted)]">⌘/Ctrl+Enter</span>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
