import type { WorkshopStatementCard, WorkshopStatementSection } from '@/types/workshopSection';
import { accentVar, safeArray, text } from './accents';

/** Design `.question` + `.same-food-row`: a centred claim, optionally reinforced by two cards. */
export default function WkStatementSection({ section }: { section: WorkshopStatementSection }) {
  const heading = text(section.heading);
  const body = text(section.body);
  const cards = safeArray<WorkshopStatementCard>(section.cards).filter((c) => text(c?.heading) || text(c?.body));

  if (!heading && !body && cards.length === 0) return null;

  return (
    <>
      <div className="text-center">
        {heading && (
          <h2 className="mx-auto max-w-[19ch] text-[clamp(27px,3.2vw,38px)] leading-[1.2]">{heading}</h2>
        )}
        {body && (
          <p className="mx-auto mt-5 max-w-[58ch] whitespace-pre-line text-[16.5px] text-[var(--wk-ink-soft)]">
            {body}
          </p>
        )}
      </div>

      {cards.length > 0 && (
        <ul className="wk-duo mx-auto mt-[52px] max-w-[700px] list-none gap-5 p-0">
          {cards.map((card, i) => (
            <li
              key={i}
              className="rounded-[18px] border border-[var(--wk-line)] bg-[var(--wk-surface)] p-[26px] text-left"
              style={{ borderTop: `3px solid ${accentVar(card.accent, i)}` }}
            >
              {text(card.heading) && (
                <h3 className="wk-display mb-2 text-[17px]">{card.heading}</h3>
              )}
              {text(card.body) && (
                <p className="m-0 whitespace-pre-line text-[14.5px] text-[var(--wk-ink-soft)]">{card.body}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
