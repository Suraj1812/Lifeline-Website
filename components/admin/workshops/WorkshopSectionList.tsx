import type { FC } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertTriangle, Eye, EyeOff, GripVertical, Trash2 } from 'lucide-react';
import type { WorkshopSection } from '@/types/workshopSection';
import { getWorkshopSectionDef } from '@/components/workshops/sections/registry';
import { repeatedSectionIds, rowKeyOf } from '@/services/workshopHtmlSignatureRules';

/**
 * What this list and the panel know a row by: its in-memory row key, not the stored id.
 * The database is writable by anyone, so two sections can carry one id; by id, a click on
 * one row would select, edit or delete both. The id is only the fallback for a section
 * the page has not given a row.
 */
export const sectionRowKey = (section: WorkshopSection): string => rowKeyOf(section) ?? section.id;

interface Props {
  sections: WorkshopSection[];
  /** Row keys (see sectionRowKey), not section ids. */
  selectedKey: string | null;
  onSelect: (rowKey: string) => void;
  onReorder: (sections: WorkshopSection[]) => void;
  onToggleVisibility: (rowKey: string) => void;
  onDelete: (rowKey: string) => void;
}

interface RowProps {
  section: WorkshopSection;
  rowKey: string;
  /** Another section carries the same id. One of the two has to go. */
  idRepeated: boolean;
  selected: boolean;
  onSelect: () => void;
  onToggleVisibility: () => void;
  onDelete: () => void;
}

const Row: FC<RowProps> = ({ section, rowKey, idRepeated, selected, onSelect, onToggleVisibility, onDelete }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: rowKey,
  });
  // Icon and label come from the one registry, not a hand-maintained map — the
  // programs builder keeps two of those and duplicates one of them again.
  const def = getWorkshopSectionDef(section.type);
  const Icon = def?.icon ?? AlertTriangle;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-lg border p-2 ${
        isDragging ? 'opacity-50' : ''
      } ${
        selected
          ? 'border-brand-primary bg-brand-primaryLight dark:bg-brand-primary/10'
          : 'border-gray-200 bg-white dark:border-dark-border dark:bg-dark-bgSecondary'
      } ${!def || idRepeated ? 'border-amber-400 bg-amber-50 dark:bg-amber-900/20' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder ${def?.label ?? section.type}`}
        className="cursor-grab rounded p-1 text-gray-300 hover:text-gray-500"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <Icon className={`h-4 w-4 shrink-0 ${def ? 'text-gray-400' : 'text-amber-600'}`} />
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-sm ${
              section.isVisible
                ? 'text-gray-900 dark:text-white'
                : 'text-gray-400 line-through dark:text-gray-500'
            }`}
          >
            {def ? def.summarize(section) : `Unknown: ${section.type}`}
          </span>
          {idRepeated ? (
            <span className="block text-xs text-amber-700 dark:text-amber-300">
              Shares its id with another section — delete one
            </span>
          ) : (
            <span className="block text-xs text-gray-400">{def?.label ?? 'Not editable here'}</span>
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={onToggleVisibility}
        aria-label={section.isVisible ? 'Hide section' : 'Show section'}
        className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"
      >
        {section.isVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label="Delete section"
        className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
};

export default function WorkshopSectionList({
  sections,
  selectedKey,
  onSelect,
  onReorder,
  onToggleVisibility,
  onDelete,
}: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const repeatedIds = repeatedSectionIds(sections);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = sections.findIndex((s) => sectionRowKey(s) === active.id);
    const to = sections.findIndex((s) => sectionRowKey(s) === over.id);
    if (from < 0 || to < 0) return;
    onReorder(arrayMove(sections, from, to));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={sections.map(sectionRowKey)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {sections.map((section) => {
            const rowKey = sectionRowKey(section);
            return (
              <Row
                key={rowKey}
                section={section}
                rowKey={rowKey}
                idRepeated={repeatedIds.has(section.id)}
                selected={rowKey === selectedKey}
                onSelect={() => onSelect(rowKey)}
                onToggleVisibility={() => onToggleVisibility(rowKey)}
                onDelete={() => onDelete(rowKey)}
              />
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
}
