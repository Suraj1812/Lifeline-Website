import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Calendar, Loader2, MapPin, Phone, Shield } from 'lucide-react';
import type { Program, StayPricing } from '@/types/program';
import type { ProgramSchedule } from '@/types/programSchedule';
import type { StayOccupancy, StayPaymentPlan } from '@/types/programEnrollment';
import PhoneInput from '@/components/ui/PhoneInput';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { useAutoSale, saleTag } from '@/hooks/useAutoSale';
import { enrollmentApi } from '@/services/api';
import { firestoreLeadsApi } from '@/services/firestoreLeads';
import { loadStayBatch } from '@/services/stayBatch';
import { trackEnrollmentPaymentInfoAdded } from '@/services/analytics';
import { identifyLead } from '@/services/journeyIdentity';
import { bufferEvent } from '@/services/journeyEventBuffer';
import { captureUTMParams, getOrCreateSessionId } from '@/services/journeySession';
import { getAttributionSnapshot, leadAttributionField } from '@/services/attributionSnapshot';
import { getMetaMatchFields } from '@/services/analytics/metaMatch';
import { safeSessionSet, saveCheckoutMark } from '@/services/analytics/metaPurchaseMark';
import { getShopperZone } from '@/utils/localDateWindow';
import { LIFELINE_PHONE, pairSavingCents, priceStay, stayDay, stayDollars } from '@/utils/stayPrice';
import { useHoldPage } from '@/hooks/usePageLoading';

interface Props {
  program: Program;
  stay: StayPricing;
  /** A batch id from the link (?scheduleId=). Used only when it belongs to this program. */
  requestedScheduleId: string | null;
}

/** Show "Only N rooms left" at this many free rooms or fewer. */
const FEW_ROOMS = 5;

const CHOICE_ROW =
  'flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors';
const CHOICE_ON = 'border-brand-primaryDark bg-brand-primaryLight dark:border-brand-accent dark:bg-dark-primaryLight';
const CHOICE_OFF = 'border-gray-200 bg-white hover:border-brand-primary dark:border-gray-700 dark:bg-dark-card';
const INPUT =
  'w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30 dark:border-gray-700 dark:bg-dark-card dark:text-dark-text';

function errorText(err: unknown): string {
  return err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.';
}

/**
 * The enroll form of a residential stay: who is coming, how to pay, then Stripe.
 * The page sends the two choices; the server works out the price (functions/src/utils/stayCheckout.ts).
 * The second guest's details are asked after payment, on the thank-you page.
 */
