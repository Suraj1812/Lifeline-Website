import React, { useId, useState } from 'react';
import { AlertCircle, CheckCircle, Loader2, Phone, Smartphone } from 'lucide-react';
import type { Program } from '@/types/program';
import type { PartnerEnrolleeData, ProgramEnrollment } from '@/types/programEnrollment';
import PhoneInput from '@/components/ui/PhoneInput';
import { enrollmentApi } from '@/services/api';
import { bufferEvent } from '@/services/journeyEventBuffer';
import { LIFELINE_PHONE, stayDay, stayDollars } from '@/utils/stayPrice';

interface Props {
  program: Program | null;
  /** Null while the payment is still being confirmed (the page keeps checking). */
  enrollment: ProgramEnrollment | null;
  sessionId: string | null;
  onGuestSaved: (guest: PartnerEnrolleeData) => void;
}

const APP_LINK = 'https://onelink.to/9nwhss';
const INPUT =
  'w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-brand-text focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30 dark:border-gray-700 dark:bg-dark-card dark:text-dark-text';

function Row({ label, value, strong = false }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-brand-textLight dark:text-dark-textLight">{label}</dt>
      <dd className={`text-right text-brand-text dark:text-dark-text ${strong ? 'font-bold' : 'font-medium'}`}>{value}</dd>
    </div>
  );
}

/**
 * The thank-you page of a residential stay: the room is reserved, what was paid, what is still
 * owed at the institute and, for two guests, the required form for the second guest.
 */
