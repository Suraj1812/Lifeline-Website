import { lazy } from 'react';
import type { ComponentType, LazyExoticComponent } from 'react';
import type { WorkshopSection, WorkshopSectionType } from '@/types/workshopSection';

/**
 * Admin-only editor registry, keyed by the same union as the public registry at
 * components/workshops/sections/registry.tsx and checked by the same mapped type,
 * so the two can never drift or miss a type.
 *
 * Kept SEPARATE from the public registry on purpose. WorkshopDetailPageRedesign
 * imports that one; a combined object would pull all eight editors into the public
 * chunk for every visitor. Each entry is a dynamic import, so Rollup emits one
 * chunk per editor and the admin loads only what it opens.
 */
export interface WorkshopSectionEditorProps<T extends WorkshopSection = WorkshopSection> {
  section: T;
  onChange: (updates: Partial<T>) => void;
  /** Absent until the workshop has been saved once. The custom editor needs it to check a signature. */
  workshopId?: string;
  /** Another section carries the same id. Pasted HTML under such an id is never signed. */
  idRepeated?: boolean;
  /** Custom HTML only: a save will sign this section without asking (see workshopHtmlSignatureRules). */
  signsOnSave?: boolean;
}

type EditorFor<K extends WorkshopSectionType> = LazyExoticComponent<
  ComponentType<WorkshopSectionEditorProps<Extract<WorkshopSection, { type: K }>>>
>;

export const WORKSHOP_SECTION_EDITORS = {
  statement: lazy(() => import('./StatementEditor')),
  agenda: lazy(() => import('./AgendaEditor')),
  pathway: lazy(() => import('./PathwayEditor')),
  checklist: lazy(() => import('./ChecklistEditor')),
  stats: lazy(() => import('./StatsEditor')),
  faq: lazy(() => import('./FaqEditor')),
  richText: lazy(() => import('./RichTextEditor')),
  custom: lazy(() => import('./CustomEditor')),
} satisfies { [K in WorkshopSectionType]: EditorFor<K> };

/** Safe lookup — undefined for a type this bundle does not know how to edit. */
export function getWorkshopSectionEditor(
  type: string
): LazyExoticComponent<ComponentType<WorkshopSectionEditorProps>> | undefined {
  return (
    WORKSHOP_SECTION_EDITORS as Record<
      string,
      LazyExoticComponent<ComponentType<WorkshopSectionEditorProps>> | undefined
    >
  )[type];
}
