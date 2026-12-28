/**
 * Full nested ALL/ANY condition editor for automation trigger filters, if/then steps and goals.
 * Reuses the Groups ConditionGroupEditor, adds the root all/any switch, and shows any condition
 * the registry can't edit (e.g. formId, an unknown custom field) as a read-only row that is
 * kept byte-identical unless the user removes it.
 *
 * It only calls onChange on a user action, so opening and closing the drawer changes nothing.
 */
import { useId } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
import type { ConditionGroupNode, ConditionLeaf, ConditionLogic } from "@/types/group";
import type { FieldDescriptor } from "@/services/groups/fieldRegistry";
import { newLeaf } from "@/services/groups/nodes";
import ConditionGroupEditor from "@/components/admin/contacts/groups/ConditionGroupEditor";
import { asGroup, describeLeaf, isEditableLeaf } from "./criteria";

interface LockedRowProps {
  leaf: ConditionLeaf;
  fields: FieldDescriptor[];
  onRemove: () => void;
}

/** A condition the builder can't edit: plain-words label + remove. */
function LockedConditionRow({ leaf, fields, onRemove }: LockedRowProps) {
  const d = describeLeaf(leaf, fields);
  return (
    <div className="flex items-start gap-2 py-2 border-b border-dashed border-[var(--on-border)] last:border-b-0">
      <Lock size={12} className="mt-0.5 shrink-0 text-[var(--on-text-muted)]" aria-hidden />
      <div className="flex-1 min-w-0 text-[12px] text-[var(--on-text)]">
        <span className="font-semibold">{d.field}</span>{" "}
        <span className="text-[var(--on-text-muted)]">{d.operator}</span>{" "}
        {d.value && <code className="font-mono break-all">{d.value}</code>}
        <div className="text-[10px] text-[var(--on-text-muted)]">Kept as it is. This condition can't be edited here.</div>
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove condition on ${d.field}`}
        title="Remove condition"
        className="p-1 text-[var(--on-text-muted)] hover:text-red-500"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

interface Props {
  fields: FieldDescriptor[];
  /** Stored criteria (unknown on purpose: old docs may hold another shape). */
  criteria: unknown;
  onChange: (criteria: ConditionGroupNode | null) => void;
  addLabel?: string;
}

export default function CriteriaEditor({ fields, criteria, onChange, addLabel = "Add a condition (optional)" }: Props) {
  const logicId = useId();
  const group = asGroup(criteria);

  if (criteria != null && !group) {
    return (
      <p className="text-[12px] text-[var(--on-text-muted)] border border-dashed border-[var(--on-border)] rounded p-2">
        This filter has a shape the builder can't edit. It is kept as it is.
      </p>
    );
  }

  if (!group) {
    return (
      <button
        type="button"
        onClick={() => onChange({ kind: "group", logic: "AND", children: [newLeaf(fields)] })}
        className="flex items-center gap-1 text-[12px] text-[var(--on-blue)] hover:underline"
      >
        <Plus size={13} /> {addLabel}
      </button>
    );
  }

  // Removing the last condition clears the filter (an empty group would match everyone).
  const handle = (next: ConditionGroupNode) => onChange(next.children.length === 0 ? null : next);

  return (
    <div className="border border-[var(--on-border)] rounded p-2 bg-[var(--on-surface)]">
      <div className="flex items-center gap-2 text-[12px] text-[var(--on-text-muted)]">
        <label htmlFor={logicId}>Match</label>
        <select
          id={logicId}
          className="px-2 py-1 rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
          value={group.logic}
          onChange={(e) => onChange({ ...group, logic: e.target.value as ConditionLogic })}
        >
          <option value="AND">all</option>
          <option value="OR">any</option>
        </select>
        <span>of these conditions</span>
      </div>
      <ConditionGroupEditor
        node={group}
        fields={fields}
        depth={0}
        onChange={handle}
        renderLeafOverride={(leaf, onRemove) =>
          isEditableLeaf(leaf, fields) ? null : <LockedConditionRow leaf={leaf} fields={fields} onRemove={onRemove} />
        }
      />
    </div>
  );
}
