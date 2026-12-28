import { useState } from 'react';
import { Tag, X } from 'lucide-react';
import { couponsApi } from '@/services/api';

export interface AppliedBookingCoupon {
  code: string;
  discountInCents: number;
  finalPriceInCents: number;
  type: 'percentage' | 'fixed';
  value: number;
  codeType?: 'cp_code';
  cpAssociateId?: string;
  cpAssociateName?: string;
}

interface Props {
  priceInCents: number;
  programSlug: string;
  eventTypeId?: string;
  applied: AppliedBookingCoupon | null;
  onApplied: (coupon: AppliedBookingCoupon) => void;
  onRemoved: () => void;
  disabled?: boolean;
}

export default function CouponInput({
  priceInCents,
  programSlug,
  eventTypeId,
  applied,
  onApplied,
  onRemoved,
  disabled = false,
}: Props) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApply = async () => {
    const code = input.trim();
    if (!code) return;
    setLoading(true);
    setError(null);
    try {
      const result = await couponsApi.validateForBooking({
        code,
        priceInCents,
        programSlug,
        eventTypeId,
      });
      onApplied({
        code: result.code,
        discountInCents: result.discountInCents,
        finalPriceInCents: result.finalPriceInCents,
        type: result.type,
        value: result.value,
        codeType: result.codeType,
        cpAssociateId: result.cpAssociateId,
        cpAssociateName: result.cpAssociateName,
      });
      setInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid coupon code');
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = () => {
    setError(null);
    onRemoved();
  };

  if (applied) {
    return (
      <div className="border-t border-gray-200 pt-4">
        <div className="flex items-center justify-between bg-green-50 rounded-lg px-3 py-2">
          <div className="flex items-center gap-2 text-green-700 text-sm">
            <Tag className="w-4 h-4" aria-hidden="true" />
            <span className="font-medium">{applied.code}</span>
            <span>applied</span>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            disabled={disabled}
            aria-label={`Remove coupon ${applied.code}`}
            className="text-green-600 hover:text-red-500 transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {applied.cpAssociateName && (
          <p className="mt-2 text-xs text-green-700 flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>
              You'll be connected with <strong>{applied.cpAssociateName}</strong> as your Care Partner
            </span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="border-t border-gray-200 pt-4">
      <label htmlFor="booking-coupon-input" className="sr-only">
        Coupon code
      </label>
      <div className="flex gap-2">
        <input
          id="booking-coupon-input"
          type="text"
          value={input}
          onChange={(e) => {
            setInput(e.target.value.toUpperCase());
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleApply();
            }
          }}
          placeholder="Coupon code"
          disabled={disabled || loading}
          aria-invalid={!!error}
          aria-describedby={error ? 'booking-coupon-error' : undefined}
          className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white text-gray-900 focus:ring-2 focus:ring-brand-primary focus:border-transparent disabled:opacity-50"
        />
        <button
          type="button"
          onClick={handleApply}
          disabled={disabled || loading || !input.trim()}
          className="px-3 py-2 text-sm font-medium text-brand-primary border border-brand-primary rounded-lg hover:bg-brand-primary hover:text-white disabled:opacity-50 transition-colors"
        >
          {loading ? '…' : 'Apply'}
        </button>
      </div>
      <p
        id="booking-coupon-error"
        role="alert"
        aria-live="polite"
        className={`text-xs mt-1 ${error ? 'text-red-500' : 'sr-only'}`}
      >
        {error || ''}
      </p>
    </div>
  );
}
