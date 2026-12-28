import React from 'react';
import { Link } from 'react-router-dom';
import { Tag, X } from 'lucide-react';
import SaleHint from '@/components/checkout/SaleHint';
import { COUPON_INPUT_ID } from '@/hooks/useCheckoutCoupon';
import { isNearMiss } from '@/utils/couponMath';

interface Props {
  input: string;
  onInputChange: (value: string) => void;
  onApply: () => void;
  onRemove: () => void;
  appliedCode: string | null;
  discount: number;
  loading: boolean;
  error: string | null;
  pendingOrderId: string | null;
  /** Payment step: the order exists, so the code can only change by going back to step 1. */
  isLocked: boolean;
  onAddCode: () => void;
  /** Subscription carts: shown, but nothing can be typed. */
  disabledReason?: string;
  /** The sale code while the sale is on (typo hint and the "save $X" line). */
  saleCode?: string;
  saleSavings?: number;
  /** The sale's name for the "save $X" line, e.g. "Holiday Sale". */
  saleName?: string;
  /** Cart items the applied code does not discount. */
  excludedNames: string[];
  /** Hide the "save $X" line, e.g. while a refusal message is showing, so nothing shifts. */
  hideSaleHint?: boolean;
  /**
   * The automatic sale's label (e.g. "Black Friday 10%") when it is the discount used instead of the
   * applied code. The code stays shown and removable (it is still sent), but gives no discount.
   */
  saleAppliedLabel?: string | null;
  /** A points code needs sign-in: shows a button after the message ("Sign in" or "Switch account"). */
  onSignIn?: () => void;
  signInLabel?: string;
  className?: string;
}

const inputClass =
  'h-10 min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 text-sm uppercase text-gray-900 ' +
  'focus:border-transparent focus:ring-2 focus:ring-brand-primary disabled:cursor-not-allowed disabled:opacity-60 ' +
  'dark:border-dark-border dark:bg-dark-bgTertiary dark:text-white';

/** The one discount-code box on the checkout page (it moves above the submit button on phones). */
export default function CouponBox(props: Props) {
  const {
    input, onInputChange, onApply, onRemove, appliedCode, discount, loading, error, pendingOrderId,
    isLocked, onAddCode, disabledReason, saleCode, saleSavings = 0, saleName = 'Store Sale', excludedNames, hideSaleHint, className = '',
    onSignIn, signInLabel = 'Sign in', saleAppliedLabel,
  } = props;
  const saleBeatsCode = !!appliedCode && !!saleAppliedLabel;

  const showTypoHint = !!saleCode && !appliedCode && !isLocked && isNearMiss(input, saleCode);
  const showSaleHint = !!saleCode && !appliedCode && !disabledReason && !hideSaleHint && saleSavings > 0;

  // Enter applies the code; it must never submit the order form around the box.
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (!loading && input.trim()) onApply();
  };

  let row: React.ReactNode;
  if (appliedCode) {
    row = (
      <div className="flex h-10 items-center justify-between rounded-lg bg-green-50 px-3 text-sm text-green-700 dark:bg-green-900/20 dark:text-green-400">
        <span className="flex min-w-0 items-center gap-2">
          <Tag className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            <span translate="no" className="notranslate font-medium">{appliedCode}</span>
            {!saleBeatsCode && <> applied{discount > 0 && <> (-${discount.toFixed(2)})</>}</>}
          </span>
        </span>
        {isLocked ? (
          <button type="button" onClick={onAddCode} className="shrink-0 text-xs font-medium underline hover:no-underline">
            Change code
          </button>
        ) : (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove code ${appliedCode}`}
            className="shrink-0 rounded p-1 text-green-600 transition-colors hover:text-red-500 dark:text-green-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  } else if (isLocked) {
    row = (
      <div className="flex h-10 items-center">
        <button
          type="button"
          onClick={onAddCode}
          className="h-10 rounded-lg border border-brand-primary px-3 text-sm font-medium text-brand-primary transition-colors hover:bg-brand-primary hover:text-white"
        >
          Add a code
        </button>
      </div>
    );
  } else {
    row = (
      <div className="flex gap-2">
        <input
          id={COUPON_INPUT_ID}
          type="text"
          value={input}
          onChange={e => onInputChange(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={!!disabledReason}
          placeholder="Enter code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${COUPON_INPUT_ID}-error` : undefined}
          className={inputClass}
        />
        <button
          type="button"
          onClick={onApply}
          disabled={loading || !input.trim() || !!disabledReason}
          className="h-10 rounded-lg border border-brand-primary px-3 text-sm font-medium text-brand-primary transition-colors hover:bg-brand-primary hover:text-white disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-brand-primary"
        >
          {loading ? '...' : 'Apply'}
        </button>
      </div>
    );
  }

  return (
    <div className={className}>
      {showSaleHint && <SaleHint code={saleCode as string} savings={saleSavings} name={saleName} />}
      {appliedCode || isLocked ? (
        <p className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">Discount code</p>
      ) : (
        <label htmlFor={COUPON_INPUT_ID} className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Discount code
        </label>
      )}
      {row}
      {saleBeatsCode && (
        <p className="mt-1 text-xs font-medium text-green-700 dark:text-green-400" aria-live="polite">
          {saleAppliedLabel} already applied — no code needed
        </p>
      )}
      {disabledReason && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{disabledReason}</p>}
      {error && (
        <p id={`${COUPON_INPUT_ID}-error`} role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
          {error}
          {pendingOrderId && (
            <>
              {' '}
              <Link to={`/account/orders/${encodeURIComponent(pendingOrderId)}`} className="font-medium underline">
                Open that order
              </Link>
            </>
          )}
          {onSignIn && (
            <>
              {' '}
              <button type="button" onClick={onSignIn} className="font-medium underline">
                {signInLabel}
              </button>
            </>
          )}
        </p>
      )}
      {showTypoHint && (
        <p className="mt-1 text-xs text-amber-700 dark:text-amber-400" aria-live="polite">
          Check the code: it's <span translate="no" className="notranslate font-semibold">{saleCode}</span>
        </p>
      )}
      {appliedCode && !saleBeatsCode && excludedNames.length > 0 && (
        <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
          {excludedNames.join(', ')} {excludedNames.length === 1 ? "isn't" : "aren't"} included in{' '}
          <span translate="no" className="notranslate">{appliedCode}</span>.
        </p>
      )}
    </div>
  );
}
