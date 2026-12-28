import type { ElementType } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  GripVertical, Trash2, Copy,
  Type, Mail, Hash, Phone, AlignLeft, Calendar,
  ChevronDown, ListChecks, CheckSquare,
  Upload, Star, PenTool,
  Heading, FileText, Minus,
} from "lucide-react";
import type { FormField, FormFieldType } from "../../../types/form";

const fieldIcons: Record<FormFieldType, ElementType> = {
  text: Type, email: Mail, number: Hash, phone: Phone,
  textarea: AlignLeft, date: Calendar, dropdown: ChevronDown,
  multiselect: ListChecks, checkbox: CheckSquare,
  file: Upload, rating: Star, signature: PenTool,
  heading: Heading, paragraph: FileText, divider: Minus,
};

interface SortableFieldItemProps {
  field: FormField;
  isSelected: boolean;
  onSelect: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

function SortableFieldItem({ field, isSelected, onSelect, onDelete, onDuplicate }: SortableFieldItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const Icon = fieldIcons[field.type] || FileText;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group bg-white dark:bg-dark-bgSecondary rounded-lg border transition-all
                ${isSelected
          ? "border-brand-primary ring-2 ring-brand-primary/20"
          : "border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600"
        }`}
    >
      <div className="flex items-center gap-2 p-3">
        <button
          {...attributes}
          {...listeners}
          className="p-1 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 touch-none"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <button onClick={onSelect} className="flex-1 flex items-center gap-3 text-left min-w-0">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0
                        ${isSelected ? "bg-brand-primary text-white" : "bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400"}`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
              {field.label || field.type}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {field.type}{field.required ? " • Required" : ""}
              {field.width === 'half' ? " • Half" : ""}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button onClick={onDuplicate} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-dark-bgTertiary text-gray-400 hover:text-gray-600" title="Duplicate">
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button onClick={onDelete} className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-600" title="Delete">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface FormFieldListProps {
  fields: FormField[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onReorder: (fields: FormField[]) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
}

export default function FormFieldList({ fields, selectedId, onSelect, onReorder, onDelete, onDuplicate }: FormFieldListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIndex = fields.findIndex(f => f.id === active.id);
      const newIndex = fields.findIndex(f => f.id === over.id);
      const reordered = arrayMove(fields, oldIndex, newIndex).map((f, i) => ({ ...f, order: i }));
      onReorder(reordered);
    }
  };

  if (fields.length === 0) {
    return (
      <div className="text-center py-8 px-4 border-2 border-dashed border-gray-200 dark:border-dark-border rounded-lg">
        <FileText className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
        <p className="text-gray-500 dark:text-gray-400 text-sm">No fields yet. Add your first field below.</p>
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={fields.map(f => f.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {fields.map(field => (
            <SortableFieldItem
              key={field.id}
              field={field}
              isSelected={selectedId === field.id}
              onSelect={() => onSelect(field.id)}
              onDelete={() => onDelete(field.id)}
              onDuplicate={() => onDuplicate(field.id)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
