import type { WorkshopPathwaySection, WorkshopPathwayStop } from '@/types/workshopSection';
import { accentVar, safeArray, text } from './accents';

/** Design `.journey`: copy on the left, a dotted spine of labelled stops on the right. */
export default function WkPathwaySection({ section }: { section: WorkshopPathwaySection }) {
  const heading = text(section.heading);
  const body = text(section.body);
  const stops = safeArray<WorkshopPathwayStop>(section.stops).filter((s) => text(s?.label));

  if (!heading && stops.length === 0) return null;

  // Clamp rather than trust: an out-of-range index from hand-edited data would
  // otherwise emphasise nothing at all.
  const emphasis =
    typeof section.emphasisIndex === 'number' &&
    section.emphasisIndex >= 0 &&
    section.emphasisIndex < stops.length
      ? section.emphasisIndex
      : 0;

  return (
    <div className="wk-journey-grid">
      <div>
        {heading && <h2 className="max-w-[14ch] text-[clamp(26px,3.2vw,36px)]">{heading}</h2>}
        {body && (
          <p className="mt-4 max-w-[48ch] whitespace-pre-line text-[16px] text-[var(--wk-ink-soft)]">
            {body}
          </p>
        )}
      </div>

      {stops.length > 0 && (
        <ol className="wk-journey-path relative m-0 list-none">
          <span aria-hidden="true" className="wk-dotline" />
          {stops.map((stop, i) => (
            <li key={i} className="relative flex items-center gap-4 py-4">
              <span
                aria-hidden="true"
                className={i === emphasis ? 'wk-dot wk-dot-lg' : 'wk-dot'}
                style={{ background: i === emphasis ? 'var(--wk-turquoise)' : accentVar(undefined, i) }}
              />
              <span className="wk-display text-[17px]">{stop.label}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
