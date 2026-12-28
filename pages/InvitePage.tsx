import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import SEOHead from '@/components/seo/SEOHead';
import { usePrograms } from '@/hooks/usePrograms';
import { invitesApi, type InviteInfo, type InviteOffer } from '@/services/api';
import { normalizeInviteCode, saveInviteCode } from '@/utils/inviteCode';
import type { FeaturesSection, Program } from '@/types/program';

/**
 * atlifeline.org/invite/CODE: where a friend lands from the link on someone's
 * Welly report PDF (App 3.4.4). Shows who invited them and the offer, saves the
 * code for enrolment (utils/inviteCode.ts), and lists the programmes. KYH camp
 * booking does not take referral codes, so its card carries no discount.
 */

type View =
  | { state: 'loading' }
  | { state: 'ready'; info: InviteInfo };

const CACHE_PREFIX = 'll_invite_';

// One answer per code per tab: a reload must not spend the server's rate limit.
function cachedInvite(code: string): InviteInfo | null {
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + code);
    return raw ? (JSON.parse(raw) as InviteInfo) : null;
  } catch {
    return null;
  }
}

function cacheInvite(code: string, info: InviteInfo): void {
  try {
    sessionStorage.setItem(CACHE_PREFIX + code, JSON.stringify(info));
  } catch {
    /* no cache: the next visit asks again */
  }
}

// One request per code at a time: a remount (React StrictMode runs effects
// twice) must not spend a second try of the server's rate limit.
const inflight = new Map<string, Promise<InviteInfo>>();

function fetchInvite(code: string): Promise<InviteInfo> {
  const pending = inflight.get(code);
  if (pending) return pending;
  const request = invitesApi
    .get(code)
    .then((info) => {
      cacheInvite(code, info);
      return info;
    })
    .catch((err: unknown) => {
      const status = (err as { status?: number } | null)?.status;
      return status === 429
        ? ({ valid: false, limited: true } as InviteInfo)
        : ({ valid: false } as InviteInfo);
    })
    .finally(() => inflight.delete(code));
  inflight.set(code, request);
  return request;
}

/** "10% off your first programme", or null when the code carries no discount. */
function offerPhrase(offer?: InviteOffer): string | null {
  if (!offer) return null;
  if (offer.kind === 'percentage') return `get ${offer.value}% off your first programme`;
  if (offer.kind === 'fixed') return `get $${offer.value} off your first programme`;
  if (offer.kind === 'partner') return 'bring a friend for free (1+1)';
  return null;
}

function offerBadge(offer: InviteOffer | undefined, code: string): string | null {
  if (!offer) return null;
  if (offer.kind === 'percentage') return `${offer.value}% off with ${code}`;
  if (offer.kind === 'fixed') return `$${offer.value} off with ${code}`;
  if (offer.kind === 'partner') return `1+1 with ${code}`;
  return null;
}

function featuresOf(program: Program): string[] {
  const section = program.sections?.find((s): s is FeaturesSection => s.type === 'features');
  return section ? section.features.slice(0, 3).map((f) => f.title) : [];
}

function isKyh(program: Program): boolean {
  return program.enrollmentConfig?.model === 'kyh-booking';
}

/** Programmes whose enrolment page takes a code (the same rule as ProgramCardCTA). */
function takesCode(program: Program): boolean {
  const model = program.enrollmentConfig?.model || (program.type === 'residential' ? 'contact' : 'payment');
  return model === 'payment' || model === 'scheduled';
}

