import type { ComponentType } from 'react';
import type { WorkshopSection } from '@/types/workshopSection';
import { getWorkshopSectionDef } from './registry';

/** Warn once per section id — a re-render must not spam the console. */
const warned = new Set<string>();

/**
 * Render one section, or nothing if this bundle does not know its type.
 *
 * Better than the programs equivalent (DynamicProgramPage.tsx:110), which returns
 * null silently, so a typo'd type produces a blank band with no signal anywhere.
 * Here an unrecognised type warns once in every environment, and in dev renders a
 * visible marker so an admin previewing locally sees the problem immediately. In
 * production it renders nothing — a visitor must never see debug chrome.
 */
export default function WorkshopSectionRenderer({ section }: { section: WorkshopSection }) {
  const def = getWorkshopSectionDef(section.type);

  if (!def) {
    if (!warned.has(section.id)) {
      warned.add(section.id);
      console.warn('[workshops] Unrecognised section type — skipping', {
        id: section.id,
        type: section.type,
      });
    }
    if (import.meta.env.DEV) {
      return (
        <div className="mx-auto max-w-[720px] rounded-xl border-2 border-dashed border-[var(--wk-line)] p-6 text-center text-sm text-[var(--wk-ink-soft)]">
          Unrecognised section type <code className="font-mono">{section.type}</code> ({section.id}).
          It is preserved on save but cannot be rendered by this build.
        </div>
      );
    }
    return null;
  }

  const Renderer = def.Renderer as ComponentType<{ section: WorkshopSection }>;
  return <Renderer section={section} />;
}
