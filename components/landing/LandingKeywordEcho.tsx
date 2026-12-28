/**
 * LandingKeywordEcho — a small, sanitized "dynamic keyword insertion" banner.
 *
 * Echoes the visitor's Google search term (utm_term) back in a personalized
 * line ("Searching for 'Liver Detox Diet'? You're in the right place.") to lift
 * message-match. This is the ONLY place the raw search term is surfaced, and it
 * is heavily sanitized first — never injected into the SEO H1.
 *
 * Safety: lowercased, stripped to letters/numbers/spaces, length-bounded,
 * title-cased, and run through a profanity/abuse blocklist. Anything unsafe or
 * empty → the section renders nothing (graceful). Opt-in via config.keywordEcho.
 */
import React, { useMemo } from 'react';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { LandingPageConfig } from '../../config/landingPages/types';

interface Props {
  config: LandingPageConfig;
  onCta: () => void;
}

// Minimal abuse/profanity blocklist — if the term contains any, we hide the
// section rather than echo it. Not exhaustive; the sanitizer + length bound do
// most of the work, this catches the obvious cases.
const BLOCKLIST = [
  'fuck', 'shit', 'bitch', 'cunt', 'porn', 'sex', 'xxx', 'viagra', 'nigger',
  'faggot', 'rape', 'nazi', 'kill', 'suicide',
];

function sanitizeTerm(raw: string | null): string | null {
  if (!raw) return null;
  let t = raw.toLowerCase();
  // Keep only letters, numbers and spaces; collapse whitespace.
  t = t.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length < 3 || t.length > 40) return null;
  if (BLOCKLIST.some((b) => t.includes(b))) return null;
  // Drop obvious junk (all-numeric, single word < 3 chars handled above).
  if (!/[a-z]/.test(t)) return null;
  // Title-case each word.
  return t.replace(/\b\w/g, (c) => c.toUpperCase());
}

export const LandingKeywordEcho: React.FC<Props> = ({ config, onCta }) => {
  const [searchParams] = useSearchParams();
  const term = useMemo(() => sanitizeTerm(searchParams.get('utm_term')), [searchParams]);

  if (!config.keywordEcho || !term) return null;

  return (
    <section className="border-b border-brand-primary/10 bg-brand-primaryLight px-4 py-3 dark:bg-dark-bgSecondary sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-center gap-2 text-center sm:flex-row sm:gap-3">
        <p className="inline-flex items-center gap-2 text-sm text-brand-text dark:text-dark-text">
          <Search aria-hidden="true" className="h-4 w-4 flex-shrink-0 text-brand-primary" />
          <span>
            Searching for <strong className="font-semibold text-brand-primaryDark dark:text-brand-accent">“{term}”</strong>? You’re in the right place — this 7-day program is built for exactly that.
          </span>
        </p>
        <button
          type="button"
          onClick={onCta}
          className="flex-shrink-0 rounded-full bg-brand-primary px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-primaryDark"
        >
          Get my free call →
        </button>
      </div>
    </section>
  );
};

export default LandingKeywordEcho;
