import { Fragment, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import type {
  ConditionGroupNode,
  ConditionLeaf,
  ConditionLogic,
  ConditionNode,
} from "@/types/group";
import type { FieldDescriptor } from "@/services/groups/fieldRegistry";
import { newLeaf, newSubGroup } from "@/services/groups/nodes";
import ConditionRow from "./ConditionRow";

interface Props {
  node: ConditionGroupNode;
  fields: FieldDescriptor[];
  onChange: (node: ConditionGroupNode) => void;
  /** Remove this whole group. Absent for the root (root can't be deleted). */
  onRemove?: () => void;
  depth: number;
  /**
   * Optional: render a leaf yourself (return null to use the normal editable row). Used by the
   * automation builder to show conditions it cannot edit as read-only rows, kept byte-identical.
   */
  renderLeafOverride?: (leaf: ConditionLeaf, onRemove: () => void) => ReactNode | null;
}

/**
 * Recursive editor for one condition group. The root (depth 0) renders no header
 * — the builder's "Contacts will be added… [all/any]…" sentence owns root logic.
 * Sub-groups (depth > 0) render their own compact toggle + remove button and are
 * visually indented. "Add Condition Group" is offered only at the root (one level
 * of nesting); deleting a sub-group's last child auto-removes the sub-group.
 */
export default function ConditionGroupEditor({
  node,
  fields,
  onChange,
  onRemove,
  depth,
  renderLeafOverride,
}: Props) {
  const isSub = depth > 0;

  const setLogic = (logic: ConditionLogic) => onChange({ ...node, logic });

  const replaceChild = (i: number, next: ConditionNode) =>
    onChange({ ...node, children: node.children.map((c, idx) => (idx === i ? next : c)) });

  const addChild = (next: ConditionNode) =>
    onChange({ ...node, children: [...node.children, next] });

  const removeChild = (i: number) => {
    const children = node.children.filter((_, idx) => idx !== i);
    // Auto-remove an emptied sub-group rather than leaving an empty box that the
    // engine would treat as "matches everyone".
    if (children.length === 0 && isSub && onRemove) {
      onRemove();
      return;
    }
    onChange({ ...node, children });
  };

  const duplicateChild = (i: number) =>
    onChange({
      ...node,
      children: [
        ...node.children.slice(0, i + 1),
        structuredClone(node.children[i]),
        ...node.children.slice(i + 1),
      ],
    });

  const body = (
    <>
      {node.children.map((child, i) =>
        child.kind === "leaf" ? (
          <Fragment key={i}>
            {renderLeafOverride?.(child, () => removeChild(i)) ?? (
              <ConditionRow
                leaf={child}
                fields={fields}
                onChange={(next) => replaceChild(i, next)}
                onDuplicate={() => duplicateChild(i)}
                onRemove={() => removeChild(i)}
              />
            )}
          </Fragment>
        ) : (
          <ConditionGroupEditor
            key={i}
            node={child}
            fields={fields}
            depth={depth + 1}
            onChange={(next) => replaceChild(i, next)}
            onRemove={() => removeChild(i)}
            renderLeafOverride={renderLeafOverride}
          />
        )
      )}

      <div className="flex items-center gap-4 mt-2 mb-1">
        <button
          type="button"
          onClick={() => addChild(newLeaf(fields))}
          className="flex items-center gap-1.5 text-sm font-medium text-[var(--on-blue)]"
        >
          <Plus className="w-4 h-4" /> Add New Condition
        </button>
        {/* One level of nesting: groups are only addable at the root. */}
        {depth === 0 && (
          <button
            type="button"
            onClick={() => addChild(newSubGroup(fields))}
            className="flex items-center gap-1.5 text-sm font-medium text-[var(--on-blue)]"
          >
            <Plus className="w-4 h-4" /> Add Condition Group
          </button>
        )}
      </div>
    </>
  );

  if (!isSub) return body;

  return (
    <div className="my-2 pl-3 border-l-2 border-[var(--on-border)]">
      <div className="flex items-center gap-2 py-1 text-sm text-[var(--on-text-muted)]">
        Match
        <select
          className="px-2 py-1 rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
          value={node.logic}
          onChange={(e) => setLogic(e.target.value as ConditionLogic)}
        >
          <option value="AND">all</option>
          <option value="OR">any</option>
        </select>
        of the following:
        <button
          type="button"
          onClick={onRemove}
          title="Remove this group"
          className="ml-auto p-1 text-[var(--on-text-muted)] hover:text-red-500"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {body}
    </div>
  );
}
