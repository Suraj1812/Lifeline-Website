import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Heart, Pencil, Trash2, X } from "lucide-react";
import type { Group } from "@/types/group";
import { ALL_GROUP_ID } from "@/types/group";

interface Props {
  groups: Group[];
  activeGroupId: string;
  onSelect: (groupId: string) => void;
  onNewGroup: () => void;
  onEditGroup: (group: Group) => void;
  onDeleteGroup: (group: Group) => void;
  isFavorite: (groupId: string) => boolean;
  toggleFavorite: (groupId: string) => void;
}

export default function GroupDropdown({
  groups,
  activeGroupId,
  onSelect,
  onNewGroup,
  onEditGroup,
  onDeleteGroup,
  isFavorite,
  toggleFavorite,
}: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const activeName =
    activeGroupId === ALL_GROUP_ID
      ? "All"
      : groups.find((g) => g.id === activeGroupId)?.name ?? "All";

  // Favorites first (alphabetical), then the rest (alphabetical).
  const favs = groups.filter((g) => isFavorite(g.id));
  const rest = groups.filter((g) => !isFavorite(g.id));

  const select = (id: string) => {
    onSelect(id);
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm rounded hover:bg-[var(--on-row-hover)] min-w-[200px] justify-between border border-[var(--on-border)]"
      >
        <span className="truncate">{activeName}</span>
        <span className="flex items-center gap-1 text-[var(--on-text-muted)]">
          {activeGroupId !== ALL_GROUP_ID && (
            <X
              className="w-3.5 h-3.5 hover:text-[var(--on-text)]"
              onClick={(e) => {
                e.stopPropagation();
                select(ALL_GROUP_ID);
              }}
            />
          )}
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {open && (
        <div className="absolute z-40 mt-1 w-72 max-h-96 overflow-y-auto rounded-md shadow-lg bg-[var(--on-surface)] border border-[var(--on-border)]">
          <button
            type="button"
            onClick={() => {
              onNewGroup();
              setOpen(false);
            }}
            className="flex items-center gap-2 w-full px-3 py-2 text-sm font-medium text-[var(--on-blue)] border-b border-[var(--on-border)]"
          >
            <Plus className="w-4 h-4" /> New Group
          </button>

          <GroupRow
            label="All"
            active={activeGroupId === ALL_GROUP_ID}
            onClick={() => select(ALL_GROUP_ID)}
          />

          {[...favs, ...rest].map((g) => (
            <GroupRow
              key={g.id}
              label={g.name}
              active={activeGroupId === g.id}
              favorite={isFavorite(g.id)}
              onClick={() => select(g.id)}
              onToggleFavorite={() => toggleFavorite(g.id)}
              onEdit={() => {
                onEditGroup(g);
                setOpen(false);
              }}
              onDelete={() => onDeleteGroup(g)}
            />
          ))}

          {groups.length === 0 && (
            <p className="px-3 py-3 text-xs text-[var(--on-text-muted)]">
              No saved groups yet. Create one with “New Group”.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function GroupRow({
  label,
  active,
  favorite,
  onClick,
  onToggleFavorite,
  onEdit,
  onDelete,
}: {
  label: string;
  active: boolean;
  favorite?: boolean;
  onClick: () => void;
  onToggleFavorite?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  return (
    <div
      className={
        "group flex items-center justify-between px-3 py-2 text-sm cursor-pointer " +
        (active ? "bg-[var(--on-blue)] text-white" : "hover:bg-[var(--on-row-hover)]")
      }
      onClick={onClick}
    >
      <span className="truncate">{label}</span>
      <span className="flex items-center gap-2 shrink-0">
        {onEdit && (
          <Pencil
            className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
          />
        )}
        {onDelete && (
          <Trash2
            className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 hover:text-red-600"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
          />
        )}
        {onToggleFavorite && (
          <Heart
            className={
              "w-4 h-4 " +
              (favorite ? "fill-current opacity-100" : "opacity-0 group-hover:opacity-100")
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
          />
        )}
      </span>
    </div>
  );
}
