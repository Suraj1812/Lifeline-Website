import type { Workshop } from '@/types/workshop';
import { WORKSHOP_TEXT, toWorkshopLanguage } from '@/functions/src/shared/workshopText';
import type { WorkshopSection } from '@/types/workshopSection';

/**
 * The body shown for a workshop nobody has authored sections for — i.e. every
 * workshop that exists on the day this ships.
 *
 * Carries `workshop.description` through the richText renderer, which is plain text
 * with `whitespace-pre-line` — semantically identical to how
 * WorkshopDetailPage.tsx:224 renders that field today. So an existing workshop whose
 * copy contains a `<` or `&` looks exactly as it does now.
 *
 * Returns [] when there is no description: hero + hosts + register is already a
 * complete, registerable page. Deliberately NO "Coming Soon" placeholder — programs
 * render one (DynamicProgramPage.tsx:206-224) and copying it here would put
 * "Coming Soon" on a live workshop people can sign up for.
 *
 * Tags are NOT folded in. They stay in the fixed strip below the register band,
 * rendered unconditionally as they are today, so they cannot be duplicated once an
 * admin authors real sections.
 */
export function deriveFallbackSections(workshop: Workshop): WorkshopSection[] {
  if (!workshop.description?.trim()) return [];

  return [
    {
      id: 'auto-description',
      type: 'richText',
      order: 0,
      isVisible: true,
      heading: WORKSHOP_TEXT[toWorkshopLanguage(workshop.language)].aboutWorkshop,
      // Not trimmed — the author's leading/trailing line breaks are theirs.
      body: workshop.description,
      tint: 'surface',
    },
  ];
}
