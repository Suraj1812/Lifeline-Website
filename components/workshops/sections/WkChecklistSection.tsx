import React from 'react';
import type { WorkshopChecklistItem, WorkshopChecklistSection } from '@/types/workshopSection';
import { accentVar, safeArray, text } from './accents';

/**
 * Split a heading around the FIRST occurrence of `highlight`.
 *
 * A substring rather than markup, so nothing on the public page parses HTML. No-ops
 * safely when the substring is absent, empty, or longer than the heading — and only
 * ever highlights the first match, so a repeated word cannot produce a striped heading.
 */
function renderHeading(heading: string, highlight?: string): React.ReactNode {
  if (!highlight || !highlight.trim()) return heading;
  const at = heading.indexOf(highlight);
  if (at === -1) return heading;
  return (
    <>
      {heading.slice(0, at)}
      <em className="wk-highlight">{highlight}</em>
      {heading.slice(at + highlight.length)}
    </>
  );
}

/** Design `.who`: "You eat every single day…" plus the dot-marked fit list. */
export default function WkChecklistSection({ section }: { section: WorkshopChecklistSection }) {
  const heading = text(section.heading);
  const intro = text(section.intro);
  const items = safeArray<WorkshopChecklistItem>(section.items).filter((i) => text(i?.text));

  if (!heading && items.length === 0) return null;

  return (
    <div className="mx-auto max-w-[760px] text-center">
      {heading && (
        <h2 className="text-[clamp(28px,3.6vw,42px)] leading-[1.28]">
          {renderHeading(heading, section.headingHighlight)}
        </h2>
      )}
      {intro && (
        <p className="mt-[22px] text-[16px] font-semibold text-[var(--wk-ink-soft)]">{intro}</p>
      )}

      {items.length > 0 && (
        <ul className="wk-fit-list mx-auto mt-8 flex max-w-[640px] list-none flex-col p-0 text-left">
          {items.map((item, i) => (
            <li
              key={i}
              className="relative m-0 mb-3.5 flex items-start gap-4 rounded-2xl border border-[var(--wk-line)] bg-[var(--wk-surface)] px-[22px] py-[18px] text-[15.5px]"
            >
              <span
                aria-hidden="true"
                className="wk-fit-check"
                style={{ background: accentVar(item.accent, i) }}
              />
              <span className="whitespace-pre-line">{item.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
