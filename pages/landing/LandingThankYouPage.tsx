/**
 * LandingThankYouPage — post-conversion celebration page.
 *
 * Two paths hit this page:
 *   1. Lead form submit   → /thank-you?leadId=…     → fires Lead conversions
 *   2. Stripe payment     → /thank-you?paid=true&session_id=cs_...
 *       → MUST verify session server-side BEFORE firing Purchase
 *       → Never trust client-supplied `paid=true` flag alone
 *
 * Rev 2.1 — redesigned to reinforce the program excitement, give the user
 * a clear "what happens next" timeline, preview outcomes, and celebrate the
 * commitment. WhatsApp redirect removed (no CRM WhatsApp setup yet).
 *
 * De-dupes conversion pixel fires by sessionStorage key per leadId/session_id.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Clock, Package, Sparkles, Leaf, Zap, Brain, Moon, Wind, Flame, CheckCircle2, Phone } from 'lucide-react';
import { getLandingPageEntry } from '../../config/landingPages/registry';
import { verifyLandingSession } from '../../services/landing/verifySession';
import { fireLeadConversion, firePurchaseConversion } from '../../services/analytics/adPixels';
import { LP_STORAGE_KEYS } from '../../constants/landingPages';
import DetoxRunnerCard from '../../components/landing/DetoxRunnerCard';

function alreadyFired(key: string): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  try {
    const raw = sessionStorage.getItem(LP_STORAGE_KEYS.conversionFired);
    const set: string[] = raw ? JSON.parse(raw) : [];
    return Array.isArray(set) && set.includes(key);
  } catch {
    return false;
  }
}

function markFired(key: string): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(LP_STORAGE_KEYS.conversionFired);
    const set: string[] = raw ? JSON.parse(raw) : [];
    if (!set.includes(key)) set.push(key);
    sessionStorage.setItem(LP_STORAGE_KEYS.conversionFired, JSON.stringify(set));
  } catch {
    // ignore
  }
}

/**
 * Fire server-side Meta CAPI + TikTok Events API. Fire-and-forget.
 */
function fireServerSideCapi(payload: {
  eventType: 'Lead' | 'Purchase';
  eventId: string;
  landingPageSlug: string;
  kwVariant?: string;
  campaignSource?: string;
  value?: number;
  currency?: string;
  eventSourceUrl?: string;
}): void {
  if (typeof fetch === 'undefined') return;
  const body = {
    ...payload,
    actionSource: 'website' as const,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
  };
  fetch('/api/conversions/capi', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {
    // swallow — CAPI failure shouldn't surface to user
  });
}

type VerificationState =
  | { status: 'idle' }
  | { status: 'verifying' }
  | { status: 'verified'; amount: number; currency: string; transactionId: string }
  | { status: 'unverified'; reason?: string };

