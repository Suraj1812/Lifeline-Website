import type { WorkshopSection, WorkshopSectionType } from '@/types/workshopSection';
import { WORKSHOP_SECTIONS } from '@/components/workshops/sections/registry';

/**
 * Starter presets — the answer to "let marketing create new pages like this".
 *
 * One click scaffolds the whole shape with placeholder copy, so the job becomes
 * filling in text rather than choosing an architecture. Chosen over a
 * duplicate-workshop action for the first release: duplication carries over
 * meetingLink, videoUrl and scheduledDate on a shared, unprefixed production
 * collection, and a copied Zoom link would send real registrants to the wrong call.
 */
export interface WorkshopSectionPreset {
  key: string;
  label: string;
  description: string;
  types: readonly WorkshopSectionType[];
}

export const WORKSHOP_SECTION_PRESETS: readonly WorkshopSectionPreset[] = [
  {
    key: 'full',
    label: 'Full landing page',
    description:
      'The complete narrative: the promise, the agenda, the pathway, who it is for, proof, and questions.',
    types: ['statement', 'agenda', 'pathway', 'checklist', 'stats', 'faq'],
  },
  {
    key: 'teaser',
    label: 'Short announcement',
    description: 'Three blocks for a quick, low-effort page.',
    types: ['statement', 'agenda', 'faq'],
  },
  {
    key: 'blank',
    label: 'Start blank',
    description: 'Add sections one at a time.',
    types: [],
  },
];

/** Fresh ids and contiguous order every time — never reuse a preset's array. */
export function buildPresetSections(key: string): WorkshopSection[] {
  const preset = WORKSHOP_SECTION_PRESETS.find((p) => p.key === key);
  return (preset?.types ?? []).map((type, i) => WORKSHOP_SECTIONS[type].createDefault(i));
}