export default function StayEnroll({ program, stay, requestedScheduleId }: Props) {
  const { user } = useAuth();
  const toast = useToast();
  const { phase, rateFor } = useAutoSale();
  const formId = useId();

  const [batch, setBatch] = useState<ProgramSchedule | null>(null);
  const [isBatchLoading, setIsBatchLoading] = useState(true);
  useHoldPage(isBatchLoading);
  const [occupancy, setOccupancy] = useState<StayOccupancy>('solo');
  const [plan, setPlan] = useState<StayPaymentPlan>('full');
  const [name, setName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The batch: the one named in the link when it is this program's, else the next open one.
  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      try {
        const found = await loadStayBatch(program.slug, requestedScheduleId);
        if (isCurrent) setBatch(found);
      } catch (loadErr) {
        console.error('[StayEnroll] could not load the stay dates:', loadErr);
        if (isCurrent) setBatch(null);
      } finally {
        if (isCurrent) setIsBatchLoading(false);
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [program.slug, requestedScheduleId]);

  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
    if (user?.displayName && !name) setName(user.displayName);
    // Fill once from the signed-in user; never overwrite what the person typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const saleRate = rateFor('residential');
  const price = priceStay(stay, occupancy, plan, saleRate);
  const isOnSale = price.totalCents < price.baseCents;
  const saving = pairSavingCents(stay);
  const roomsLeft = batch?.capacity ? Math.max(0, batch.capacity - (batch.enrolledCount || 0)) : null;
  const closesOn = batch?.lastEnrollmentDate || batch?.startDate;

  const choose = (kind: 'occupancy' | 'plan', value: string) => {
    bufferEvent('cta_clicked', { metadata: { cta: 'stay_choice', kind, value, programSlug: program.slug } });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batch || isSubmitting) return;
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || !cleanEmail || !phone) {
      setError('Please give your name, email and mobile number.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      // The contact, before payment, as the other program checkouts do.
      const [firstName, ...rest] = cleanName.split(' ');
      try {
        await firestoreLeadsApi.createOrUpdate({
          ...leadAttributionField(),
          firstName: firstName || '',
          lastName: rest.join(' '),
          email: cleanEmail,
          phone,
          source: 'program-enrollment',
          sourceDetail: program.name,
          programInterest: program.id,
          pageUrl: window.location.href,
          stage: 'new',
          stageChangedAt: new Date().toISOString(),
          temperature: 'hot',
          score: 85,
          tags: ['source:program-enrollment', `program:${program.id}`, 'payment:pending'],
          followUpCount: 0,
          ...captureUTMParams(),
        });
      } catch (leadErr) {
        console.error('[StayEnroll] contact could not be saved before payment:', leadErr);
      }
      identifyLead(cleanEmail).catch(() => {});

      trackEnrollmentPaymentInfoAdded(program.slug, price.chargeCents, 'stripe_checkout');
      bufferEvent('cta_clicked', {
        metadata: { cta: 'stay_pay', occupancy, plan, amount: price.chargeCents, programSlug: program.slug },
      });

      const response = await enrollmentApi.createCheckoutSession({
        programId: program.id,
        programSlug: program.slug,
        programName: program.name,
        // What the page shows. The server prices the stay itself and refuses a stale amount.
        priceInCents: price.chargeCents,
        stayOccupancy: occupancy,
        stayPlan: plan,
        scheduleId: batch.id,
        userEmail: cleanEmail,
        userName: cleanName,
        userPhone: phone,
        userId: user?.uid,
        successUrl: `${window.location.origin}/programs/${program.slug}/enroll/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${window.location.origin}/programs/${program.slug}/enroll?cancelled=true`,
        sessionId: getOrCreateSessionId(),
        attribution: getAttributionSnapshot(),
        userTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        timeZone: getShopperZone(),
        // Meta Purchase matching and opt-out; the server decides "staff" itself.
        adMatch: getMetaMatchFields(),
      });

      // Storage can throw (blocked cookies): the redirect never depends on it.
      safeSessionSet('enrollment_email', cleanEmail);
      safeSessionSet('enrollment_name', cleanName);
      safeSessionSet('enrollment_program', program.name);
      // "This browser started this checkout": only then does the success page send the Meta Purchase.
      if (response.sessionId) saveCheckoutMark(response.sessionId, Date.now());

      if (response.url) {
        window.location.href = response.url;
        return;
      }
      throw new Error('The payment page could not be opened. Please try again.');
    } catch (submitErr) {
      console.error('[StayEnroll] checkout could not start:', submitErr);
      const message = errorText(submitErr);
      setError(message);
      toast.error('Could not start payment', message);
      setIsSubmitting(false);
    }
  };

  if (isBatchLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-bg dark:bg-dark-bg">
        <Loader2 className="h-8 w-8 animate-spin text-brand-primary" aria-label="Loading" />
      </div>
    );
  }

  const callLine = (
    <a
      href={LIFELINE_PHONE.href}
      onClick={() => bufferEvent('cta_clicked', { metadata: { cta: 'stay_call', placement: 'enroll', programSlug: program.slug } })}
      className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-brand-primaryDark underline dark:text-brand-accent"
    >
      <Phone className="h-4 w-4" aria-hidden="true" />
      <span>
        Questions? Call <span className="notranslate" translate="no">{LIFELINE_PHONE.text}</span>
      </span>
    </a>
  );

  return (
    <div className="min-h-screen bg-brand-bg px-4 pb-16 pt-28 dark:bg-dark-bg">
      <div className="mx-auto max-w-xl">
        <Link
          to={`/programs/${program.slug}`}
          className="mb-6 inline-flex items-center gap-2 text-sm text-brand-textLight hover:text-brand-primary dark:text-dark-textLight"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to the program
        </Link>

        <h1 className="font-serif text-3xl font-bold text-brand-text dark:text-dark-text">Reserve your room</h1>
        <p className="mt-2 text-lg text-brand-text dark:text-dark-text">{program.name}</p>

        {!batch ? (
          <div role="status" className="mt-8 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-dark-card">
            <p className="text-lg font-semibold text-brand-text dark:text-dark-text">Booking is closed.</p>
            <p className="mt-2 text-brand-textLight dark:text-dark-textLight">
              There are no open dates for this stay right now. Call us and we will help you.
            </p>
            <div className="mt-4">{callLine}</div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-8" aria-describedby={error ? `${formId}-error` : undefined}>
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-dark-card">
              <p className="flex items-center gap-2 font-semibold text-brand-text dark:text-dark-text">
                <Calendar className="h-5 w-5 text-brand-primary" aria-hidden="true" />
                <span className="notranslate" translate="no">
                  {stayDay(batch.startDate, true)} to {stayDay(batch.endDate, true)}
                </span>
              </p>
              {batch.location && (
                <p className="mt-2 flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Lifeline Wellness Institute, {batch.location}
                </p>
              )}
              <p className="mt-2 text-sm text-brand-textLight dark:text-dark-textLight">
                {roomsLeft !== null && roomsLeft <= FEW_ROOMS ? (
                  <strong className="text-brand-text dark:text-dark-text">
                    Only {roomsLeft} {roomsLeft === 1 ? 'room' : 'rooms'} left
                  </strong>
                ) : (
                  batch.capacity ? `${batch.capacity} rooms` : null
                )}
                {closesOn && (
                  <>
                    {' · '}Booking closes{' '}
                    <span className="notranslate" translate="no">{stayDay(closesOn, true)}</span>
                  </>
                )}
              </p>
            </div>

            <fieldset>
              <legend className="mb-3 text-lg font-semibold text-brand-text dark:text-dark-text">Who is coming?</legend>
              <div className="space-y-3">
                <label className={`${CHOICE_ROW} ${occupancy === 'solo' ? CHOICE_ON : CHOICE_OFF}`}>
                  <input
                    type="radio"
                    name={`${formId}-occupancy`}
                    className="mt-1 h-5 w-5 accent-[#1F6B55]"
                    checked={occupancy === 'solo'}
                    onChange={() => { setOccupancy('solo'); choose('occupancy', 'solo'); }}
                  />
                  <span className="flex-1 font-medium text-brand-text dark:text-dark-text">Just me</span>
                  <span className="notranslate font-semibold text-brand-text dark:text-dark-text" translate="no">
                    {stayDollars(priceStay(stay, 'solo', 'full', saleRate).totalCents)}
                  </span>
                </label>
                <label className={`${CHOICE_ROW} ${occupancy === 'pair' ? CHOICE_ON : CHOICE_OFF}`}>
                  <input
                    type="radio"
                    name={`${formId}-occupancy`}
                    className="mt-1 h-5 w-5 accent-[#1F6B55]"
                    checked={occupancy === 'pair'}
                    onChange={() => { setOccupancy('pair'); choose('occupancy', 'pair'); }}
                  />
                  <span className="flex-1">
                    <span className="block font-medium text-brand-text dark:text-dark-text">Two sharing a room</span>
                    {saving > 0 && (
                      <span className="mt-1 block text-sm text-brand-primaryDark dark:text-brand-accent">
                        Second guest saves <span className="notranslate" translate="no">{stayDollars(saving)}</span> ({Math.round((saving / stay.soloCents) * 100)}%)
                      </span>
                    )}
                    {occupancy === 'pair' && (
                      <span className="mt-1 block text-sm text-brand-textLight dark:text-dark-textLight">
                        You add your guest's name and mobile right after payment.
                      </span>
                    )}
                  </span>
                  <span className="notranslate font-semibold text-brand-text dark:text-dark-text" translate="no">
                    {stayDollars(priceStay(stay, 'pair', 'full', saleRate).totalCents)}
                  </span>
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-3 text-lg font-semibold text-brand-text dark:text-dark-text">How do you want to pay?</legend>
              <div className="space-y-3">
                <label className={`${CHOICE_ROW} ${plan === 'full' ? CHOICE_ON : CHOICE_OFF}`}>
                  <input
                    type="radio"
                    name={`${formId}-plan`}
                    className="mt-1 h-5 w-5 accent-[#1F6B55]"
                    checked={plan === 'full'}
                    onChange={() => { setPlan('full'); choose('plan', 'full'); }}
                  />
                  <span className="flex-1 font-medium text-brand-text dark:text-dark-text">Pay in full today</span>
                  <span className="notranslate font-semibold text-brand-text dark:text-dark-text" translate="no">
                    {stayDollars(price.totalCents)}
                  </span>
                </label>
                <label className={`${CHOICE_ROW} ${plan === 'deposit' ? CHOICE_ON : CHOICE_OFF}`}>
                  <input
                    type="radio"
                    name={`${formId}-plan`}
                    className="mt-1 h-5 w-5 accent-[#1F6B55]"
                    checked={plan === 'deposit'}
                    onChange={() => { setPlan('deposit'); choose('plan', 'deposit'); }}
                  />
                  <span className="flex-1">
                    <span className="block font-medium text-brand-text dark:text-dark-text">
                      Reserve with <span className="notranslate" translate="no">{stayDollars(Math.min(stay.depositCents, price.totalCents))}</span> today
                    </span>
                    <span className="mt-1 block text-sm text-brand-textLight dark:text-dark-textLight">
                      Balance{' '}
                      <span className="notranslate" translate="no">
                        {stayDollars(priceStay(stay, occupancy, 'deposit', saleRate).balanceDueCents)}
                      </span>{' '}
                      at the institute
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>

            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-dark-card" aria-live="polite">
              {isOnSale && phase && (
                <p className="mb-3 inline-block rounded-full bg-brand-primaryDark px-3 py-1 text-xs font-semibold text-white">
                  {saleTag(phase, saleRate)}
                </p>
              )}
              <dl className="space-y-2 text-brand-text dark:text-dark-text">
                <div className="flex justify-between">
                  <dt>Total stay</dt>
                  <dd className="notranslate font-semibold" translate="no">
                    {isOnSale && <s className="mr-2 font-normal text-brand-textLight dark:text-dark-textLight">{stayDollars(price.baseCents)}</s>}
                    {stayDollars(price.totalCents)}
                  </dd>
                </div>
                <div className="flex justify-between text-lg">
                  <dt className="font-semibold">Pay today</dt>
                  <dd className="notranslate font-bold" translate="no">{stayDollars(price.chargeCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Due at the institute</dt>
                  <dd className="notranslate font-semibold" translate="no">{stayDollars(price.balanceDueCents)}</dd>
                </div>
              </dl>
            </div>

            <fieldset className="space-y-4">
              <legend className="mb-3 text-lg font-semibold text-brand-text dark:text-dark-text">Your details</legend>
              <div>
                <label htmlFor={`${formId}-name`} className="mb-1 block text-sm font-medium text-brand-text dark:text-dark-text">
                  Full name
                </label>
                <input
                  id={`${formId}-name`}
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={INPUT}
                />
              </div>
              <div>
                <label htmlFor={`${formId}-email`} className="mb-1 block text-sm font-medium text-brand-text dark:text-dark-text">
                  Email
                </label>
                <input
                  id={`${formId}-email`}
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={INPUT}
                />
              </div>
              <PhoneInput value={phone} onChange={setPhone} required label="Mobile number" autoComplete="tel-national" />
            </fieldset>

            {error && (
              <p id={`${formId}-error`} role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}

            <div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-brand-primaryDark px-6 py-4 text-lg font-semibold text-white transition-colors hover:bg-[#185544] focus:outline-none focus:ring-2 focus:ring-brand-primaryDark focus:ring-offset-2 disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
                <span>
                  Reserve my room · Pay <span className="notranslate" translate="no">{stayDollars(price.chargeCents)}</span>
                </span>
              </button>
              <p className="mt-3 flex items-center justify-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
                <Shield className="h-4 w-4" aria-hidden="true" />
                Secure payment by Stripe
              </p>
              <div className="mt-2 flex justify-center">{callLine}</div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
