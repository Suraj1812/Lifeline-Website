/**
 * "Which form" picker for the Form-submitted trigger. Writes the same criteria leaf the live
 * form flows use ({fieldKey:"formId", operator:"eq", value:<id>}) and keeps every other trigger
 * condition untouched. The other conditions are edited in the CriteriaEditor below it.
 *
 * Form ids come from the places that write lifeline_form_submissions:
 * - ProgramLeadForm: `program-interest-<program slug or id>` (pages use either).
 * - Workshop forms: `workshop-registration`, `workshop-subscription`.
 * - CRM-built forms: the form document id.
 * (The /contact page does not write a form submission, so it can't fire this trigger.)
 */
import { useEffect, useId, useState } from "react";
import type { ConditionGroupNode } from "@/types/group";
import type { FieldDescriptor } from "@/services/groups/fieldRegistry";
import CriteriaEditor from "./CriteriaEditor";
import { formLeafFor, joinFormLeaf, splitFormLeaf } from "./criteria";
import { hintCls, inputCls, labelCls } from "./drawerStyles";

interface FormOption { value: string; label: string; }
interface FormOptionGroup { label: string; options: FormOption[]; }

const SITE_FORMS: FormOption[] = [
  { value: "workshop-registration", label: "Workshop registration" },
  { value: "workshop-subscription", label: "Workshop updates sign-up" },
];

function useFormOptions(): FormOptionGroup[] | null {
  const [groups, setGroups] = useState<FormOptionGroup[] | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const [programs, forms] = await Promise.all([
        import("@/services/firestorePrograms")
          .then(({ firestoreProgramsApi }) => firestoreProgramsApi.list())
          .then((r) => r.programs)
          .catch(() => []),
        import("@/services/firestoreForms")
          .then(({ firestoreFormsApi }) => firestoreFormsApi.list())
          .then((r) => r.forms)
          .catch(() => []),
      ]);
      const programOpts: FormOption[] = [];
      for (const p of programs) {
        const name = p.name || p.slug || p.id;
        if (p.slug) programOpts.push({ value: `program-interest-${p.slug}`, label: `Program interest: ${name}` });
        if (p.id && p.id !== p.slug) programOpts.push({ value: `program-interest-${p.id}`, label: `Program interest: ${name} (by id)` });
      }
      if (alive) {
        setGroups([
          { label: "Program interest forms", options: programOpts },
          { label: "Website forms", options: SITE_FORMS },
          { label: "Forms built in the CRM", options: forms.map((f) => ({ value: f.id, label: f.name || f.slug || f.id })) },
        ]);
      }
    })();
    return () => { alive = false; };
  }, []);
  return groups;
}

interface Props {
  fields: FieldDescriptor[];
  criteria: ConditionGroupNode | null;
  onChange: (criteria: ConditionGroupNode | null) => void;
}

export default function FormTriggerPicker({ fields, criteria, onChange }: Props) {
  const selectId = useId();
  const groups = useFormOptions();
  const split = splitFormLeaf(criteria);
  const current = split.formLeaf ? String(split.formLeaf.value) : "";
  const known = (groups ?? []).some((g) => g.options.some((o) => o.value === current));

  const pickForm = (formId: string) =>
    onChange(joinFormLeaf(formId ? formLeafFor(formId) : null, split.index, split.rest));
  const editRest = (rest: ConditionGroupNode | null) =>
    onChange(joinFormLeaf(split.formLeaf, split.index, rest));

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={selectId} className={labelCls}>Which form</label>
        {split.formElsewhere ? (
          <p className="text-[12px] text-[var(--on-text-muted)]">The form is set inside the conditions below.</p>
        ) : (
          <>
            <select id={selectId} className={inputCls} value={current} onChange={(e) => pickForm(e.target.value)}>
              <option value="">Any form</option>
              {current && !known && <option value={current}>{current}{groups ? " (current)" : ""}</option>}
              {(groups ?? []).filter((g) => g.options.length > 0).map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </optgroup>
              ))}
            </select>
            <p className={hintCls}>
              {current ? "Fires only when this form is submitted." : "Fires for every form submission."}
              {groups === null ? " Loading forms…" : ""}
            </p>
          </>
        )}
      </div>
      <div>
        <span className={labelCls}>And only if</span>
        <CriteriaEditor fields={fields} criteria={split.rest} onChange={editRest} />
      </div>
    </div>
  );
}
