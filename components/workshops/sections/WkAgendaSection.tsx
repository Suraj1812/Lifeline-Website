import type { WorkshopAgendaItem, WorkshopAgendaSection } from '@/types/workshopSection';
import { accentVar, safeArray, text } from './accents';

/** Design `.timeline-section`: "What happens in the 60 minutes". An <ol> — it is an ordered agenda. */
export default function WkAgendaSection({ section }: { section: WorkshopAgendaSection }) {
  const heading = text(section.heading);
  const intro = text(section.intro);
  const items = safeArray<WorkshopAgendaItem>(section.items).filter(
    (i) => text(i?.title) || text(i?.timeLabel)
  );

  if (!heading && items.length === 0) return null;

  return (
    <>
      <div className="max-w-[56ch]">
        {heading && <h2 className="text-[clamp(26px,3.2vw,36px)]">{heading}</h2>}
        {intro && (
          <p className="mt-3.5 whitespace-pre-line text-[16.5px] text-[var(--wk-ink-soft)]">{intro}</p>
        )}
      </div>

      {items.length > 0 && (
        <ol className="mt-[52px] flex list-none flex-col gap-3.5 p-0">
          {items.map((item, i) => (
            <li
              key={i}
              className="wk-agenda-item rounded-2xl bg-[var(--wk-surface)] px-6 py-[22px]"
              style={{ borderLeft: `4px solid ${accentVar(item.accent, i)}` }}
            >
              {text(item.timeLabel) && (
                <div className="wk-display wk-italic pt-0.5 text-[14.5px]">{item.timeLabel}</div>
              )}
              <div>
                {text(item.title) && (
                  <h3 className="wk-display mb-1.5 text-[18.5px]">{item.title}</h3>
                )}
                {text(item.description) && (
                  <p className="m-0 max-w-[52ch] whitespace-pre-line text-[15px] text-[var(--wk-ink-soft)]">
                    {item.description}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
