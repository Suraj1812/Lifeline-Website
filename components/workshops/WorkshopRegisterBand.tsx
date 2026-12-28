import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import WorkshopRegistrationForm from './WorkshopRegistrationForm';
import type { Workshop, WorkshopStatus } from '@/types/workshop';
import { formatWorkshopDateTime, getTimezoneLabel } from '@/utils/workshopStatus';
import { WK_REGISTER_ID, type WorkshopCta } from './workshopCta';
import { spanishWhenText, useWorkshopText } from './WorkshopTextContext';

interface Props {
  workshop: Workshop;
  /** Decides the heading; the CTA alone cannot (live with no meeting link has no CTA, but has not ended). */
  status: WorkshopStatus | null;
  cta: WorkshopCta;
  displayRegCount: number;
  onRegistered: () => void;
  onCtaClick: () => void;
}

/**
 * Design `.register`, plus the live/past variants.
 *
 * The heading carries tabIndex={-1} and is the focus target for every "Register"
 * control on the page. Focusing the heading rather than the first input is
 * deliberate: focusing an input opens the mobile keyboard mid-scroll, collapsing the
 * viewport and dumping the user somewhere unpredictable — worst on iOS Safari.
 */
const WorkshopRegisterBand = forwardRef<HTMLHeadingElement, Props>(function WorkshopRegisterBand(
  { workshop, status, cta, displayRegCount, onRegistered, onCtaClick },
  headingRef
) {
  const { lang, t } = useWorkshopText();
  const tz = getTimezoneLabel();
  const isRegister = cta?.kind === 'register';

  return (
    <section
      id={WK_REGISTER_ID}
      className="wk-section scroll-mt-28"
      style={{
        background:
          'linear-gradient(135deg, var(--wk-yellow-soft) 0%, var(--wk-turquoise-soft) 100%)',
      }}
    >
      <div className="wk-wrap text-center">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mx-auto max-w-[24ch] text-[clamp(28px,3.6vw,42px)] outline-none"
        >
          {isRegister
            ? t.bandRegister
            : status === 'live' || cta?.tone === 'live'
              ? t.bandLive
              : t.bandEnded}
        </h2>

        <p className="mx-auto mt-4 max-w-[48ch] text-[16.5px] text-[var(--wk-ink-soft)]">
          {lang === 'es' ? (
            <>{spanishWhenText(workshop.scheduledDate)} · {t.minutes(workshop.durationMinutes)}</>
          ) : (
            <>
              {formatWorkshopDateTime(workshop.scheduledDate)}
              {tz ? ` ${tz}` : ''} · {workshop.durationMinutes} minutes
            </>
          )}
        </p>

        {isRegister && (
          <div className="wk-register-card mx-auto mt-8 max-w-[520px] rounded-3xl border border-[var(--wk-line)] bg-[var(--wk-surface)] p-6 text-left sm:p-8">
            <WorkshopRegistrationForm
              workshop={{ ...workshop, registeredCount: displayRegCount }}
              onRegistered={onRegistered}
            />
          </div>
        )}

        {cta?.kind === 'link' && (
          <a
            href={cta.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onCtaClick}
            className={`mt-8 inline-flex items-center justify-center gap-2 rounded-[26px] px-[30px] py-[15px] text-[15px] font-bold transition-colors ${
              cta.tone === 'live'
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-[var(--wk-cta)] text-[var(--wk-cta-ink)] hover:bg-[var(--wk-cta-hover)]'
            }`}
          >
            {cta.label}
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </a>
        )}

        {!cta && status !== 'live' && (
          <Link
            to="/workshops"
            className="mt-8 inline-block rounded-[26px] border-[1.5px] border-[var(--wk-ink)]/25 px-[26px] py-[13.5px] text-[15px] font-semibold text-[var(--wk-ink)] transition-colors hover:bg-[var(--wk-ink)]/5"
          >
            {t.seeUpcoming}
          </Link>
        )}
      </div>
    </section>
  );
});

export default WorkshopRegisterBand;