export default function InvitePage() {
  const { code: rawCode } = useParams<{ code: string }>();
  const code = normalizeInviteCode(rawCode);
  const [view, setView] = useState<View>({ state: 'loading' });
  const { programs, loading: programsLoading } = usePrograms({ type: 'digital', published: true });

  useEffect(() => {
    let cancelled = false;
    if (!code) {
      setView({ state: 'ready', info: { valid: false } });
      return;
    }
    const remember = (info: InviteInfo) => {
      // A valid code, or one the rate limit kept us from checking, is saved for enrolment.
      if (info.valid || info.limited) saveInviteCode(code);
      if (!cancelled) setView({ state: 'ready', info });
    };
    const cached = cachedInvite(code);
    if (cached) {
      remember(cached);
      return;
    }
    fetchInvite(code).then(remember);
    return () => {
      cancelled = true;
    };
  }, [code]);

  const info = view.state === 'ready' ? view.info : null;
  const hasCode = !!code && !!info && (info.valid || !!info.limited);
  const offer = info?.valid ? info.offer : undefined;
  const phrase = offerPhrase(offer);
  const badge = code ? offerBadge(offer, code) : null;
  const who = info?.firstName || 'A friend';
  const whose = info?.firstName ? `${info.firstName}'s` : 'their';

  const kyh = programs.find(isKyh);
  const cards = programs.filter((p) => !isKyh(p) && takesCode(p));

  let eyebrow = "You're invited";
  let heading = `${who} invited you to Lifeline`;
  let lead = `${who} shared their Welly wellness report with you. `
    + (phrase
      ? `Start your own journey with ${whose} code and ${phrase}.`
      : 'Start your own journey with a programme that fits you.');
  if (view.state === 'loading') {
    heading = 'Opening your invite…';
    lead = '';
  } else if (!hasCode) {
    eyebrow = 'Lifeline Wellness';
    heading = 'Explore our programmes';
    lead = "This invite code isn't active anymore, but you can still start your own wellness journey.";
  } else if (info?.limited) {
    heading = 'A friend invited you to Lifeline';
    lead = 'Start your own journey with a programme that fits you.';
  }

  const subline = phrase
    ? offer?.kind === 'partner'
      ? 'Bring a friend for free when you enrol.'
      : `Your ${offer?.kind === 'percentage' ? `${offer.value}%` : `$${(offer as { value: number }).value}`} comes off at checkout.`
    : 'Pick the programme that fits you.';

  return (
    <div className="bg-brand-bg dark:bg-dark-bg text-brand-text dark:text-dark-text">
      <SEOHead
        title="You're invited | Lifeline Wellness Institute"
        description="A friend invited you to start your wellness journey with Lifeline."
        noindex
      />

      {/* Hero */}
      <section className="bg-[radial-gradient(120%_90%_at_0%_0%,#E8F5F0,#F7FAF8_70%)] dark:bg-none">
        <div className="max-w-6xl mx-auto px-5 md:px-14 pt-24 pb-10 md:pt-32 md:pb-14 grid md:grid-cols-[1.2fr_.8fr] gap-8 items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase text-brand-primaryDark dark:text-brand-accent bg-white dark:bg-dark-bgSecondary rounded-full px-3 py-1.5 shadow-sm">
              {eyebrow}
            </span>
            <h1 className="mt-4 mb-3 text-3xl md:text-5xl font-serif font-bold leading-tight text-balance">
              {heading}
            </h1>
            {lead && (
              <p className="text-brand-textLight dark:text-dark-textLight text-base md:text-lg max-w-xl mb-5">{lead}</p>
            )}
            {hasCode && code && (
              <div className="inline-flex items-center gap-3 bg-white dark:bg-dark-bgSecondary border-[1.5px] border-dashed border-brand-primary rounded-2xl px-4 py-3">
                <span className="w-6 h-6 rounded-full bg-brand-primary flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5 text-white" strokeWidth={3.5} />
                </span>
                <div>
                  <div className="text-base font-bold tracking-widest">{code}</div>
                  <div className="text-xs text-brand-textLight dark:text-dark-textLight">Code saved. It's filled in when you enrol.</div>
                </div>
              </div>
            )}
          </div>
          <div aria-hidden="true" className="hidden md:block relative h-56 rounded-[28px] overflow-hidden bg-gradient-to-br from-brand-primary via-brand-accent to-brand-secondary">
            <div className="absolute left-5 right-5 bottom-4 bg-white/90 rounded-2xl px-4 py-3 text-sm font-bold text-brand-text">
              Your friend's Welly report
            </div>
          </div>
        </div>
      </section>

      {/* Programmes */}
      <section className="max-w-6xl mx-auto px-5 md:px-14 pb-14">
        <h2 className="text-2xl font-serif font-bold mt-2 mb-1">Choose your programme</h2>
        <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-5">{subline}</p>

        {programsLoading ? (
          <p className="text-sm text-brand-textLight dark:text-dark-textLight">Loading programmes…</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {cards.map((program) => {
              const features = featuresOf(program);
              const slug = program.slug || program.id;
              return (
                <div
                  key={program.id}
                  className="bg-white dark:bg-dark-bgTertiary border border-brand-text/10 dark:border-dark-border rounded-3xl p-5 flex flex-col gap-2 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {program.duration && (
                      <span className="text-xs font-bold text-brand-primaryDark bg-brand-primaryLight rounded-full px-2.5 py-1">
                        {program.duration}
                      </span>
                    )}
                    {hasCode && badge && (
                      <span className="text-xs font-extrabold text-brand-text bg-brand-secondary rounded-full px-2.5 py-1">
                        {badge}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-extrabold mt-1">{program.name}</h3>
                  {program.price && <div className="text-base font-bold text-brand-primary">{program.price}</div>}
                  {program.tagline && (
                    <p className="text-sm italic text-brand-textLight dark:text-dark-textLight">"{program.tagline}"</p>
                  )}
                  {features.length > 0 && (
                    <ul className="text-sm space-y-1 mb-1">
                      {features.map((f) => (
                        <li key={f} className="flex gap-2">
                          <Check className="w-4 h-4 mt-0.5 text-brand-primary shrink-0" strokeWidth={3} />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link
                    to={hasCode ? `/programs/${slug}/enroll` : `/programs/${slug}`}
                    className="mt-auto inline-flex justify-center items-center gap-2 bg-brand-primary hover:bg-brand-primaryDark text-white font-bold text-sm rounded-full px-4 py-3 transition-colors"
                  >
                    {hasCode ? 'Enrol with code' : 'See programme'} <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}

        {kyh && (
          <div className="mt-4 bg-brand-secondaryLight dark:bg-dark-bgSecondary border border-brand-secondary/40 rounded-3xl p-5 grid md:grid-cols-[1fr_auto] gap-3 items-center">
            <div>
              <h3 className="text-base font-extrabold">Not sure where to start? Begin with a Know Your Health camp</h3>
              <p className="text-sm text-brand-textLight dark:text-dark-textLight mt-1">
                A guided check of your habits, emotions and body, with a Care Partner and your own Welly report.
              </p>
              {hasCode && (
                <p className="text-xs text-brand-textLight dark:text-dark-textLight mt-1">Camps are booked without the invite code.</p>
              )}
            </div>
            <Link
              to={`/programs/${kyh.slug || kyh.id}`}
              className="inline-flex justify-center items-center gap-2 bg-white dark:bg-dark-bgTertiary text-brand-primaryDark dark:text-brand-accent border-[1.5px] border-brand-primary font-bold text-sm rounded-full px-4 py-3"
            >
              Book a KYH camp <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
