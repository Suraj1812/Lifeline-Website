import type { ComponentType } from 'react';
import {
  AlignCenter,
  BarChart3,
  Clock3,
  Code2,
  HelpCircle,
  ListChecks,
  Route,
  Type,
} from 'lucide-react';
import {
  createWorkshopSectionId,
  WORKSHOP_SECTION_TYPES,
  type WorkshopSection,
  type WorkshopSectionType,
} from '@/types/workshopSection';

import WkStatementSection from './WkStatementSection';
import WkAgendaSection from './WkAgendaSection';
import WkPathwaySection from './WkPathwaySection';
import WkChecklistSection from './WkChecklistSection';
import WkStatsSection from './WkStatsSection';
import WkFaqSection from './WkFaqSection';
import WkRichTextSection from './WkRichTextSection';
import WkCustomSection from './WkCustomSection';

/**
 * THE registry — one place to add a section type.
 *
 * The program builder spreads the same mapping across four files
 * (types/program.ts:401 SECTION_TYPES + :422 createDefaultSection,
 * DynamicProgramPage.tsx:59 renderer switch, SectionEditor.tsx:47 editor switch,
 * SectionList.tsx:54/:75 icon+label maps duplicated again in
 * SectionTypeSelector.tsx:32) — each with a `|| FileText` or `default: return null`
 * fallback that makes a forgotten entry invisible rather than loud. Adding a type
 * there means editing four places and finding out later which one you missed.
 *
 * The `satisfies` clause below is a MAPPED type over the union, so adding a ninth
 * member to WorkshopSection is an immediate compile error here, at exactly one
 * location, until every field is supplied.
 *
 * Editors are NOT in this object. They live in the admin-only registry at
 * components/admin/workshops/sections/editors.ts, keyed by the same union and
 * checked by the same mapped type. WorkshopDetailPage is imported by the public
 * bundle; a combined object would drag every admin editor in with it.
 *
 * Rule that keeps the import graph acyclic: no section component imports this file.
 */
export interface WorkshopSectionDefinition<T extends WorkshopSection = WorkshopSection> {
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  createDefault: (order: number) => T;
  Renderer: ComponentType<{ section: T }>;
  /** Row label in the admin builder list. Replaces the programs `(section as any).heading` cast. */
  summarize: (section: T) => string;
}

const base = (order: number) => ({
  id: createWorkshopSectionId(),
  order,
  isVisible: true,
});

export const WORKSHOP_SECTIONS = {
  statement: {
    label: 'Statement',
    description: 'A centred claim, with up to two supporting cards.',
    icon: AlignCenter,
    createDefault: (order) => ({ ...base(order), type: 'statement', heading: '', body: '', cards: [] }),
    Renderer: WkStatementSection,
    summarize: (s) => s.heading || 'Statement',
  },

  agenda: {
    label: 'Agenda',
    description: 'Timed rows — "What happens in the 60 minutes".',
    icon: Clock3,
    createDefault: (order) => ({
      ...base(order),
      type: 'agenda',
      heading: 'What happens in the 60 minutes',
      intro: '',
      items: [{ timeLabel: '0–10 min', title: '', description: '' }],
    }),
    Renderer: WkAgendaSection,
    summarize: (s) => s.heading || 'Agenda',
  },

  pathway: {
    label: 'Pathway',
    description: 'Copy beside a dotted line of labelled stops.',
    icon: Route,
    createDefault: (order) => ({
      ...base(order),
      type: 'pathway',
      heading: '',
      body: '',
      stops: [{ label: '' }, { label: '' }, { label: '' }],
      emphasisIndex: 0,
    }),
    Renderer: WkPathwaySection,
    summarize: (s) => s.heading || 'Pathway',
  },

  checklist: {
    label: "Who it's for",
    description: 'A heading with a highlighted phrase, plus dot-marked cards.',
    icon: ListChecks,
    createDefault: (order) => ({
      ...base(order),
      type: 'checklist',
      heading: "Who it's for",
      headingHighlight: '',
      intro: '',
      items: [{ text: '' }],
    }),
    Renderer: WkChecklistSection,
    summarize: (s) => s.heading || "Who it's for",
  },

  stats: {
    label: 'Stats',
    description: 'Three headline numbers, optionally with a testimonial.',
    icon: BarChart3,
    createDefault: (order) => ({
      ...base(order),
      type: 'stats',
      heading: '',
      intro: '',
      stats: [
        { value: '', label: '' },
        { value: '', label: '' },
        { value: '', label: '' },
      ],
    }),
    Renderer: WkStatsSection,
    summarize: (s) => s.heading || 'Stats',
  },

  faq: {
    label: 'FAQ',
    description: 'Numbered questions and answers.',
    icon: HelpCircle,
    createDefault: (order) => ({
      ...base(order),
      type: 'faq',
      heading: 'Questions people ask',
      items: [{ question: '', answer: '' }],
    }),
    Renderer: WkFaqSection,
    summarize: (s) => s.heading || 'FAQ',
  },

  richText: {
    label: 'Text band',
    description: 'A heading and paragraphs on a tinted band.',
    icon: Type,
    createDefault: (order) => ({
      ...base(order),
      type: 'richText',
      heading: '',
      body: '',
      tint: 'leaf-soft',
    }),
    Renderer: WkRichTextSection,
    summarize: (s) => s.heading || 'Text band',
  },

  custom: {
    label: 'Custom HTML',
    description: 'Raw HTML for embeds. Use sparingly.',
    icon: Code2,
    createDefault: (order) => ({ ...base(order), type: 'custom', html: '' }),
    Renderer: WkCustomSection,
    summarize: () => 'Custom HTML',
  },
} satisfies {
  [K in WorkshopSectionType]: WorkshopSectionDefinition<Extract<WorkshopSection, { type: K }>>;
};

/**
 * Safe lookup. Returns undefined for a type this bundle does not know — which is a
 * real state, not a bug: normalizeWorkshopSections deliberately preserves sections
 * written by a newer bundle so an older one cannot delete them on save.
 */
export function getWorkshopSectionDef(
  type: string
): WorkshopSectionDefinition | undefined {
  return (WORKSHOP_SECTIONS as Record<string, WorkshopSectionDefinition | undefined>)[type];
}

/** Ordered list for the "Add section" picker. */
export const WORKSHOP_SECTION_MENU = WORKSHOP_SECTION_TYPES.map((type) => ({
  type,
  ...WORKSHOP_SECTIONS[type],
}));
