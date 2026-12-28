import type { WorkshopStatItem, WorkshopStatsSection } from '@/types/workshopSection';
import { safeArray, text } from './accents';

/** Initials from a name, when the author left the avatar blank. */
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** Design `.credibility`: a hairline 3-up stat grid, optionally with a testimonial. */
export default function WkStatsSection({ section }: { section: WorkshopStatsSection }) {
  const heading = text(section.heading);
  const intro = text(section.intro);
  const stats = safeArray<WorkshopStatItem>(section.stats).filter((s) => text(s?.value) || text(s?.label));
  const t = section.testimonial;
  const quote = text(t?.quote);
  const authorName = text(t?.authorName);

  if (!heading && stats.length === 0 && !quote) return null;

  return (
    <div className="text-center">
      {heading && (
        <h2 className="mx-auto max-w-[22ch] text-[clamp(26px,3.2vw,36px)]">{heading}</h2>
      )}
      {intro && (
        <p className="mx-auto mt-4 max-w-[56ch] whitespace-pre-line text-[16.5px] text-[var(--wk-ink-soft)]">
          {intro}
        </p>
      )}

      {stats.length > 0 && (
        // gap-px over a --wk-line background reproduces the design's 1px hairline grid.
        <dl className="wk-trio mx-auto mt-12 max-w-[720px] gap-px overflow-hidden rounded-2xl border border-[var(--wk-line)] bg-[var(--wk-line)]">
          {stats.map((stat, i) => (
            <div key={i} className="bg-[var(--wk-surface)] px-5 py-7">
              <dt className="sr-only">{stat.label}</dt>
              <dd className="m-0">
                <span className="wk-display block text-[32px] text-[var(--wk-turquoise)]">
                  {stat.value}
                </span>
                <span className="text-[13.5px] text-[var(--wk-ink-soft)]">{stat.label}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {quote && (
        <figure className="mx-auto mt-11 max-w-[600px] rounded-[18px] border border-[var(--wk-line)] bg-[var(--wk-surface)] px-[34px] py-8 text-left">
          <blockquote className="wk-display wk-italic m-0 whitespace-pre-line text-[18px] leading-[1.5]">
            {quote}
          </blockquote>
          {authorName && (
            <figcaption className="mt-[18px] flex items-center gap-3 text-[14px] font-semibold text-[var(--wk-ink-soft)]">
              <span
                aria-hidden="true"
                className="wk-display flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[var(--wk-yellow-soft)] text-[13px] text-[var(--wk-ink)]"
              >
                {text(t?.authorInitials) ?? initialsOf(authorName)}
              </span>
              {authorName}
            </figcaption>
          )}
          {text(t?.note) && (
            <p className="mt-3.5 text-[12px] text-[var(--wk-ink-soft)] opacity-65">{t?.note}</p>
          )}
        </figure>
      )}
    </div>
  );
}