export default function StaySuccess({ program, enrollment, sessionId, onGuestSaved }: Props) {
  const formId = useId();
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const stay = enrollment?.stay;
  const isConfirmed = !!enrollment && enrollment.status === 'active' && !!stay;
  const isPair = stay?.occupancy === 'pair';
  const guest = enrollment?.partnerEnrollee;
  const needsGuest = isConfirmed && isPair && !enrollment?.detailsCompleted && !guest;

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment || isSaving) return;
    const name = guestName.trim();
    if (!name || !guestPhone) {
      setFormError("Please give your guest's full name and mobile number.");
      return;
    }
    setIsSaving(true);
    setFormError(null);
    try {
      const saved: PartnerEnrolleeData = {
        name,
        email: guestEmail.trim().toLowerCase(),
        phone: guestPhone,
        usePrimaryAddress: false,
      };
      await enrollmentApi.completeDetails(enrollment.id, { sessionId: sessionId || undefined, partnerEnrollee: saved });
      bufferEvent('cta_clicked', { metadata: { cta: 'stay_guest_saved', programSlug: enrollment.programSlug } });
      onGuestSaved(saved);
    } catch (saveErr) {
      console.error('[StaySuccess] the second guest could not be saved:', saveErr instanceof Error ? saveErr.message : saveErr);
      setFormError(saveErr instanceof Error && saveErr.message ? saveErr.message : 'We could not save your guest. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-brand-bg px-4 pb-12 pt-24 dark:bg-dark-bg">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-2xl bg-white p-6 text-center shadow-lg dark:bg-dark-bgSecondary md:p-8">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
            <CheckCircle className="h-10 w-10 text-green-600" aria-hidden="true" />
          </div>
          <h1 className="mb-2 font-serif text-3xl font-bold text-brand-text dark:text-dark-text">Your room is reserved</h1>
          <p className="text-brand-textLight dark:text-dark-textLight">
            Thank you{enrollment?.userName ? `, ${enrollment.userName.split(' ')[0]}` : ''}. We look forward to having you at the
            Lifeline Wellness Institute.
          </p>

          {!isConfirmed ? (
            <p role="status" className="mt-6 flex items-center justify-center gap-2 text-brand-textLight dark:text-dark-textLight">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              We are confirming your payment. This page updates by itself.
            </p>
          ) : (
            <dl className="mt-6 divide-y divide-gray-100 text-left dark:divide-gray-700">
              <Row label="Program" value={program?.name || 'Residential stay'} />
              {enrollment.scheduleStartDate && enrollment.scheduleEndDate && (
                <Row
                  label="Dates"
                  value={
                    <span className="notranslate" translate="no">
                      {stayDay(enrollment.scheduleStartDate, true)} to {stayDay(enrollment.scheduleEndDate, true)}
                    </span>
                  }
                />
              )}
              <Row label="Guests" value={isPair ? '2 guests, 1 room' : '1 guest, 1 room'} />
              {guest?.name && <Row label="Second guest" value={guest.name} />}
              <Row label="Total stay" value={<span className="notranslate" translate="no">{stayDollars(stay.totalCents)}</span>} />
              <Row label="Paid today" value={<span className="notranslate" translate="no">{stayDollars(stay.paidCents)}</span>} strong />
              <Row
                label="Due at the institute"
                value={<span className="notranslate" translate="no">{stayDollars(stay.balanceDueCents)}</span>}
                strong
              />
            </dl>
          )}
        </div>

        {needsGuest && (
          <form onSubmit={handleGuestSubmit} className="rounded-2xl bg-white p-6 shadow-lg dark:bg-dark-bgSecondary md:p-8">
            <h2 className="mb-1 text-xl font-semibold text-brand-text dark:text-dark-text">Who is coming with you?</h2>
            <p className="mb-5 text-sm text-brand-textLight dark:text-dark-textLight">
              We need your guest's name for the room and their mobile number for the Lifeline app.
            </p>
            <div className="space-y-4">
              <div>
                <label htmlFor={`${formId}-guest-name`} className="mb-1 block text-sm font-medium text-brand-text dark:text-dark-text">
                  Guest's full name
                </label>
                <input
                  id={`${formId}-guest-name`}
                  type="text"
                  required
                  autoComplete="off"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className={INPUT}
                />
              </div>
              <PhoneInput value={guestPhone} onChange={setGuestPhone} required label="Guest's mobile number" />
              <div>
                <label htmlFor={`${formId}-guest-email`} className="mb-1 block text-sm font-medium text-brand-text dark:text-dark-text">
                  Guest's email (optional)
                </label>
                <input
                  id={`${formId}-guest-email`}
                  type="email"
                  autoComplete="off"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className={INPUT}
                />
              </div>
            </div>
            {formError && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </p>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-primaryDark px-6 py-3 font-semibold text-white transition-colors hover:bg-[#185544] focus:outline-none focus:ring-2 focus:ring-brand-primaryDark focus:ring-offset-2 disabled:opacity-60"
            >
              {isSaving && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
              Save my guest
            </button>
          </form>
        )}

        <div className="rounded-2xl bg-white p-6 shadow-lg dark:bg-dark-bgSecondary md:p-8">
          <h2 className="mb-4 text-xl font-semibold text-brand-text dark:text-dark-text">What happens next</h2>
          <ul className="space-y-4 text-brand-text dark:text-dark-text">
            <li className="flex items-start gap-3">
              <Smartphone className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-primary" aria-hidden="true" />
              <span>
                <a href={APP_LINK} className="font-semibold text-brand-primaryDark underline dark:text-brand-accent">
                  Download the Lifeline app
                </a>
                . You use it during your stay. Sign in with the mobile number you booked with.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Phone className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-primary" aria-hidden="true" />
              <span>
                For arrival times and travel help, call{' '}
                <a
                  href={LIFELINE_PHONE.href}
                  onClick={() => bufferEvent('cta_clicked', { metadata: { cta: 'stay_call', placement: 'thank_you' } })}
                  className="notranslate font-semibold text-brand-primaryDark underline dark:text-brand-accent"
                  translate="no"
                >
                  {LIFELINE_PHONE.text}
                </a>
                .
              </span>
            </li>
            <li className="text-sm text-brand-textLight dark:text-dark-textLight">
              We sent a confirmation to {enrollment?.userEmail || 'your email'}.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
