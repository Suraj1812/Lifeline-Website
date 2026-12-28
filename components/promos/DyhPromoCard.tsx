import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import Button from '@/components/ui/Button';
import { useDyhPromo } from '@/hooks/useDyhPromo';
import { DyhPromoPlacement } from '@/constants/dyhPromo';

interface DyhCta {
  label: string;
  /** Internal SPA path (may include query string), e.g. from buildDyhUrl(). */
  to: string;
}

interface Props {
  placement: DyhPromoPlacement;
  headline: string;
  subcopy: string;
  primaryCta: DyhCta;
  secondaryCta?: DyhCta;
  /** When known (e.g. post-purchase), the lead is tagged with DYH interest on click. */
  email?: string;
  /** Show an X to dismiss for the session. */
  dismissible?: boolean;
  className?: string;
}

/**
 * Lightweight, self-gating DYH cross-sell card. Renders nothing unless the
 * `dyhStorePromo` flag is on (or the QA preview override is active). No API
 * calls on mount — purely presentational + a tracked CTA.
 */
export default function DyhPromoCard({
  placement,
  headline,
  subcopy,
  primaryCta,
  secondaryCta,
  email,
  dismissible = false,
  className = '',
}: Props) {
  const { enabled, onPromoClick } = useDyhPromo();
  const navigate = useNavigate();
  const dismissKey = `dyh_promo_dismissed:${placement}`;
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!dismissible || typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(dismissKey) === '1';
    } catch {
      return false;
    }
  });

  if (!enabled || dismissed) return null;

  const handleClick = (cta: DyhCta) => {
    onPromoClick(placement, cta.to, email);
    navigate(cta.to);
  };

  const handleDismiss = () => {
    try {
      sessionStorage.setItem(dismissKey, '1');
    } catch {
      /* noop */
    }
    setDismissed(true);
  };

  return (
    <div
      className={`relative text-left bg-brand-primaryLight dark:bg-dark-primaryLight border border-brand-primary/20 rounded-xl p-5 ${className}`}
    >
      {dismissible && (
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="absolute top-3 right-3 text-brand-textLight hover:text-brand-text dark:text-dark-textLight dark:hover:text-dark-text transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      )}
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-brand-primary/10 flex items-center justify-center flex-shrink-0">
          <Sparkles className="w-5 h-5 text-brand-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-brand-text dark:text-dark-text">{headline}</h3>
          <p className="text-sm text-brand-textLight dark:text-dark-textLight mt-1">{subcopy}</p>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <Button
              variant="primary"
              size="sm"
              icon={<ArrowRight className="w-4 h-4" />}
              iconPosition="right"
              onClick={() => handleClick(primaryCta)}
            >
              {primaryCta.label}
            </Button>
            {secondaryCta && (
              <button
                type="button"
                onClick={() => handleClick(secondaryCta)}
                className="text-sm font-medium text-brand-primary hover:text-brand-primaryDark transition-colors"
              >
                {secondaryCta.label}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
