import React from "react";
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
  GripVertical,
  Eye,
  EyeOff,
  Trash2,
  Image,
  FileText,
  List,
  Target,
  CreditCard,
  HelpCircle,
  MessageSquare,
  Megaphone,
  Images,
  Code,
  BookOpen,
  Map,
  Sparkles,
  Quote,
  LayoutGrid,
  Heart,
  BarChart3,
} from "lucide-react";
import { ProgramSection, SectionType } from "../../../types/program";

interface SectionListProps {
  sections: ProgramSection[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onReorder: (sections: ProgramSection[]) => void;
  onToggleVisibility: (id: string) => void;
  onDelete: (id: string) => void;
}

// Icon mapping for section types
const sectionIcons: Record<SectionType, React.ElementType> = {
  hero: Image,
  description: FileText,
  features: List,
  outcomes: Target,
  pricing: CreditCard,
  faq: HelpCircle,
  testimonials: MessageSquare,
  cta: Megaphone,
  gallery: Images,
  custom: Code,
  story: BookOpen,
  journey: Map,
  transformation: Sparkles,
  quote: Quote,
  "immersive-gallery": LayoutGrid,
  philosophy: Heart,
  stats: BarChart3,
};

// Label mapping for section types
const sectionLabels: Record<SectionType, string> = {
  hero: "Hero",
  description: "Description",
  features: "Features",
  outcomes: "Outcomes",
  pricing: "Pricing",
  faq: "FAQ",
  testimonials: "Testimonials",
  cta: "Call to Action",
  gallery: "Image Gallery",
  custom: "Custom HTML",
  story: "Story",
  journey: "Journey",
  transformation: "Transformation",
  quote: "Quote",
  "immersive-gallery": "Immersive Gallery",
  philosophy: "Philosophy",
  stats: "Stats",
};

// Get display title for a section
function getSectionTitle(section: ProgramSection): string {
  const labels = sectionLabels[section.type as SectionType] || "Section";
  // Try to get a heading from the section if it has one
  const heading = (section as any).heading || (section as any).title;
  return heading || labels;
}

// Sortable Section Item
interface SortableSectionItemProps {
  section: ProgramSection;
  isSelected: boolean;
  onSelect: () => void;
  onToggleVisibility: () => void;
  onDelete: () => void;
}

function SortableSectionItem({
  section,
  isSelected,
  onSelect,
  onToggleVisibility,
  onDelete,
}: SortableSectionItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const Icon = sectionIcons[section.type] || FileText;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group bg-white dark:bg-dark-bgSecondary rounded-lg border transition-all
                ${isSelected
          ? "border-brand-primary ring-2 ring-brand-primary/20"
          : "border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600"
        }
                ${!section.isVisible ? "opacity-60" : ""}`}
    >
      <div className="flex items-center gap-2 p-3">
        {/* Drag handle */}
        <button
          {...attributes}
          {...listeners}
          className="p-1 cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600
                   dark:hover:text-gray-300 touch-none"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        {/* Icon and content */}
        <button
          onClick={onSelect}
          className="flex-1 flex items-center gap-3 text-left min-w-0"
        >
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0
                      ${isSelected
                ? "bg-brand-primary text-white"
                : "bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400"
              }`}
          >
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
              {getSectionTitle(section)}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {sectionLabels[section.type]}
            </p>
          </div>
        </button>

        {/* Actions */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onToggleVisibility}
            className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-dark-bgTertiary
                     text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            title={section.isVisible ? "Hide section" : "Show section"}
          >
            {section.isVisible ? (
              <Eye className="w-4 h-4" />
            ) : (
              <EyeOff className="w-4 h-4" />
            )}
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20
                     text-gray-400 hover:text-red-600"
            title="Delete section"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SectionList({
  sections,
  selectedId,
  onSelect,
  onReorder,
  onToggleVisibility,
  onDelete,
}: SectionListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = sections.findIndex((s) => s.id === active.id);
      const newIndex = sections.findIndex((s) => s.id === over.id);
      const newSections = arrayMove(sections, oldIndex, newIndex);
      // Update order values
      const reorderedSections = newSections.map((section, index) => ({
        ...section,
        order: index,
      }));
      onReorder(reorderedSections);
    }
  };

  if (sections.length === 0) {
    return (
      <div className="text-center py-8 px-4 border-2 border-dashed border-gray-200 dark:border-dark-border rounded-lg">
        <FileText className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
        <p className="text-gray-500 dark:text-gray-400 text-sm">
          No sections yet. Add your first section below.
        </p>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={sections.map((s) => s.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-2">
          {sections.map((section) => (
            <SortableSectionItem
              key={section.id}
              section={section}
              isSelected={selectedId === section.id}
              onSelect={() => onSelect(section.id)}
              onToggleVisibility={() => onToggleVisibility(section.id)}
              onDelete={() => onDelete(section.id)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
