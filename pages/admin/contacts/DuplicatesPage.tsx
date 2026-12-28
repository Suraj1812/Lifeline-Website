import { useEffect, useMemo, useState } from "react";
import type { FC } from "react";
import { AlertTriangle, ArrowLeft, Check, Loader2, RefreshCw, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/contexts/ToastContext";
import { invalidateContactsCache } from "@/contexts/ContactsDataContext";
import ContactsShell from "@/components/admin/contacts/chrome/ContactsShell";
import AutoMergesPanel from "@/components/admin/contacts/AutoMergesPanel";
import {
  contactMergeApi,
  type DuplicateGroup,
  type DuplicateRecord,
  type SelectableField,
} from "@/services/contactMergeApi";

/**
 * Review and merge duplicate contacts.
 *
 * 56 people exist in the CRM as 124 records. Preventing new duplicates did nothing about
 * these, and none of them can be cleared automatically: measured across all 56 groups, every
 * single one has real history on more than one record, 28 disagree on the name and 6 on the
 * phone number. So this is a human decision per group, and the screen's whole job is to make
 * that decision safe — show what is attached to each record BEFORE anything is chosen.
 *
 * Merging moves history, it never deletes it. The retired record is archived and restorable.
 */

const FIELD_LABELS: Record<SelectableField, string> = {
  name: "Name",
  firstName: "First name",
  lastName: "Last name",
  phone: "Phone",
};

/** Turn `staging_lifeline_lead_activities` into `lead activities`. */
function prettyCollection(name: string): string {
  return name.replace(/^(staging_|india_)+/, "").replace(/^lifeline_/, "").replace(/_/g, " ");
}

interface RecordCardProps {
  record: DuplicateRecord;
  isSurvivor: boolean;
  onChoose: () => void;
}

const RecordCard: FC<RecordCardProps> = ({ record, isSurvivor, onChoose }) => {
  const refs = (Object.entries(record.references) as Array<[string, number]>).sort((a, b) => b[1] - a[1]);
  return (
    <button
      type="button"
      onClick={onChoose}
      aria-pressed={isSurvivor}
      className={`flex-1 min-w-[240px] rounded-lg border p-3 text-left transition-colors ${
        isSurvivor
          ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20"
          : "border-gray-200 dark:border-dark-border hover:border-gray-400"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium text-gray-900 dark:text-white">
          {record.name || <span className="italic text-gray-400">no name</span>}
        </span>
        {/* Not colour alone — the chosen card is labelled in words. */}
        {isSurvivor && (
          <span className="flex shrink-0 items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] font-medium text-white">
            <Check className="h-3 w-3" /> Keeping
          </span>
        )}
      </div>

      <dl className="mt-2 space-y-0.5 text-xs text-gray-600 dark:text-gray-400">
        <div><dt className="inline">Phone: </dt><dd className="inline">{record.phone || "—"}</dd></div>
        <div><dt className="inline">Came from: </dt><dd className="inline">{record.source || "—"}</dd></div>
        <div><dt className="inline">First seen: </dt><dd className="inline">{record.createdAt?.slice(0, 10) || "—"}</dd></div>
        {record.tags.length > 0 && (
          <div><dt className="inline">Tags: </dt><dd className="inline">{record.tags.join(", ")}</dd></div>
        )}
      </dl>

      <div className="mt-2 border-t border-gray-100 pt-2 dark:border-dark-border">
        {record.referenceTotal === 0 ? (
          <p className="text-xs text-gray-400">Nothing attached</p>
        ) : (
          <>
            <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
              {record.referenceTotal} attached
            </p>
            <ul className="mt-0.5 text-[11px] text-gray-500">
              {refs.map(([col, n]) => (
                <li key={col}>{n} {prettyCollection(col)}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </button>
  );
};

interface GroupRowProps {
  group: DuplicateGroup;
  onMerged: () => void;
}

const GroupRow: FC<GroupRowProps> = ({ group, onMerged }) => {
  const { success, error } = useToast();
  // Default to the record with the most history — the one most expensive to get wrong.
  const [survivorId, setSurvivorId] = useState(
    () => [...group.records].sort((a, b) => b.referenceTotal - a.referenceTotal)[0].id
  );
  const [choices, setChoices] = useState<Partial<Record<SelectableField, string>>>({});
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  const losers = group.records.filter((r) => r.id !== survivorId).map((r) => r.id);
  const totalMoving = group.records
    .filter((r) => r.id !== survivorId)
    .reduce((n, r) => n + r.referenceTotal, 0);

  // Only offer a choice where the records actually differ AND the other value is non-empty;
  // a field where both agree needs no decision.
  const contested = useMemo(() => {
    const out: Array<{ field: SelectableField; options: DuplicateRecord[] }> = [];
    (Object.keys(FIELD_LABELS) as SelectableField[]).forEach((f) => {
      const values = new Set(group.records.map((r) => String(r[f] ?? "").trim()).filter(Boolean));
      if (values.size > 1) out.push({ field: f, options: group.records.filter((r) => String(r[f] ?? "").trim()) });
    });
    return out;
  }, [group.records]);

  const run = async (dryRun: boolean) => {
    setBusy(true);
    try {
      const res = await contactMergeApi.merge({ survivorId, loserIds: losers, fieldChoices: choices, dryRun });
      if (dryRun) {
        setPreview(res.totalRepointed);
      } else {
        setDone(true);
        invalidateContactsCache();
        success("Merged", `${res.totalRepointed} records moved to the contact you kept.`);
        onMerged();
      }
    } catch (e) {
      error("Merge failed", e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-200">
        Merged — {group.email} is now one contact.
      </div>
    );
  }

  return (
    <section className="rounded-lg border border-gray-200 p-4 dark:border-dark-border">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-medium text-gray-900 dark:text-white">{group.email}</h2>
        <span className="text-xs text-gray-500">{group.records.length} records</span>
        {group.conflicts.name && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
            names differ
          </span>
        )}
        {group.conflicts.phone && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
            phones differ
          </span>
        )}
        {group.conflicts.history && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
            history on both
          </span>
        )}
      </header>

      <p className="mb-2 text-xs text-gray-500">
        Pick the record to keep. The others are retired, and everything attached to them moves
        across — nothing is deleted.
      </p>

      <div className="flex flex-wrap gap-3">
        {group.records.map((r) => (
          <RecordCard key={r.id} record={r} isSurvivor={r.id === survivorId}
            onChoose={() => { setSurvivorId(r.id); setChoices({}); setPreview(null); }} />
        ))}
      </div>

      {contested.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-xs font-medium text-gray-700 dark:text-gray-300">
            These disagree — pick which value to keep:
          </p>
          {contested.map(({ field, options }) => (
            <div key={field} className="flex flex-wrap items-center gap-2 text-xs">
              <span className="w-20 text-gray-500">{FIELD_LABELS[field]}</span>
              {options.map((o) => {
                const active = (choices[field] ?? survivorId) === o.id;
                return (
                  <button key={o.id} type="button"
                    onClick={() => setChoices((c) => ({ ...c, [field]: o.id }))}
                    className={`rounded border px-2 py-1 ${
                      active ? "border-emerald-500 bg-emerald-50 font-medium dark:bg-emerald-900/20"
                             : "border-gray-200 dark:border-dark-border"}`}>
                    {String(o[field] ?? "") || "—"}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <footer className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy || !losers.length} onClick={() => run(true)}
          className="rounded border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-dark-border">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Preview"}
        </button>
        <button type="button" disabled={busy || !losers.length} onClick={() => run(false)}
          className="rounded bg-brand-primary px-3 py-1.5 text-sm text-white disabled:opacity-50">
          Merge {group.records.length} into 1
        </button>
        <span className="text-xs text-gray-500">
          {preview !== null
            ? `${preview} records would move. Nothing has been written yet.`
            : `${totalMoving} attached records will move.`}
        </span>
      </footer>
    </section>
  );
};

export default function DuplicatesPage() {
  const navigate = useNavigate();
  const { error } = useToast();
  const [data, setData] = useState<Awaited<ReturnType<typeof contactMergeApi.list>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [mergedCount, setMergedCount] = useState(0);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      setData(await contactMergeApi.list());
    } catch (e) {
      // A failed load must never render as "no duplicates" — that reads as "all clean",
      // which is a false statement someone would act on.
      setFailed(true);
      error("Couldn't load duplicates", e instanceof Error ? e.message : "Please retry.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  return (
    <ContactsShell>
      <div className="px-6 py-4">
        <button type="button" onClick={() => navigate("/admin/crm/contacts")}
          className="mb-3 flex items-center gap-1.5 text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
          <ArrowLeft className="h-4 w-4" /> Back to Contacts
        </button>

        <header className="mb-4">
          <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900 dark:text-white">
            <Users className="h-5 w-5" /> Duplicate contacts
          </h1>
          {data && (
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              {data.totalGroups} people are in the CRM more than once, as {data.totalRedundant} extra
              records. Merging moves their history onto one contact — nothing is deleted, and every
              merge can be undone.
              {mergedCount > 0 && <strong className="ml-1">{mergedCount} done this session.</strong>}
            </p>
          )}
        </header>

        <AutoMergesPanel onUndone={() => void load()} />

        {loading && (
          <p className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading duplicates and counting what's attached…
          </p>
        )}

        {!loading && failed && (
          <div className="flex items-center gap-3 rounded border border-red-300 bg-red-50 p-3 text-sm dark:border-red-800 dark:bg-red-900/20">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <span className="text-red-800 dark:text-red-200">Couldn't load duplicates.</span>
            <button type="button" onClick={() => void load()}
              className="flex items-center gap-1 rounded border border-red-300 px-2 py-1 text-red-800 dark:text-red-200">
              <RefreshCw className="h-3 w-3" /> Retry
            </button>
          </div>
        )}

        {!loading && !failed && data?.groups.length === 0 && (
          <p className="text-sm text-gray-500">No duplicate contacts found.</p>
        )}

        {!loading && !failed && data && data.groups.length > 0 && (
          <div className="space-y-4">
            {data.groups.map((g) => (
              <GroupRow key={g.records[0].id} group={g} onMerged={() => setMergedCount((n) => n + 1)} />
            ))}
            {data.truncated && (
              <p className="text-xs text-gray-500">
                Showing the first {data.groups.length} of {data.totalGroups} groups. Merge these, then
                reload for the rest.
              </p>
            )}
          </div>
        )}
      </div>
    </ContactsShell>
  );
}
