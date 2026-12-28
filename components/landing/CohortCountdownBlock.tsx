/**
 * CohortCountdownBlock — scarcity + urgency without price/payment pressure.
 *
 * Rev 2 per Shivani: kept the countdown (trust-building urgency) but stripped
 * all price figures, the "1+1 partner" chip, and the "Claim Offer Now" CTA.
 *
 * Pulls next cohort from /api/landing/next-cohort (America/New_York TZ).
 * aria-live="off" + aria-label updated only on minute boundaries to prevent
 * VoiceOver re-announcement loops.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { LandingPageConfig } from '../../config/landingPages/types';
import { fetchNextCohort } from '../../services/landing/cohortSync';
import { usePayNow } from '../../hooks/usePayNow';

interface CohortCountdownBlockProps {
  config: LandingPageConfig;
  onGetInfo: () => void;
}

interface Timeleft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function computeTimeLeft(targetIso: string | undefined): Timeleft {
  if (!targetIso) return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    expired: false,
  };
}

export const CohortCountdownBlock: React.FC<CohortCountdownBlockProps> = ({ config, onGetInfo }) => {
  const [cohortStart, setCohortStart] = useState<string | undefined>();
  const [offerEndsAt, setOfferEndsAt] = useState<string | undefined>();
  const [spotsLeft, setSpotsLeft] = useState<number | undefined>();
  const [time, setTime] = useState<Timeleft>({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: true });
  const lastMinuteRef = useRef<number>(-1);
  const [ariaLabel, setAriaLabel] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    fetchNextCohort(config.programSlug)
      .then(res => {
        if (cancelled) return;
        if (res.next?.startDate) setCohortStart(res.next.startDate);
        else if (res.fallbackSunday) setCohortStart(res.fallbackSunday);

        // "Registration closes in" should target the real enrollment cutoff
        // (lastEnrollmentDate, e.g. 4 days before start), falling back to an
        // explicit offerEndsAt, then the start date, then the fallback Sunday.
        if (res.next?.offerEndsAt) {
          setOfferEndsAt(res.next.offerEndsAt);
        } else if (res.next?.lastEnrollmentDate) {
          setOfferEndsAt(new Date(`${res.next.lastEnrollmentDate}T23:59:59-04:00`).toISOString());
        } else if (res.next?.startDate) {
          setOfferEndsAt(new Date(`${res.next.startDate}T00:00:00-04:00`).toISOString());
        } else if (res.fallbackSunday) {
          setOfferEndsAt(new Date(`${res.fallbackSunday}T00:00:00-04:00`).toISOString());
        }

        if (res.next?.spotsTotal !== undefined && res.next?.spotsTaken !== undefined) {
          setSpotsLeft(Math.max(0, res.next.spotsTotal - res.next.spotsTaken));
        }
      })
      .catch(() => {
        // Silent fail — static fallback copy covers it.
      });
    return () => {
      cancelled = true;
    };
  }, [config.programSlug]);

  useEffect(() => {
    if (!offerEndsAt) return;
    const update = () => {
      const t = computeTimeLeft(offerEndsAt);
      setTime(t);
      if (t.minutes !== lastMinuteRef.current) {
        lastMinuteRef.current = t.minutes;
        setAriaLabel(
          t.expired
            ? 'Registration window closed'
            : `Registration closes in ${t.days} days, ${t.hours} hours, ${t.minutes} minutes`
        );
      }
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [offerEndsAt]);

  const showOffer = config.cohort?.showOffer === true;
  const fmtUsd = (cents: number) => `$${Math.round(cents / 100).toLocaleString('en-US')}`;
  const payNow = usePayNow(config.programSlug, 'cohort_pay_now');

  const cohortCopy = cohortStart
    ? `Next cohort starts ${new Date(`${cohortStart}T12:00:00-04:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`
    : 'Next cohort starts soon';

  return (
    <section className="bg-gradient-to-br from-brand-primary to-brand-primaryDark px-4 py-16 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl rounded-3xl bg-white/10 p-6 text-center shadow-2xl backdrop-blur-sm sm:p-10">
        <p className="text-sm font-medium uppercase tracking-widest text-brand-secondary">Limited Cohort</p>
        <h2 className="mt-3 font-serif text-3xl font-semibold sm:text-4xl">Your 7-Day Reset Starts Soon</h2>
        <p className="mt-3 text-lg text-white/85">{cohortCopy}</p>

        {showOffer && (
          <div className="mt-5 flex flex-col items-center gap-1">
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-medium text-white/50 line-through">{fmtUsd(config.offer.originalPriceCents)}</span>
              <span className="font-serif text-5xl font-bold">{fmtUsd(config.offer.offerPriceCents)}</span>
            </div>
            {config.offer.promoLine && (
              <span className="text-sm font-semibold text-brand-secondary">{config.offer.promoLine}</span>
            )}
          </div>
        )}

        {offerEndsAt && !time.expired && (
          <div
            className="mt-6 inline-flex items-center gap-3 rounded-full bg-black/30 px-5 py-2 text-sm font-semibold"
            role="timer"
            aria-live="off"
            aria-label={ariaLabel}
          >
            <span className="text-xs uppercase tracking-wider text-white/70">Registration closes in</span>
            <span aria-hidden="true">
              {String(time.days).padStart(2, '0')}d : {String(time.hours).padStart(2, '0')}h : {String(time.minutes).padStart(2, '0')}m : {String(time.seconds).padStart(2, '0')}s
            </span>
          </div>
        )}

        {spotsLeft !== undefined && spotsLeft > 0 && spotsLeft <= 15 && (
          <p className="mt-4 text-sm text-white/85">
            Only {spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} remaining in this cohort
          </p>
        )}

        {payNow.available ? (
          <>
            {/* PRIMARY for ready buyers: enroll + pay directly for the next batch. */}
            <a
              href={payNow.url}
              className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-brand-secondary px-8 py-4 text-lg font-bold text-brand-text shadow-lg transition hover:bg-brand-secondary/90"
            >
              {payNow.batchLabel ? `Enroll & Pay Now — ${payNow.batchLabel} cohort` : 'Enroll & Pay Now'}
              <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10.293 4.293a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L13.586 11H3a1 1 0 110-2h10.586l-3.293-3.293a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </a>
            {/* SECONDARY: not ready to pay? get a free call instead. */}
            <button
              type="button"
              onClick={onGetInfo}
              className="mt-3 block w-full text-sm font-semibold text-white/90 underline-offset-2 transition hover:underline"
            >
              Not ready? Get a free call instead →
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onGetInfo}
              className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-brand-secondary px-8 py-4 text-lg font-bold text-brand-text shadow-lg transition hover:bg-brand-secondary/90"
            >
              {config.cohort?.ctaLabel || 'Get Started'}
              <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10.293 4.293a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L13.586 11H3a1 1 0 110-2h10.586l-3.293-3.293a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
            <p className="mt-3 text-xs uppercase tracking-wider text-white/70">Free to request · No commitment</p>
          </>
        )}
      </div>
    </section>
  );
};

export default CohortCountdownBlock;
