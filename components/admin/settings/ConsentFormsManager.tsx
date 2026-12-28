import { useCallback, useEffect, useState } from "react";
import { FileSignature, Loader, Plus, AlertCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  CONSENT_AUDIENCES,
  consentFormsApi,
  type ConsentForm,
  type ConsentFormInput,
} from "@/services/consentForms";

const field =
  "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm";

const EMPTY: ConsentFormInput = { title: "", body: "", language: "en", audience: [], active: true, groupId: null };

/** The id other forms use to point at this form's group. */
const groupKeyOf = (f: ConsentForm) => f.groupId || f.id;

export default function ConsentFormsManager() {
  const { user } = useAuth();
  const uid = user?.uid ?? "";
  const [forms, setForms] = useState<ConsentForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ConsentForm | "new" | null>(null);
  const [draft, setDraft] = useState<ConsentFormInput>(EMPTY);
  /** Form this one is a translation of ("" = none). */
  const [pairWith, setPairWith] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setForms(await consentFormsApi.listForms());
    } catch (e) {
      console.error("Failed to load consent forms:", e);
      setError("Couldn't load consent forms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const open = (f: ConsentForm | "new") => {
    setEditing(f);
    setError(null);
    if (f === "new") {
      setDraft(EMPTY);
      setPairWith("");
    } else {
      setDraft({ title: f.title, body: f.body, language: f.language, audience: f.audience, active: f.active, groupId: f.groupId });
      const twin = f.groupId ? forms.find((o) => o.id !== f.id && groupKeyOf(o) === f.groupId) : undefined;
      setPairWith(twin?.id ?? "");
    }
  };

  const save = async () => {
    if (!draft.title.trim() || !draft.body.trim()) {
      setError("Title and text are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      let groupId: string | null = null;
      const other = forms.find((o) => o.id === pairWith);
      if (other) {
        // A new pair gets a fresh random key (never a form id), so un-pairing one form can leave no stale pairing on the other.
        groupId = other.groupId || crypto.randomUUID();
        if (!other.groupId) await consentFormsApi.setGroup(other.id, groupId, uid);
      }
      await consentFormsApi.saveForm(editing === "new" ? null : editing, { ...draft, groupId }, uid);
      setEditing(null);
      await load();
    } catch (e) {
      console.error("Failed to save consent form:", e);
      setError("Couldn't save. Check you are an admin and try again.");
    } finally {
      setSaving(false);
    }
  };

  const toggleTag = (tag: string) =>
    setDraft((d) => ({ ...d, audience: d.audience.includes(tag) ? d.audience.filter((t) => t !== tag) : [...d.audience, tag] }));

  const existing = editing && editing !== "new" ? editing : null;
  const bodyWillBump = existing !== null && existing.body !== draft.body;
  const pairChoices = forms.filter((o) => !existing || o.id !== existing.id);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <FileSignature className="w-5 h-5 text-brand-primary" />
          Consent forms
        </h2>
        {!editing && (
          <button
            type="button"
            onClick={() => open("new")}
            className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg text-sm"
          >
            <Plus className="w-4 h-4" /> New form
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {editing ? (
        <div className="space-y-4 rounded-xl border border-gray-200 dark:border-dark-border p-4">
          <label className="block text-sm">
            <span className="text-gray-700 dark:text-gray-300">Title</span>
            <input className={field} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700 dark:text-gray-300">Text (plain text, line breaks kept)</span>
            <textarea rows={12} className={field} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
          </label>
          {bodyWillBump && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              The text changed. Saving raises the version to {existing ? existing.version + 1 : 1}, so everyone must sign again.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-gray-700 dark:text-gray-300">Language</span>
              <select className={field} value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.target.value as "en" | "es" })}>
                <option value="en">English</option>
                <option value="es">Spanish</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-gray-700 dark:text-gray-300">Translation of</span>
              <select className={field} value={pairWith} onChange={(e) => setPairWith(e.target.value)}>
                <option value="">None (stands alone)</option>
                {pairChoices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} ({o.language.toUpperCase()})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <fieldset className="text-sm">
            <legend className="text-gray-700 dark:text-gray-300">Who signs it</legend>
            <div className="mt-2 flex flex-wrap gap-3 text-gray-800 dark:text-gray-200">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={draft.audience.length === 0} onChange={() => setDraft({ ...draft, audience: [] })} /> Everyone
              </label>
              {CONSENT_AUDIENCES.map((tag) => (
                <label key={tag} className="flex items-center gap-1.5">
                  <input type="checkbox" checked={draft.audience.includes(tag)} onChange={() => toggleTag(tag)} /> {tag.toUpperCase()}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm text-gray-800 dark:text-gray-200">
            <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
            Active (guests are asked to sign it)
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void save()}
              className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded-lg text-sm bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : loading ? (
        <div className="flex justify-center py-8">
          <Loader className="w-6 h-6 animate-spin text-brand-primary" />
        </div>
      ) : forms.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">No consent forms yet.</p>
      ) : (
        <ul className="divide-y divide-gray-200 dark:divide-dark-border rounded-xl border border-gray-200 dark:border-dark-border">
          {forms.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <div className="font-medium text-gray-900 dark:text-white truncate">{f.title}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  v{f.version} · {f.language.toUpperCase()} · {f.audience.length === 0 ? "Everyone" : f.audience.join(", ").toUpperCase()} ·{" "}
                  {f.active ? "Active" : "Inactive"}
                  {f.groupId ? " · paired" : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => open(f)}
                className="px-3 py-1.5 rounded-lg text-sm bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300"
              >
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
