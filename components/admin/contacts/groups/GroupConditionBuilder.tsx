import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  emptyGroupRoot,
  type ConditionGroupNode,
  type ConditionLogic,
  type CreateGroupData,
  type Group,
} from "@/types/group";
import type { FieldDescriptor } from "@/services/groups/fieldRegistry";
import { pruneEmptyGroups } from "@/services/groups/nodes";
import ConditionGroupEditor from "./ConditionGroupEditor";

interface Props {
  /** Existing group to edit, or null to create a new one. */
  group: Group | null;
  fields: FieldDescriptor[];
  currentUserId: string;
  onSave: (data: CreateGroupData, id: string | null) => Promise<void> | void;
  onClose: () => void;
}

export default function GroupConditionBuilder({
  group,
  fields,
  currentUserId,
  onSave,
  onClose,
}: Props) {
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<"private" | "shared">("private");
  const [root, setRoot] = useState<ConditionGroupNode>(emptyGroupRoot());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (group) {
      setName(group.name);
      setVisibility(group.permissions.visibility);
      setRoot(group.root);
    } else {
      setName("");
      setVisibility("private");
      setRoot(emptyGroupRoot());
    }
  }, [group]);

  const canSave = name.trim().length > 0 && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    const data: CreateGroupData = {
      name: name.trim(),
      permissions: { visibility, ownerId: group?.permissions.ownerId ?? currentUserId },
      root: pruneEmptyGroups(root),
      createdBy: group?.createdBy ?? currentUserId,
    };
    try {
      await onSave(data, group?.id ?? null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-6 overflow-y-auto">
      <div className="on-crm w-full max-w-4xl rounded-lg shadow-xl bg-[var(--on-surface)] border border-[var(--on-border)]">
        {/* header */}
        <div className="flex items-center gap-3 px-5 py-3 border-b border-[var(--on-border)]">
          <input
            autoFocus
            placeholder="Add a Group Name..."
            className="flex-1 px-3 py-2 text-sm rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-[var(--on-text-muted)]">
            Permissions:
            <select
              className="px-2 py-1.5 rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as "private" | "shared")}
            >
              <option value="private">Only I can view and edit</option>
              <option value="shared">Everyone can view and edit</option>
            </select>
          </label>
          <button type="button" onClick={onClose} className="p-1 text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* logic line */}
        <div className="px-5 py-3 text-sm text-[var(--on-text-muted)] border-b border-[var(--on-border)] flex items-center gap-2">
          Contacts will be added to this group if
          <select
            className="px-2 py-1 rounded border bg-[var(--on-surface)] border-[var(--on-border)] text-[var(--on-text)]"
            value={root.logic}
            onChange={(e) =>
              setRoot((r) => ({ ...r, logic: e.target.value as ConditionLogic }))
            }
          >
            <option value="AND">all</option>
            <option value="OR">any</option>
          </select>
          of the following conditions are met.
        </div>

        {/* conditions */}
        <div className="px-5 py-2 max-h-[50vh] overflow-y-auto">
          {root.children.length === 0 && (
            <p className="py-4 text-sm text-[var(--on-text-muted)]">
              No conditions yet. Add one below — an empty group matches everyone.
            </p>
          )}
          <ConditionGroupEditor node={root} fields={fields} onChange={setRoot} depth={0} />
        </div>

        {/* footer */}
        <div className="flex items-center justify-end gap-4 px-5 py-3 border-t border-[var(--on-border)]">
          <button type="button" onClick={onClose} className="text-sm text-[var(--on-text-muted)] hover:text-[var(--on-text)]">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className="text-sm font-semibold text-[var(--on-blue)] disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
