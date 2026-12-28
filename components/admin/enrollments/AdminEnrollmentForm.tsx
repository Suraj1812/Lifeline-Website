import React, { useState, useEffect, useMemo } from 'react';
import { normalizeAppPhone } from '@/utils/appPhone';
import {
  Loader, DollarSign, CreditCard, Banknote, Smartphone,
  Tag, Package, Users, FileText, CheckCircle, AlertCircle, UserCheck,
} from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { useRegion } from '@/contexts/RegionContext';
import { enrollmentApi } from '@/services/api';
import { couponsApi } from '@/services/api';
import { firestoreProgramsApi } from '@/services/firestorePrograms';
import { firestoreSchedulesApi } from '@/services/firestoreSchedules';
import { getAssociates, type Associate } from '@/services/firestoreAssociates';
import type { Program } from '@/types/program';
import type { ProgramSchedule } from '@/types/programSchedule';
import type { ProgramOffer } from '@/types/programOffer';
import type { AdminEnrollmentRequest } from '@/types/programEnrollment';

type PaymentMethod = 'cash' | 'upi' | 'card_manual';

interface Props {
  prefillName?: string;
  prefillEmail?: string;
  prefillPhone?: string;
  prefillLeadId?: string;
  onSuccess?: (enrollmentId: string, leadId?: string) => void;
  onCancel?: () => void;
}

