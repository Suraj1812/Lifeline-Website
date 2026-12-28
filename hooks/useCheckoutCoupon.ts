import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { couponsApi, type CouponValidateResult } from '@/services/api';
import { trackCheckoutCouponApplied, trackCheckoutErrorShown } from '@/services/analytics';
import { getShopperZone } from '@/utils/localDateWindow';
import { cartKeyOf, couponDiscountFor, eligibleSubtotal, type CouponLineItem } from '@/utils/couponMath';
import {
  isPointsCode,
  POINTS_SIGN_IN_MESSAGE,
  POINTS_WRONG_ACCOUNT_MESSAGE,
  rememberPointsCode,
  takePendingPointsCode,
} from '@/utils/pointsCode';

/**
 * The store checkout's code box: applying, removing and re-checking a code (Thanksgiving sale, plan F10).
 *
 * The server's discount is used for the cart it was checked against. When the cart changes afterwards
 * the discount is worked out here with the server's arithmetic (utils/couponMath.ts), without another
 * request; the order route checks the code again in any case.
 */

export const COUPON_INPUT_ID = 'checkout-coupon-code';
export const UNAPPLIED_CODE_MESSAGE = "Tap Apply to use your code, or clear it.";
/** Where a points code waits during sign-in (utils/pointsCode.ts). */
export const CHECKOUT_PATH = '/checkout';
/** The server's refusal when a points code belongs to someone else (functions api/coupons.ts). */
const OWNER_REFUSAL = 'This coupon is not valid';

export interface CheckoutCouponItem extends CouponLineItem {
  name: string;
}

export interface AppliedCoupon {
  code: string;
  type: string;
  value: number;
  /** The server's discount for the cart it was checked against (`cartKey`). */
  serverDiscount: number;
  cartKey: string;
  excludedProductIds: string[];
  codeCategory?: string;
}

export interface CpCodeInfo {
  cpAssociateId: string;
  cpAssociateName: string;
  codeType: string;
  referrerUserId?: string;
}

interface Options {
  /** One-time cart items only: subscriptions never take codes. */
  items: CheckoutCouponItem[];
  staffEntry: boolean;
  /** True for subscription carts: the box is shown disabled and no code is kept. */
  disabled: boolean;
  /** Whether someone is signed in: points codes work only for their signed-in owner. */
  signedIn: boolean;
}

function errorData(err: unknown): Record<string, unknown> {
  const data = (err as { data?: unknown } | null | undefined)?.data;
  return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
}