export const LandingThankYouPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const leadId = searchParams.get('leadId') || undefined;
  const sessionId = searchParams.get('session_id') || undefined;
  const paidParam = searchParams.get('paid') === 'true';
  // Preferred callback time the lead picked (in their local tz), passed from the
  // callback step. When present, the call-expectation copy names that exact time.
  const callbackAt = searchParams.get('callbackAt') || undefined;

  const entry = useMemo(() => (slug ? getLandingPageEntry(slug) : undefined), [slug]);
  const [verification, setVerification] = useState<VerificationState>({ status: 'idle' });

  // Fire Lead conversion on mount if we have a leadId AND haven't fired yet.
  // This is the SINGLE Google Ads lead conversion (gtag "conversion" with the
  // DYH Lead FINAL label, via fireLeadConversion). No other lead/page-view fire
  // happens here — keeping it to one source prevents duplicate conversions.
  useEffect(() => {
    if (!entry || !leadId) return;
    if (alreadyFired(`lead:${leadId}`)) return;
    // Enhanced Conversions: pick up the hashed email stashed at form submit
    // (useLandingLeadForm) so Google Ads can match this lead to the ad click
    // even when the GCLID cookie is unavailable.
    let hashedEmail: string | undefined;
    try {
      hashedEmail = sessionStorage.getItem(`lp_ec:${leadId}`) || undefined;
    } catch {
      hashedEmail = undefined;
    }
    fireLeadConversion({
      leadId,
      landingPageSlug: entry.config.slug,
      kwVariant: 'DEFAULT',
      campaignSource: entry.config.campaignSource,
      hashedEmail,
    });
    fireServerSideCapi({
      eventType: 'Lead',
      eventId: leadId,
      landingPageSlug: entry.config.slug,
      kwVariant: 'DEFAULT',
      campaignSource: entry.config.campaignSource,
      eventSourceUrl: typeof window !== 'undefined'
        ? `${window.location.origin}/lp/${entry.config.slug}`
        : undefined,
    });
    markFired(`lead:${leadId}`);
    // One-time use — clear the stashed hash after firing.
    try {
      sessionStorage.removeItem(`lp_ec:${leadId}`);
    } catch {
      // ignore
    }
  }, [entry, leadId]);

  // Verify Stripe session server-side BEFORE firing Purchase.
  useEffect(() => {
    if (!entry || !paidParam || !sessionId) return;
    if (alreadyFired(`purchase:${sessionId}`)) {
      setVerification({ status: 'verified', amount: 0, currency: 'USD', transactionId: sessionId });
      return;
    }
    setVerification({ status: 'verifying' });
    verifyLandingSession(sessionId).then(res => {
      if (!res.verified) {
        setVerification({ status: 'unverified', reason: res.reason });
        return;
      }
      setVerification({
        status: 'verified',
        amount: res.amount ?? 0,
        currency: res.currency ?? 'USD',
        transactionId: sessionId,
      });
      firePurchaseConversion({
        leadId: leadId ?? sessionId,
        transactionId: sessionId,
        value: res.amount ?? 0,
        currency: res.currency ?? 'USD',
        landingPageSlug: entry.config.slug,
        kwVariant: res.kwVariant ?? 'DEFAULT',
        campaignSource: res.campaignSource ?? entry.config.campaignSource,
      });
      fireServerSideCapi({
        eventType: 'Purchase',
        eventId: sessionId,
        landingPageSlug: entry.config.slug,
        kwVariant: res.kwVariant ?? 'DEFAULT',
        campaignSource: res.campaignSource ?? entry.config.campaignSource,
        value: res.amount ?? 0,
        currency: res.currency ?? 'USD',
        eventSourceUrl: typeof window !== 'undefined'
          ? `${window.location.origin}/lp/${entry.config.slug}`
          : undefined,
      });
      markFired(`purchase:${sessionId}`);
    });
  }, [entry, paidParam, sessionId, leadId]);

  if (!entry) {
    return (
      <section className="flex min-h-screen flex-col items-center justify-center p-8 text-center">
        <h1 className="font-serif text-3xl font-semibold">Page not found</h1>
        <Link to="/" className="mt-4 text-brand-primary underline">
          Return home
        </Link>
      </section>
    );
  }

  const isPaid = verification.status === 'verified';
  const isVerifying = verification.status === 'verifying';
  const { config } = entry;

  // The 3-step "what happens next" timeline.
  const nextSteps = [
    {
      icon: Clock,
      eyebrow: 'WITHIN 2 HOURS',
      title: 'A Detox Coach calls you',
      description:
        'Likely from (309) 289-2150 — save it and pick up. We’ll walk you through the 7-day protocol, answer every question, and make sure it’s the right fit for your goals.',
    },
    {
      icon: Package,
      eyebrow: 'WITHIN 2 DAYS',
      title: 'Your detox kit ships to your door',
      description:
        'A carefully curated kit of natural supplements arrives at your address — everything you need for a safe, guided cleanse.',
    },
    {
      icon: Sparkles,
      eyebrow: 'DAY 1',
      title: 'Your 7-day transformation begins',
      description:
        'Open the app, meet your care partner, and start Day 1. Daily guidance, recipes, and nudges are in place — you just follow the plan.',
    },
  ];

  // Outcome preview — same 6 icons/labels from the WhatChanges section on the LP,
  // reinforcing what they're about to experience.
  const outcomes = [
    { icon: Flame, label: 'Fat metabolism boost' },
    { icon: Leaf, label: 'Liver detox support' },
    { icon: Wind, label: 'Less bloating' },
    { icon: Zap, label: 'More energy' },
    { icon: Brain, label: 'Mental clarity' },
    { icon: Moon, label: 'Better sleep' },
  ];

  return (
    <>
      <Helmet>
        <title>You’re In | {config.seo.metaTitle}</title>
        <meta name="robots" content="noindex,follow" />
      </Helmet>

      {/* HERO — celebratory band */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-primary via-brand-primaryDark to-brand-text px-4 pb-20 pt-14 text-white sm:px-6 lg:px-8 lg:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/20 backdrop-blur-sm">
            <CheckCircle2 aria-hidden="true" className="h-10 w-10 text-white" strokeWidth={2.5} />
          </div>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-brand-secondary">
            You’re on the list
          </p>
          <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight sm:text-5xl lg:text-6xl">
            {isPaid ? 'Welcome to your 7-day reset' : 'Your reset journey starts now'}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/85 sm:text-xl">
            {isPaid
              ? "Payment received — check your inbox for your welcome email with shipping details and your Day 1 kickoff."
              : isVerifying
              ? 'Finalizing your order…'
              : callbackAt ? (
                <>
                  Great decision — your Detox Coach will call you on{' '}
                  <strong className="text-white">{callbackAt}</strong> from{' '}
                  <strong className="text-white">(309) 289-2150</strong>. Save the number &amp; pick up.
                </>
              ) : (
                <>
                  Great decision — a Detox Coach will call you shortly from{' '}
                  <strong className="text-white">(309) 289-2150</strong>. Save the number &amp; pick up so we can get you started fast.
                </>
              )}
          </p>
        </div>
      </section>

      {/* CALL EXPECTATION — top answer-rate lever for the call-close model.
          Names the number, asks them to save it + pick up, with a tap-to-call. */}
      {!isPaid && (
        <section className="bg-brand-bg px-4 pt-12 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl rounded-2xl border border-brand-primary/20 bg-white p-6 text-center shadow-md dark:border-brand-primary/30 dark:bg-dark-card sm:p-7">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-primaryLight text-brand-primary dark:bg-dark-primaryLight">
              <Phone aria-hidden="true" size={22} strokeWidth={2} />
            </div>
            <h2 className="mt-4 font-serif text-2xl font-semibold text-brand-text dark:text-dark-text">
              {callbackAt ? 'Your call is booked' : 'Keep your phone close'}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-base text-gray-600 dark:text-gray-400">
              {callbackAt ? (
                <>A Detox Coach will call you on{' '}
                <strong className="text-brand-text dark:text-dark-text">{callbackAt}</strong> from{' '}</>
              ) : (
                <>A Detox Coach will call you shortly from{' '}</>
              )}
              <a href="tel:+13092892150" className="font-semibold text-brand-primary underline">(309) 289-2150</a>.
              Please <strong className="text-brand-text dark:text-dark-text">save the number and pick up</strong> — it’s the fastest way to get started.
            </p>
            <a
              href="tel:+13092892150"
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-brand-primary px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-primaryDark"
            >
              <Phone aria-hidden="true" size={16} /> Save / call (309) 289-2150
            </a>
          </div>
        </section>
      )}

      {/* WHAT HAPPENS NEXT — 3-step timeline */}
      {!isPaid && (
        <section className="bg-brand-bg px-4 py-16 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
          <div className="mx-auto max-w-5xl">
            <div className="text-center">
              <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">
                What happens next
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">
                Here’s exactly what to expect
              </h2>
            </div>

            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {nextSteps.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.title}
                    className="relative rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100 dark:bg-dark-card dark:ring-gray-800"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-brand-primaryLight text-brand-primary dark:bg-dark-primaryLight">
                        <Icon aria-hidden="true" size={22} strokeWidth={2} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="font-serif text-2xl font-bold text-brand-primary/30">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-xs font-semibold uppercase tracking-widest text-brand-primary">
                            {step.eyebrow}
                          </span>
                        </div>
                        <h3 className="mt-1 font-serif text-lg font-semibold text-brand-text dark:text-dark-text">
                          {step.title}
                        </h3>
                        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      {/* PLAY WHILE YOU WAIT — Detox Runner mini-game (Rev 3) */}
      <DetoxRunnerCard
        slug={config.slug}
        headline={isPaid ? 'While your kit ships — play our mini game' : 'Play while you wait'}
        subline={
          isPaid
            ? 'Your kit is on its way. Have fun with this tiny 7-day gauntlet in the meantime.'
            : 'A tiny game. Dodge the toxins. See how far you can go through your 7-day reset.'
        }
      />

      {/* OUTCOMES PREVIEW — reinforce what they signed up for */}
      <section className="bg-white px-4 py-16 dark:bg-dark-bg sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <p className="text-sm font-medium uppercase tracking-widest text-brand-primary">
              {isPaid ? 'Get excited' : 'What’s coming your way'}
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold text-brand-text dark:text-dark-text sm:text-4xl">
              In 7 days you’ll feel the difference
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-gray-600 dark:text-gray-400">
              Participants consistently report these changes — backed by a structured system, not willpower.
            </p>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {outcomes.map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="flex items-center gap-3 rounded-2xl bg-brand-bg px-5 py-4 dark:bg-dark-bgSecondary"
              >
                <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-white text-brand-primary shadow-sm dark:bg-dark-card">
                  <Icon aria-hidden="true" size={20} strokeWidth={2} />
                </div>
                <span className="font-serif text-base font-semibold text-brand-text dark:text-dark-text">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* REASSURANCE / SOCIAL PROOF */}
      <section className="bg-brand-bg px-4 py-14 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 shadow-sm dark:bg-dark-card">
            <div className="flex items-center gap-0.5 text-brand-secondary" role="img" aria-label="Four point eight stars out of five">
              {[0, 1, 2, 3, 4].map(i => (
                <svg key={i} aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.5L10 14.16l-4.94 2.6.94-5.5-4-3.9 5.53-.8L10 1.5z" />
                </svg>
              ))}
            </div>
            <span className="text-sm font-semibold text-brand-text dark:text-dark-text">4.8</span>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              <span aria-label="more than six thousand">· 6,000+</span> resets completed
            </span>
          </div>
          <p className="mx-auto mt-5 max-w-lg text-base text-gray-600 dark:text-gray-400">
            You’re joining thousands of people who’ve reset their body and habits with Lifeline. Welcome to the community.
          </p>
        </div>
      </section>

      {/* TIP / WHILE YOU WAIT — micro-tip keeps momentum */}
      {!isPaid && (
        <section className="bg-white px-4 py-12 dark:bg-dark-bg sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl rounded-3xl border border-brand-primary/15 bg-gradient-to-br from-brand-primaryLight/40 to-white p-8 text-center dark:border-brand-primary/30 dark:from-dark-primaryLight dark:to-dark-card">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-primary">
              While you wait
            </p>
            <h3 className="mt-2 font-serif text-2xl font-semibold text-brand-text dark:text-dark-text">
              A small shift you can start today
            </h3>
            <p className="mt-3 text-base text-gray-700 dark:text-gray-300">
              Start drinking a glass of warm water with a squeeze of lemon each morning. It’s a gentle way to wake up your digestive system — and a perfect on-ramp into your 7-day protocol.
            </p>
          </div>
        </section>
      )}

      {/* UNVERIFIED PAYMENT NOTICE */}
      {verification.status === 'unverified' && (
        <section className="px-4 pb-10 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl rounded-lg border border-yellow-200 bg-yellow-50 p-3 text-center text-xs text-yellow-800">
            We couldn’t verify your payment automatically. If you see a charge, your order is safe — our team will reach out.
          </div>
        </section>
      )}
    </>
  );
};

export default LandingThankYouPage;