export default function AdminEnrollmentForm({
  prefillName = '',
  prefillEmail = '',
  prefillPhone = '',
  prefillLeadId,
  onSuccess,
  onCancel,
}: Props) {
  const toast = useToast();
  const { activeRegion } = useRegion();
  const isIndia = activeRegion === 'india';
  const currencyLabel = isIndia ? 'INR' : 'USD';
  const currencySymbol = isIndia ? '₹' : '$';

  // Form state
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loadingPrograms, setLoadingPrograms] = useState(true);
  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [schedules, setSchedules] = useState<ProgramSchedule[]>([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [selectedScheduleId, setSelectedScheduleId] = useState('');

  const [customerName, setCustomerName] = useState(prefillName);
  const [customerEmail, setCustomerEmail] = useState(prefillEmail);
  const [customerPhone, setCustomerPhone] = useState(prefillPhone);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountDollars, setAmountDollars] = useState('');
  const [priceOverride, setPriceOverride] = useState(false);
  const [transactionRef, setTransactionRef] = useState('');

  const [couponCode, setCouponCode] = useState('');
  const [couponValidating, setCouponValidating] = useState(false);
  const [couponResult, setCouponResult] = useState<{ valid: boolean; discount: number; type: string; value: number } | null>(null);

  const [kitHandedOver, setKitHandedOver] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');

  // Care partner fields
  const [associates, setAssociates] = useState<Associate[]>([]);
  const [loadingAssociates, setLoadingAssociates] = useState(true);
  const [selectedCarePartnerId, setSelectedCarePartnerId] = useState('');

  // Partner fields
  const [includePartner, setIncludePartner] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [phoneErrors, setPhoneErrors] = useState<{ buyer?: string; partner?: string }>({});

  const [submitting, setSubmitting] = useState(false);

  // Idempotency key — generated once per form mount
  const idempotencyKey = useMemo(() => crypto.randomUUID(), []);

  // Selected program
  const selectedProgram = useMemo(
    () => programs.find((p) => p.id === selectedProgramId),
    [programs, selectedProgramId]
  );

  // Partner offer on selected program
  const partnerOffer: ProgramOffer | undefined = useMemo(
    () => selectedProgram?.offers?.find((o) => o.type === 'partner' && o.isActive),
    [selectedProgram]
  );

  // Care partner required for TYH/DYH/KYH
  const CARE_PARTNER_PROGRAMS = ['tyh', 'dyh', 'kyh'];
  const showCarePartner = CARE_PARTNER_PROGRAMS.includes(selectedProgram?.slug || '');

  // Load associates for care partner dropdown
  useEffect(() => {
    getAssociates()
      .then(setAssociates)
      .catch(() => toast.error('Failed to load care partners'))
      .finally(() => setLoadingAssociates(false));
  }, []);

  // Load programs (with fallback to global if India collection is empty)
  useEffect(() => {
    (async () => {
      try {
        const { programs: list } = await firestoreProgramsApi.list({ published: true });
        if (list.length > 0) {
          setPrograms(list);
        } else if (isIndia) {
          // India collection empty — fall back to global programs
          const { programs: globalList } = await firestoreProgramsApi.list({ published: true, region: 'global' });
          setPrograms(globalList);
        } else {
          setPrograms(list);
        }
      } catch {
        toast.error('Failed to load programs');
      } finally {
        setLoadingPrograms(false);
      }
    })();
  }, [activeRegion]);

  // Load schedules when program changes
  useEffect(() => {
    if (!selectedProgram) {
      setSchedules([]);
      setSelectedScheduleId('');
      return;
    }

    // Auto-fill price from program (if configured)
    // For India, program prices are in USD cents — don't auto-fill since admin enters INR manually
    if (selectedProgram.enrollmentConfig?.priceInCents && !isIndia) {
      const dollars = (selectedProgram.enrollmentConfig.priceInCents / 100).toFixed(2);
      setAmountDollars(dollars);
      setPriceOverride(false);
    } else {
      setAmountDollars('');
      setPriceOverride(true);
    }

    // Load schedules for any program that might have them
    if (selectedProgram.id) {
      setLoadingSchedules(true);
      firestoreSchedulesApi.getUpcoming(selectedProgram.id).then((s) => {
        setSchedules(s);
        setLoadingSchedules(false);
      }).catch(() => {
        setSchedules([]);
        setLoadingSchedules(false);
      });
    }

    // Reset partner if new program has no partner offer
    if (!selectedProgram.offers?.find((o) => o.type === 'partner' && o.isActive)) {
      setIncludePartner(false);
    }

    // Reset care partner when switching programs
    setSelectedCarePartnerId('');
  }, [selectedProgramId]);

  // Coupon validation
  const validateCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponValidating(true);
    setCouponResult(null);
    try {
      // programId tells the server this is a program enrollment, so store-only sale codes are refused here.
      const result = await couponsApi.validate(couponCode.trim().toUpperCase(), parseFloat(amountDollars) * 100 || 0, {
        programId: selectedProgramId || undefined,
      });
      setCouponResult(result);
      if (result.valid && !priceOverride) {
        // Apply discount
        const baseAmount = selectedProgram?.enrollmentConfig?.priceInCents || parseFloat(amountDollars) * 100;
        const discounted = (baseAmount - result.discount) / 100;
        setAmountDollars(Math.max(0, discounted).toFixed(2));
      }
    } catch {
      setCouponResult({ valid: false, discount: 0, type: '', value: 0 });
    } finally {
      setCouponValidating(false);
    }
  };

  const handleAmountChange = (val: string) => {
    setAmountDollars(val);
    const basePrice = selectedProgram?.enrollmentConfig?.priceInCents;
    if (basePrice && Math.round(parseFloat(val) * 100) !== basePrice) {
      setPriceOverride(true);
    } else {
      setPriceOverride(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validations
    if (!selectedProgramId) return toast.error('Select a program');
    if (!customerName.trim()) return toast.error('Customer name is required');
    if (!customerEmail.trim() || !customerEmail.includes('@')) return toast.error('Valid email is required');
    if (!amountDollars || parseFloat(amountDollars) < 0) return toast.error('Valid amount is required');
    if ((paymentMethod === 'upi' || paymentMethod === 'card_manual') && !transactionRef.trim()) {
      return toast.error(paymentMethod === 'upi' ? 'UPI reference is required' : 'Card receipt number is required');
    }
    const buyerPhoneE164 = normalizeAppPhone(customerPhone);
    if (!buyerPhoneE164) {
      setPhoneErrors((p) => ({ ...p, buyer: 'Enter a valid US mobile number (10 digits, or +country code).' }));
      return toast.error('Valid customer phone is required');
    }
    if (showCarePartner && !selectedCarePartnerId) {
      return toast.error('Care partner is required for this program');
    }
    if (includePartner) {
      if (!partnerName.trim()) return toast.error('Partner name is required');
      if (!partnerEmail.trim() || !partnerEmail.includes('@')) return toast.error('Valid partner email is required');
      const partnerPhoneE164 = normalizeAppPhone(partnerPhone);
      if (!partnerPhoneE164) {
        setPhoneErrors((p) => ({ ...p, partner: 'Enter a valid US mobile number (10 digits, or +country code).' }));
        return toast.error('Valid partner phone is required');
      }
      if (partnerPhoneE164 === buyerPhoneE164) {
        setPhoneErrors((p) => ({ ...p, partner: 'Partner phone must be different from the customer phone.' }));
        return toast.error('Partner phone must differ from the customer phone');
      }
    }

    setSubmitting(true);
    try {
      const schedule = schedules.find((s) => s.id === selectedScheduleId);

      const request: AdminEnrollmentRequest = {
        programId: selectedProgramId,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim().toLowerCase(),
        customerPhone: customerPhone.trim(),
        paymentMethod,
        amountPaid: Math.round(parseFloat(amountDollars) * 100), // convert to smallest unit (cents or paise)
        currency: isIndia ? 'inr' : 'usd',
        priceOverride: priceOverride || undefined,
        couponCode: couponCode.trim().toUpperCase() || undefined,
        scheduleId: selectedScheduleId || undefined,
        kitHandedOver,
        adminNotes: adminNotes.trim() || undefined,
        transactionRef: transactionRef.trim() || undefined,
        leadId: prefillLeadId || undefined,
        carePartnerId: selectedCarePartnerId || undefined,
        idempotencyKey,
        ...(includePartner && partnerName.trim() && {
          partnerEnrollee: {
            name: partnerName.trim(),
            email: partnerEmail.trim().toLowerCase(),
            phone: partnerPhone.trim(),
            usePrimaryAddress: false,
          },
        }),
      };

      const result = await enrollmentApi.adminEnroll(request);
      toast.success('Enrollment created', result.message);
      onSuccess?.(result.enrollmentId, result.leadId);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create enrollment';
      toast.error('Enrollment failed', message);
    } finally {
      setSubmitting(false);
    }
  };

  const transactionRefLabel = paymentMethod === 'upi' ? 'UPI Reference' : paymentMethod === 'card_manual' ? 'Card Receipt #' : 'Receipt # (optional)';
  const transactionRefRequired = paymentMethod === 'upi' || paymentMethod === 'card_manual';

  if (loadingPrograms) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="w-6 h-6 animate-spin text-primary-600" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Program Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Program *
        </label>
        <select
          value={selectedProgramId}
          onChange={(e) => setSelectedProgramId(e.target.value)}
          className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          required
        >
          <option value="">Select a program...</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} {!isIndia && p.enrollmentConfig?.priceInCents ? `($${(p.enrollmentConfig.priceInCents / 100).toFixed(0)})` : ''}
            </option>
          ))}
        </select>
      </div>

      {/* Schedule Selection */}
      {selectedProgram && schedules.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Schedule (optional)
          </label>
          {loadingSchedules ? (
            <Loader className="w-4 h-4 animate-spin" />
          ) : (
            <select
              value={selectedScheduleId}
              onChange={(e) => setSelectedScheduleId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">No specific schedule</option>
              {schedules.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.startDate} - {s.endDate} {s.location ? `(${s.location})` : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Customer Info */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Customer Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Name *</label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              placeholder="Full name"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Email *</label>
            <input
              type="email"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              placeholder="email@example.com"
              required
            />
          </div>
        </div>
        <div>
          <label htmlFor="admin-enroll-phone" className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Phone (used to log in to the app) *</label>
          <input
            id="admin-enroll-phone"
            type="tel"
            required
            aria-invalid={!!phoneErrors.buyer}
            value={customerPhone}
            onChange={(e) => { setCustomerPhone(e.target.value); setPhoneErrors((p) => ({ ...p, buyer: undefined })); }}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="+1 (555) 000-0000"
          />
          {phoneErrors.buyer && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{phoneErrors.buyer}</p>}
        </div>
      </div>

      {/* Care Partner Selection (TYH/DYH/KYH only) */}
      {showCarePartner && (
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            <UserCheck className="w-3.5 h-3.5 inline mr-1" />
            Care Partner *
          </label>
          {loadingAssociates ? (
            <Loader className="w-4 h-4 animate-spin" />
          ) : (
            <select
              value={selectedCarePartnerId}
              onChange={(e) => setSelectedCarePartnerId(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              required
            >
              <option value="">Select a care partner...</option>
              {associates.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* Payment */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Payment</h3>

        {/* Payment Method */}
        <div className="flex gap-2">
          {([
            { value: 'cash' as const, label: 'Cash', icon: Banknote },
            { value: 'upi' as const, label: 'UPI', icon: Smartphone },
            { value: 'card_manual' as const, label: 'Card', icon: CreditCard },
          ]).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setPaymentMethod(value)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-sm font-medium transition-all ${
                paymentMethod === value
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300 ring-1 ring-primary-500'
                  : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:border-gray-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
              Amount ({currencyLabel}) *
              {priceOverride && (
                <span className="ml-2 text-amber-600 dark:text-amber-400 text-xs">(overridden)</span>
              )}
            </label>
            <div className="relative">
              {isIndia ? (
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-medium">₹</span>
              ) : (
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              )}
              <input
                type="number"
                step="0.01"
                min="0"
                value={amountDollars}
                onChange={(e) => handleAmountChange(e.target.value)}
                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-9 pr-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                placeholder="0.00"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
              {transactionRefLabel} {transactionRefRequired && '*'}
            </label>
            <input
              type="text"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              placeholder={paymentMethod === 'upi' ? 'UPI transaction ID' : paymentMethod === 'card_manual' ? 'Receipt number' : 'Receipt # (optional)'}
              required={transactionRefRequired}
            />
          </div>
        </div>
      </div>

      {/* Coupon */}
      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
          <Tag className="w-3.5 h-3.5 inline mr-1" />
          Coupon Code
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={couponCode}
            onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponResult(null); }}
            className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm uppercase focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            placeholder="COUPON CODE"
          />
          <button
            type="button"
            onClick={validateCoupon}
            disabled={!couponCode.trim() || couponValidating}
            className="px-4 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 disabled:opacity-50 transition-colors"
          >
            {couponValidating ? <Loader className="w-4 h-4 animate-spin" /> : 'Apply'}
          </button>
        </div>
        {couponResult && (
          <div className={`mt-1.5 flex items-center gap-1.5 text-xs ${couponResult.valid ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
            {couponResult.valid ? <CheckCircle className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
            {couponResult.valid
              ? `Valid: ${couponResult.type === 'percentage' ? `${couponResult.value}% off` : `${currencySymbol}${(couponResult.discount / 100).toFixed(2)} off`}${priceOverride ? ' (price overridden — coupon recorded for audit)' : ''}`
              : 'Invalid or expired coupon'
            }
          </div>
        )}
      </div>

      {/* Kit Handover */}
      <label className="flex items-center gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={kitHandedOver}
          onChange={(e) => setKitHandedOver(e.target.checked)}
          className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-primary-500"
        />
        <Package className="w-4 h-4 text-gray-500" />
        <span className="text-sm text-gray-700 dark:text-gray-300">Kit handed over at counter</span>
      </label>

      {/* Partner Offer */}
      {partnerOffer && (
        <div className="border border-purple-200 dark:border-purple-800 rounded-lg p-4 space-y-3 bg-purple-50 dark:bg-purple-900/10">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includePartner}
              onChange={(e) => setIncludePartner(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
            />
            <Users className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <span className="text-sm font-medium text-purple-700 dark:text-purple-300">
              {partnerOffer.title} ({partnerOffer.shortLabel})
            </span>
          </label>
          {includePartner && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <input
                type="text"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500"
                placeholder="Partner name *"
                required={includePartner}
              />
              <input
                type="email"
                value={partnerEmail}
                onChange={(e) => setPartnerEmail(e.target.value)}
                className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500"
                placeholder="Partner email *"
                required={includePartner}
              />
              <div>
                <input
                  type="tel"
                  value={partnerPhone}
                  onChange={(e) => { setPartnerPhone(e.target.value); setPhoneErrors((p) => ({ ...p, partner: undefined })); }}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-purple-500"
                  placeholder="Partner phone *"
                  aria-label="Partner phone"
                  aria-invalid={!!phoneErrors.partner}
                  required={includePartner}
                />
                {phoneErrors.partner && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{phoneErrors.partner}</p>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Notes */}
      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
          <FileText className="w-3.5 h-3.5 inline mr-1" />
          Admin Notes
        </label>
        <textarea
          value={adminNotes}
          onChange={(e) => setAdminNotes(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
          placeholder="Internal notes about this enrollment..."
        />
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || !selectedProgramId}
          className="flex-1 py-2.5 px-4 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              Creating Enrollment...
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4" />
              Create Enrollment
            </>
          )}
        </button>
      </div>
    </form>
  );
}
