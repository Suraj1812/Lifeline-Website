/**
 * Consent section of the contact record: forms the person signed and forms still waiting.
 * Maps contact -> app user through the linked app account (the same link the APP ACCOUNT card uses).
 */
import { useEffect, useState } from "react";
import { consentFormsApi, type ConsentForm, type ConsentSignature } from "@/services/consentForms";
import type { ContactLinkedResponse } from "@/types/contactLinked";
import { toLocalDateKey } from '@/utils/campDates';

const when = (ms: number | null) => (ms ? toLocalDateKey(new Date(ms)) : "—");

/** Program tags the person belongs to, in the same vocabulary the app uses for form audiences. */
function audiencesOf(data: ContactLinkedResponse): Set<string> {
  const tags = new Set<string>();
  const add = (v: string | null | undefined) => {
    const t = (v ?? "").toLowerCase();
    if (["kyh", "dyh", "tyh", "syh"].includes(t)) tags.add(t);
  };
  data.enrollments.forEach((e) => add(e.programSlug));
  add(data.appAccount?.registeredProgram);
  const cs = data.channelStatus;
  if (cs.kyh) tags.add("kyh");
  if (cs.athome.dyh) tags.add("dyh");
  if (cs.athome.tyh) tags.add("tyh");
  if (cs.athome.syh) tags.add("syh");
  if (cs.residential || data.appAccount?.isResidential) tags.add("residential");
  return tags;
}

export default function ConsentSection({ data }: { data: ContactLinkedResponse }) {
  const uid = data.appAccount?.uid ?? "";
  const [state, setState] = useState<{ forms: ConsentForm[]; sigs: ConsentSignature[] } | "failed" | null>(null);

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    setState(null);
    Promise.all([consentFormsApi.listForms(), consentFormsApi.signaturesFor(uid)])
      .then(([forms, sigs]) => alive && setState({ forms, sigs }))
      .catch((e) => {
        console.error("Failed to load consent:", e);
        if (alive) setState("failed");
      });
    return () => {
      alive = false;
    };
  }, [uid]);

  if (!uid) {
    return <p className="text-sm text-[var(--on-text-muted)]">No app account linked, so there is no consent to show.</p>;
  }
  if (state === "failed") {
    return <p className="text-sm text-[var(--on-text-muted)]">Couldn&rsquo;t load consent forms. Reload to try again.</p>;
  }
  if (!state) return <p className="text-sm text-[var(--on-text-muted)]">Loading…</p>;

  const formById = new Map(state.forms.map((f) => [f.id, f]));
  const signed = [...state.sigs]
    .sort((a, b) => (b.signedAtMs ?? 0) - (a.signedAtMs ?? 0))
    .map((s) => ({ sig: s, form: formById.get(s.formId) }));

  const audiences = audiencesOf(data);
  const mine = state.forms.filter((f) => f.active && (f.audience.length === 0 || f.audience.some((a) => audiences.has(a))));
  const isSigned = (f: ConsentForm) => state.sigs.some((s) => s.formId === f.id && s.version === f.version);
  // Forms sharing a groupId are translations of one consent: signing either one counts.
  const groups = new Map<string, ConsentForm[]>();
  mine.forEach((f) => groups.set(f.groupId ?? f.id, [...(groups.get(f.groupId ?? f.id) ?? []), f]));
  const pending = [...groups.values()].filter((g) => !g.some(isSigned)).map((g) => g.find((f) => f.language === "en") ?? g[0]);

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--on-text-muted)]">Signed ({signed.length})</div>
        {signed.length === 0 ? (
          <p className="text-sm text-[var(--on-text-muted)]">Nothing signed yet.</p>
        ) : (
          <ul className="space-y-1 text-sm text-[var(--on-text)]">
            {signed.map(({ sig, form }) => (
              <li key={sig.id} className="flex flex-wrap gap-x-3">
                <span className="font-medium">{form?.title || sig.formId}</span>
                <span className="text-[var(--on-text-muted)]">
                  v{sig.version} · {when(sig.signedAtMs)} · signed as &ldquo;{sig.typedName}&rdquo;
                  {form && sig.version < form.version ? " · newer version waiting" : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-[var(--on-text-muted)]">Pending ({pending.length})</div>
        {pending.length === 0 ? (
          <p className="text-sm text-[var(--on-text-muted)]">Nothing waiting.</p>
        ) : (
          <ul className="space-y-1 text-sm text-[var(--on-text)]">
            {pending.map((f) => (
              <li key={f.id}>
                <span className="font-medium">{f.title}</span>{" "}
                <span className="text-[var(--on-text-muted)]">v{f.version}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
