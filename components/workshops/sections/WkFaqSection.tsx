import type { WorkshopFaqItem, WorkshopFaqSection } from '@/types/workshopSection';
import { safeArray, text } from './accents';

/**
 * Design `.faq`: a static numbered list, not an accordion.
 *
 * Kept static deliberately — every answer stays in the DOM for Ctrl-F and for the
 * server-side FAQPage schema, and there is no expand/collapse state to get wrong.
 */
export default function WkFaqSection({ section }: { section: WorkshopFaqSection }) {
  const heading = text(section.heading);
  const items = safeArray<WorkshopFaqItem>(section.items).filter((i) => text(i?.question));

  if (!heading && items.length === 0) return null;

  return (
    <>
      {heading && (
        <h2 className="mx-auto max-w-[20ch] text-center text-[clamp(26px,3.2vw,36px)]">{heading}</h2>
      )}
      {items.length > 0 && (
        <dl className="mx-auto mt-12 max-w-[720px]">
          {items.map((item, i) => (
            <div
              key={i}
              className="border-b border-[var(--wk-line)] py-[26px] first:border-t first:border-[var(--wk-line)]"
            >
              <dt className="wk-display flex items-baseline gap-3.5 text-[18.5px]">
                {/* The design switches this one span back to the body face. */}
                <span aria-hidden="true" className="wk-body text-[14px] font-semibold text-[var(--wk-turquoise)]">
                  {String(i + 1).padStart(2, '0')}
                </span>
                {item.question}
              </dt>
              {text(item.answer) && (
                <dd className="m-0 ml-[34px] mt-2.5 max-w-[56ch] whitespace-pre-line text-[15px] text-[var(--wk-ink-soft)]">
                  {item.answer}
                </dd>
              )}
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