function messageOf(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

function toApplied(result: CouponValidateResult, cartKey: string): AppliedCoupon {
  return {
    code: result.code,
    type: result.type,
    value: result.value,
    serverDiscount: result.discount,
    cartKey,
    excludedProductIds: Array.isArray(result.excludedProductIds) ? result.excludedProductIds : [],
    codeCategory: result.codeCategory,
  };
}

function cpInfoOf(result: CouponValidateResult): CpCodeInfo | null {
  if (!result.cpAssociateId) return null;
  return {
    cpAssociateId: result.cpAssociateId,
    cpAssociateName: result.cpAssociateName || '',
    codeType: result.codeType || 'cp_code',
    referrerUserId: result.referrerUserId,
  };
}

export function useCheckoutCoupon({ items, staffEntry, disabled, signedIn }: Options) {
  const [input, setInputValue] = useState('');
  const [applied, setApplied] = useState<AppliedCoupon | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The customer's own unpaid order that already has the code, when `error` says so.
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [cpCodeInfo, setCpCodeInfo] = useState<CpCodeInfo | null>(null);
  // A points code needs sign-in (guest), or a different account (signed in as someone else).
  const [needsSignIn, setNeedsSignIn] = useState(false);
  // Only the latest check may change the box (a staff toggle can start one while another runs).
  const requestSeq = useRef(0);

  const cartKey = cartKeyOf(items);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const discount = useMemo(() => {
    if (!applied) return 0;
    if (applied.cartKey === cartKey) return applied.serverDiscount;
    const local = couponDiscountFor(applied.type, applied.value, eligibleSubtotal(items, applied.excludedProductIds));
    return local ?? applied.serverDiscount;
  }, [applied, cartKey, items]);

  // Subscriptions bill the full price every cycle, so a code is never kept on a subscription cart.
  useEffect(() => {
    if (!disabled) return;
    setApplied(null);
    setCpCodeInfo(null);
    setError(null);
  }, [disabled]);

  const check = useCallback(
    (code: string, isStaff: boolean) =>
      couponsApi.validate(code, subtotal, {
        timeZone: getShopperZone({ staffEntry: isStaff }),
        items: items.map(({ productId, price, quantity, bundleComponents }) =>
          bundleComponents?.length ? { productId, price, quantity, bundleComponents } : { productId, price, quantity }),
      }),
    [items, subtotal],
  );

  const refuse = (err: unknown, code: string) => {
    let message = messageOf(err, 'Invalid coupon code');
    // Same words for every WP- code, real or not, so nothing about the owner is revealed.
    const wrongAccount = isPointsCode(code) && message === OWNER_REFUSAL;
    if (wrongAccount) {
      message = POINTS_WRONG_ACCOUNT_MESSAGE;
      rememberPointsCode(code, CHECKOUT_PATH);
    }
    setNeedsSignIn(wrongAccount);
    const reason = errorData(err).reason;
    setError(message);
    const pending = errorData(err).pendingOrderId;
    setPendingOrderId(typeof pending === 'string' && pending !== '' ? pending : null);
    setApplied(null);
    setCpCodeInfo(null);
    trackCheckoutErrorShown(message, 'info', `coupon_refused${typeof reason === 'string' ? `_${reason}` : ''}`);
  };

  const applyCode = useCallback(async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code || disabled) return;
    // A guest's points code can never pass the owner check: say how to use it, and keep it
    // for this tab so it applies itself after sign-in. No server call.
    if (!signedIn && isPointsCode(code)) {
      requestSeq.current++;
      rememberPointsCode(code, CHECKOUT_PATH);
      setApplied(null);
      setCpCodeInfo(null);
      setPendingOrderId(null);
      setLoading(false);
      setError(POINTS_SIGN_IN_MESSAGE);
      setNeedsSignIn(true);
      trackCheckoutErrorShown(POINTS_SIGN_IN_MESSAGE, 'info', 'coupon_points_sign_in');
      return;
    }
    const seq = ++requestSeq.current;
    const requestKey = cartKey;
    setLoading(true);
    setError(null);
    setNeedsSignIn(false);
    setPendingOrderId(null);
    setCpCodeInfo(null);
    try {
      const result = await check(code, staffEntry);
      if (seq !== requestSeq.current) return;
      setApplied(toApplied(result, requestKey));
      setCpCodeInfo(cpInfoOf(result));
      trackCheckoutCouponApplied(result.code, result.discount);
      setInputValue('');
    } catch (err: unknown) {
      if (seq === requestSeq.current) refuse(err, code);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [disabled, cartKey, check, staffEntry, signedIn]);

  const apply = useCallback(() => applyCode(input), [applyCode, input]);

  // Back from sign-in with a points code waiting for this page: apply it once.
  const pendingTried = useRef(false);
  useEffect(() => {
    if (pendingTried.current || !signedIn || disabled || items.length === 0) return;
    pendingTried.current = true;
    const pending = takePendingPointsCode(CHECKOUT_PATH);
    if (pending) {
      setInputValue(pending);
      void applyCode(pending);
    }
  }, [signedIn, disabled, items.length, applyCode]);

  /** Checks the applied code again, e.g. after staff entry switches the zone to America/Chicago. */
  const recheck = useCallback(async (isStaff: boolean) => {
    if (!applied) return;
    const seq = ++requestSeq.current;
    const requestKey = cartKey;
    setLoading(true);
    setError(null);
    try {
      const result = await check(applied.code, isStaff);
      if (seq !== requestSeq.current) return;
      setApplied(toApplied(result, requestKey));
      setCpCodeInfo(cpInfoOf(result));
    } catch (err: unknown) {
      if (seq === requestSeq.current) refuse(err, applied.code);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [applied, cartKey, check]);

  const remove = useCallback(() => {
    requestSeq.current++;
    setApplied(null);
    setError(null);
    setNeedsSignIn(false);
    setCpCodeInfo(null);
    setLoading(false);
  }, []);

  /** The order route refused the code: drop it (the page explains why near the button). */
  const dropRefused = useCallback(() => {
    requestSeq.current++;
    setApplied(null);
    setCpCodeInfo(null);
    setError(null);
    setLoading(false);
  }, []);

  const setInput = useCallback((value: string) => {
    setInputValue(value.toUpperCase());
    setError(null);
    setNeedsSignIn(false);
  }, []);

  const flagUnapplied = useCallback(() => setError(UNAPPLIED_CODE_MESSAGE), []);

  const excludedNames = useMemo(() => {
    if (!applied || applied.excludedProductIds.length === 0) return [];
    const excluded = new Set(applied.excludedProductIds);
    return items.filter(item => excluded.has(item.productId)).map(item => item.name);
  }, [applied, items]);

  return {
    input,
    setInput,
    applied,
    discount,
    loading,
    error,
    pendingOrderId,
    cpCodeInfo,
    needsSignIn,
    excludedNames,
    hasUnappliedCode: !disabled && !applied && input.trim() !== '',
    apply,
    recheck,
    remove,
    dropRefused,
    flagUnapplied,
  };
}
