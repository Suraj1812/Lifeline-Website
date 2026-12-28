import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Phone } from 'lucide-react';
import type { Program, StayPricing } from '@/types/program';
import type { ProgramSchedule } from '@/types/programSchedule';
import ProgramCrossLinkLine from '@/components/programs/ProgramCrossLinkLine';
import { useAutoSale, saleTag } from '@/hooks/useAutoSale';
import { loadStayBatch } from '@/services/stayBatch';
import { trackProgramEnrollCtaClicked } from '@/services/analytics';
import { bufferEvent } from '@/services/journeyEventBuffer';
import { LIFELINE_PHONE, pairSavingCents, priceStay, stayDay, stayDollars } from '@/utils/stayPrice';
import { useHoldPage } from '@/hooks/usePageLoading';

/** The colour classes of the section this box sits in (a subset of DynamicCTASection's themes). */
interface StayCtaTheme {
  text: string;
  subtext: string;
  primaryBtn: string;
}

interface Props {
  program: Program;
  stay: StayPricing;
  theme: StayCtaTheme;
}

/** Show "Only N rooms left" at this many free rooms or fewer. */
const FEW_ROOMS = 5;

/**
 * The price box of a residential stay sold online: dates, the solo and pair prices, the deposit,
 * one button to the enroll form and a phone number. With no open dates it says booking is closed.
 */
export default function StayCTA({ program, stay, theme }: Props) {
  const navigate = useNavigate();
  const { phase, rateFor } = useAutoSale();
  const [batch, setBatch] = useState<ProgramSchedule | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  useHoldPage(isLoading);

  useEffect(() => {
    let isCurrent = true;
    loadStayBatch(program.slug)
      .then((found) => {
        if (isCurrent) setBatch(found);
      })
      .catch((err) => {
        console.error('[StayCTA] could not load the stay dates:', err);
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [program.slug]);

  const saleRate = rateFor('residential');
  const solo = priceStay(stay, 'solo', 'full', saleRate);
  const pair = priceStay(stay, 'pair', 'full', saleRate);
  const isOnSale = solo.totalCents < solo.baseCents;
  const saving = pairSavingCents(stay);
  const roomsLeft = batch?.capacity ? Math.max(0, batch.capacity - (batch.enrolledCount || 0)) : null;
  const closesOn = batch?.lastEnrollmentDate || batch?.startDate;

  const handleReserve = () => {
    bufferEvent('cta_clicked', {
      metadata: { programSlug: program.slug, ctaType: 'enroll_now', pageUrl: window.location.href },
    });
    trackProgramEnrollCtaClicked(program.slug, program.name, 'pricing');
    navigate(`/programs/${program.slug}/enroll`);
  };

  const callLink = (
    <a
      href={LIFELINE_PHONE.href}
      onClick={() => bufferEvent('cta_clicked', { metadata: { cta: 'stay_call', placement: 'program_page', programSlug: program.slug } })}
      className={`inline-flex min-h-[44px] items-center gap-2 font-semibold underline ${theme.text}`}
    >
      <Phone className="h-4 w-4" aria-hidden="true" />
      <span>
        Questions? Call <span className="notranslate" translate="no">{LIFELINE_PHONE.text}</span>
      </span>
    </a>
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className={`h-6 w-6 animate-spin ${theme.text}`} aria-label="Loading" />
      </div>
    );
  }

  if (!batch) {
    return (
      <div id="enroll-action" tabIndex={-1} className="text-center outline-none">
        <h2 className={`mb-3 font-serif text-2xl font-bold md:text-3xl ${theme.text}`}>Booking is closed</h2>
        <p className={`mx-auto mb-4 max-w-2xl ${theme.subtext}`}>
          There are no open dates for {program.name} right now. Call us and we will help you.
        </p>
        {callLink}
        <div className="mt-2">
          <ProgramCrossLinkLine program={program} className={theme.text} />
        </div>
      </div>
    );
  }

  // The page's top button scrolls here and moves focus here (DynamicProgramPage showEnrollmentBox).
  return (
    <div id="enroll-action" tabIndex={-1} className="text-center outline-none">
      <h2 className={`mb-3 font-serif text-2xl font-bold md:text-3xl ${theme.text}`}>Reserve your room</h2>
      <p className={`mx-auto mb-4 max-w-2xl ${theme.subtext}`}>
        <span className="notranslate" translate="no">
          {stayDay(batch.startDate, true)} to {stayDay(batch.endDate, true)}
        </span>
        {batch.location ? ` · Lifeline Wellness Institute, ${batch.location}` : ''}
      </p>

      <div className={`mb-2 ${theme.text}`}>
        <span className="notranslate text-3xl font-bold" translate="no">{stayDollars(solo.totalCents)}</span>
        {isOnSale && phase && (
          <>
            <span className={`notranslate ml-2 text-lg line-through ${theme.subtext}`} translate="no">
              {stayDollars(solo.baseCents)}
            </span>
            <span className="ml-2 inline-block rounded-full bg-red-600 px-2 py-0.5 align-middle text-sm font-semibold text-white">
              {saleTag(phase, saleRate)}
            </span>
          </>
        )}
        <span className={`ml-2 text-base ${theme.subtext}`}>
          or <span className="notranslate" translate="no">{stayDollars(Math.min(stay.depositCents, solo.totalCents))}</span> today to reserve
        </span>
      </div>
      <p className={`mb-6 text-sm ${theme.subtext}`}>
        Two sharing a room: <span className="notranslate" translate="no">{stayDollars(pair.totalCents)}</span> total
        {saving > 0 && (
          <>
            {' '}(second guest saves <span className="notranslate" translate="no">{stayDollars(saving)}</span>)
          </>
        )}
      </p>

      <div className="flex flex-col items-center gap-2">
        <motion.button
          onClick={handleReserve}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.98 }}
          className={`inline-flex min-h-[48px] items-center gap-2 rounded-full px-8 py-3 font-semibold shadow-lg transition-all ${theme.primaryBtn}`}
        >
          Reserve my room
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </motion.button>
        {callLink}
        <ProgramCrossLinkLine program={program} className={theme.text} />
      </div>

      <p className={`mt-4 text-sm ${theme.subtext}`}>
        {roomsLeft !== null && roomsLeft <= FEW_ROOMS ? (
          <strong>
            Only {roomsLeft} {roomsLeft === 1 ? 'room' : 'rooms'} left
          </strong>
        ) : (
          batch.capacity ? `${batch.capacity} rooms` : null
        )}
        {closesOn && (
          <>
            {' · '}Booking closes <span className="notranslate" translate="no">{stayDay(closesOn, true)}</span>
          </>
        )}
        {' · '}Secure payment by Stripe
      </p>
    </div>
  );
}
