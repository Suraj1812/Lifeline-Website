import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CreditCard,
  ArrowLeft,
  Check,
  Shield,
  Clock,
  Loader2,
  AlertCircle,
  Calendar,
  MapPin,
  Package,
  Users,
} from "lucide-react";
// Note: Package and Users are used for info notices
import { firestoreProgramsApi } from "../services/firestorePrograms";
import { firestoreSchedulesApi } from "../services/firestoreSchedules";
import { firestoreLeadsApi } from "../services/firestoreLeads";
import { enrollmentApi, userRewardsApi } from "../services/api";
import { suggestEmailCorrection } from "../services/emailTypoCheck";
import ReferralCodeBadge from "../components/enrollment/ReferralCodeBadge";
import StayEnroll from "@/components/enrollment/StayEnroll";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { Program } from "../types/program";
import { ProgramSchedule } from "../types/programSchedule";
import { ProgramOffer } from "../types/programOffer";
import PhoneInput from "../components/ui/PhoneInput";
import { trackBeginEnrollment, trackEnrollmentCouponApplied, trackEnrollmentPaymentInfoAdded } from "@/services/analytics";
import { trackProgramCheckoutStart } from "@/services/analytics/metaPixel";
import { getMetaMatchFields } from "@/services/analytics/metaMatch";
import { firstCheckoutStartInTab, safeSessionSet, saveCheckoutMark } from "@/services/analytics/metaPurchaseMark";
import { identifyLead } from "@/services/journeyIdentity";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { getOrCreateSessionId, captureUTMParams } from "@/services/journeySession";
import { getAttributionSnapshot, leadAttributionField } from "@/services/attributionSnapshot";
import { readInviteCode, clearInviteCode } from "@/utils/inviteCode";
import {
  isPointsCode,
  POINTS_SIGN_IN_MESSAGE,
  POINTS_NOT_USABLE_MESSAGE,
  TOO_MANY_CHECKS_MESSAGE,
  rememberPointsCode,
  takePendingPointsCode,
  saveEnrolDraft,
  takeEnrolDraft,
  signInPathFor,
  splitE164Phone,
} from "@/utils/pointsCode";
// Razorpay switched off 2026-12-03 (not used). Kept for reference only.
// import { checkCoupon, validateIndiaCoupon, createRazorpayOrder, verifyRazorpayPayment, loadRazorpayScript, openRazorpayCheckout } from "@/services/razorpay";
import { checkCoupon } from "@/services/razorpay";
import { initRecaptcha, sendOTP, verifyOTP, clearRecaptcha, linkPhoneToCurrentUser, getCurrentUser } from "@/services/phoneAuth";
import { useAutoSale } from "@/hooks/useAutoSale";
import { useSiteContent } from "@/contexts/SiteContentContext";
import { programSaleCents } from "@/utils/autoSale";
import { formatSaleDollars, programSalePrice } from "@/utils/programSale";
import { getShopperZone } from "@/utils/localDateWindow";
import { useHoldPage } from "@/hooks/usePageLoading";

function formatPrice(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

// Parse ISO date string to Date object in local timezone
function parseISODate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(dateStr: string): string {
  const date = parseISODate(dateStr);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export default function ProgramEnrollPage() {
  const { programSlug } = useParams<{ programSlug: string }>();
  const [searchParams] = useSearchParams();
  const scheduleId = searchParams.get('scheduleId');
  const cancelled = searchParams.get('cancelled');
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const toast = useToast();
  // The automatic sale (utils/autoSale.ts): its phase today, for the program price below.
  const { phase: salePhase } = useAutoSale();
  // Used after a sale-day price mismatch to load the sale settings again (see handleSubmit).
  const { invalidateCache, refetchSettings } = useSiteContent();

  const [program, setProgram] = useState<Program | null>(null);
  const [schedule, setSchedule] = useState<ProgramSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [submitting, setSubmitting] = useState(false);
  // A double tap must never open two Stripe checkouts: state updates too late, a ref does not.
  const submittingRef = useRef(false);
  // Shown under the button when Proceed to Checkout is pressed with email or phone missing.
  const [missingFieldsNotice, setMissingFieldsNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Shown above the checkout button when the server refused a sale-day price that changed,
  // or could not apply the referral reward.
  const [priceNotice, setPriceNotice] = useState<string | null>(null);
  const [availableSchedules, setAvailableSchedules] = useState<ProgramSchedule[]>([]);

  const isDYHProgram = program?.slug?.includes('dyh') || program?.slug?.includes('detox');

  // Form state - simplified for phase 1 (pre-payment)
  const [email, setEmail] = useState(user?.email || "");
  const [emailSuggestion, setEmailSuggestion] = useState<string | null>(null);
  const [name, setName] = useState(user?.displayName || "");
  const [phone, setPhone] = useState("");

  // Coupon state
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponResult, setCouponResult] = useState<{
    exists: boolean;
    requiresPhoneVerification?: boolean;
    region?: string;
    hasDiscount?: boolean;
    discountType?: 'percentage' | 'fixed';
    discountValue?: number;
    codeType?: string;
    cpAssociateId?: string;
    cpAssociateName?: string;
    referrerUserId?: string;
    referralMode?: 'tracking_only' | 'discount_on_next_enrollment';
    voucherDiscountPercentage?: number;
    masterOfferType?: string;
    hasPartnerOffer?: boolean;
    errorMessage?: string;
    amendments?: { removePartnerOffer: boolean; removeShipping: boolean };
  } | null>(null);

  // Voucher discovery + opt-in (logged-in users only)
  const [availableVoucher, setAvailableVoucher] = useState<{
    voucherId: string;
    discountPercentage: number;
    expiresAt: string | null;
  } | null>(null);
  const [applyVoucher, setApplyVoucher] = useState(true);  // default opted-in
  // Bumped to load the voucher again (after the server could not apply it at checkout).
  const [voucherReloadKey, setVoucherReloadKey] = useState(0);

  // Phone country code + digits (from PhoneInput onRawChange)
  const [phoneCountryCode, setPhoneCountryCode] = useState('');
  const [phoneDigits, setPhoneDigits] = useState('');

  // Phone OTP state
  const [showPhoneVerification, setShowPhoneVerification] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpAttempts, setOtpAttempts] = useState(0);

  // India pricing state
  const [indiaPricing, setIndiaPricing] = useState<{
    amountINRPaise: number;
    pricingSnapshot: {
      baseUsdCents: number;
      discountType: 'percentage' | 'fixed';
      discountValue: number;
      finalInrPaise: number;
      fxRate: number;
      computedAt: string;
    } | null;
    gateway: string;
  } | null>(null);
  const [razorpayLoading, setRazorpayLoading] = useState(false);

  // Coupon amendments — can strip partner offer and/or shipping
  const [couponAmendments, setCouponAmendments] = useState<{
    removePartnerOffer: boolean;
    removeShipping: boolean;
  } | null>(null);

  // CP / referral code info (from coupon validation)
  const [cpCodeInfo, setCpCodeInfo] = useState<{
    cpAssociateId: string;
    cpAssociateName: string;
    codeType: string;
    referrerUserId?: string;
    referralMode?: 'tracking_only' | 'discount_on_next_enrollment';
    voucherDiscountPercentage?: number;
    isReferralOnly?: boolean;
  } | null>(null);

  // Track active partner offer (full object for value display, boolean derived for metadata)
  const [activePartnerOffer, setActivePartnerOffer] = useState<ProgramOffer | null>(null);
  const hasActivePartnerOffer = !!activePartnerOffer;

  // Track begin_enrollment event once
  const hasTrackedEnrollment = useRef(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!programSlug) {
        setError("Program not found");
        setLoading(false);
        return;
      }

      try {
        const programData = await firestoreProgramsApi.getBySlug(programSlug);
        if (!programData) {
          setError("Program not found");
          setLoading(false);
          return;
        }

        const model = programData.enrollmentConfig?.model;
        // Allow both 'payment' and 'scheduled' models for enrollment
        if (model !== "payment" && model !== "scheduled") {
          // A program that is not sold online has its sign-up form on its own page. Batch cards
          // and chat links still point here, so the visitor goes to that form, not to a dead end.
          navigate(`/programs/${programData.slug || programSlug}`, {
            replace: true,
            state: { scrollToEnrollment: true },
          });
          return;
        }

        setProgram(programData);

        // Track begin_enrollment event
        if (!hasTrackedEnrollment.current) {
          hasTrackedEnrollment.current = true;
          trackBeginEnrollment(
            programData,
            scheduleId || undefined,
            programData.enrollmentConfig?.priceInCents
          );
          // Meta InitiateCheckout, once per tab (a cancel from Stripe reloads this page).
          if (firstCheckoutStartInTab(programData.slug)) {
            trackProgramCheckoutStart(programData.slug, programData.enrollmentConfig?.priceInCents);
          }
          bufferEvent('checkout_started', {
            metadata: {
              programSlug: programData.slug,
              programId: programData.id,
              programName: programData.name,
              amount: programData.enrollmentConfig?.priceInCents,
              scheduleId: scheduleId || undefined,
            },
          });
        }

        // Check for active partner offer
        const foundPartnerOffer = programData.offers?.find(
          (o) => o.type === 'partner' && o.isActive
        );
        setActivePartnerOffer(foundPartnerOffer || null);

        // Fetch schedule if scheduleId is provided
        if (scheduleId) {
          const scheduleData = await firestoreSchedulesApi.get(scheduleId);
          if (scheduleData) {
            setSchedule(scheduleData);
          }
        }

        // For DYH programs: fetch upcoming batches for user selection (if no specific schedule pre-selected)
        if ((programData.slug.includes('dyh') || programData.slug.includes('detox')) && !scheduleId) {
          try {
            // Query by slug first (what ScheduleForm saves), fall back to id
            const programIdentifier = programData.slug || programData.id;
            const schedules = await firestoreSchedulesApi.getUpcomingByProgram(programIdentifier, 10);
            const openSchedules = schedules.filter(s => (s.enrolledCount || 0) < (s.capacity || 999));
            setAvailableSchedules(openSchedules);
            // The program page promised "Next batch …": that batch is chosen; the buyer can still change it.
            if (openSchedules.length > 0) setSchedule((current) => current ?? openSchedules[0]);
          } catch (schedErr) {
            console.error('Failed to fetch DYH schedules:', schedErr);
          }
        }
      } catch (err) {
        console.error("Error fetching data:", err);
        setError("Failed to load program details");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [programSlug, scheduleId]);

  // Update form when user state changes
  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
    if (user?.displayName && !name) setName(user.displayName);
  }, [user]);

  // Handle cancelled checkout - update CRM lead immediately
  useEffect(() => {
    if (cancelled) {
      const storedEmail = sessionStorage.getItem('enrollment_email');
      const storedName = sessionStorage.getItem('enrollment_name');
      const storedProgram = sessionStorage.getItem('enrollment_program');

      // Parse primary name
      const nameParts = (storedName || '').trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      // Update primary lead
      if (storedEmail) {
        const utmParams = captureUTMParams();
        firestoreLeadsApi.createOrUpdate({
          ...leadAttributionField(), // G1b-1: where this person first came from (set once)
          firstName,
          lastName,
          email: storedEmail,
          source: 'program-enrollment',
          sourceDetail: storedProgram || '',
          stage: 'new',
          stageChangedAt: new Date().toISOString(),
          temperature: 'warm',
          score: 70,
          tags: ['source:program-enrollment', 'payment:dropped'],
          followUpCount: 0,
          ...utmParams,
        }).catch(console.error);
        sessionStorage.removeItem('enrollment_email');
        sessionStorage.removeItem('enrollment_name');
        sessionStorage.removeItem('enrollment_program');
      }
    }
  }, [cancelled]);

  // Init recaptcha when phone verification is shown
  useEffect(() => {
    if (showPhoneVerification) {
      // Small delay to ensure the DOM element is rendered
      const timer = setTimeout(() => {
        initRecaptcha('recaptcha-container');
      }, 100);
      return () => {
        clearTimeout(timer);
        clearRecaptcha();
      };
    }
    return () => clearRecaptcha();
  }, [showPhoneVerification]);

  // OTP cooldown timer
  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setTimeout(() => setOtpCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  // Reset OTP/coupon state when phone number changes
  useEffect(() => {
    if (showPhoneVerification || otpSent || otpVerified || indiaPricing) {
      setShowPhoneVerification(false);
      setOtpSent(false);
      setOtp('');
      setOtpVerified(false);
      setOtpError('');
      setCouponError('');
      setIndiaPricing(null);
      setCouponResult(null);
      setCouponAmendments(null);
      setCpCodeInfo(null);
    }
  }, [phoneCountryCode, phoneDigits]);

  // Voucher discovery — only for logged-in users (guests can't have vouchers)
  // Read-only query; does NOT reserve. Reservation happens at checkout time.
  useEffect(() => {
    if (!user?.uid || !program?.slug) {
      setAvailableVoucher(null);
      return;
    }
    let cancelled = false;
    userRewardsApi.findApplicable(program.slug)
      .then((res) => {
        if (cancelled) return;
        setAvailableVoucher(res.voucher);
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('[Enrollment] Voucher discovery failed:', err);
        setAvailableVoucher(null);
      });
    return () => { cancelled = true; };
  }, [user?.uid, program?.slug, voucherReloadKey]);

  // A points code (WP-…) needs its owner's sign-in: 'guest' = sign in, 'other' = switch account.
  const [pointsSignIn, setPointsSignIn] = useState<null | 'guest' | 'other'>(null);
  const enrolPath = typeof window !== 'undefined' ? window.location.pathname : '';

  // Keep the code and what the person typed for this tab, then send them to sign in.
  const keepForSignIn = () => {
    rememberPointsCode(couponCode.trim(), enrolPath);
    saveEnrolDraft(enrolPath, { name, email, phone, countryCode: phoneCountryCode, digits: phoneDigits });
  };

  const signInForPointsCode = async () => {
    keepForSignIn();
    if (user) {
      try { await signOut(); } catch { /* the sign-in page still opens */ }
    }
    navigate(signInPathFor(enrolPath));
  };

  const handleCouponCheck = async (fromInvite = false) => {
    if (!couponCode.trim()) return;
    setPointsSignIn(null);
    // A guest's points code can never pass the owner check: say how to use it, no server call.
    if (!fromInvite && !user && isPointsCode(couponCode)) {
      setCouponResult(null);
      setCpCodeInfo(null);
      setCouponError(POINTS_SIGN_IN_MESSAGE);
      setPointsSignIn('guest');
      return;
    }
    setCouponLoading(true);
    setCouponResult(null);
    setCouponError('');
    setCouponAmendments(null);
    setCpCodeInfo(null);
    setShowPhoneVerification(false);
    setIndiaPricing(null);
    setOtpVerified(false);

    try {
      const result = await checkCoupon(couponCode.trim(), 'program_enrollment', program?.id);
      // Invite link fill-in: an India code waits for the person's phone step,
      // and a code that no longer works is dropped without an error.
      if (fromInvite && result.exists && result.requiresPhoneVerification) return;
      if (fromInvite && !result.exists) {
        setCouponCode('');
        clearInviteCode();
        return;
      }
      setCouponResult(result);
      setCouponAmendments(result.amendments || null);

      // Signed in, but the points code is refused. The check never says why (owner, used or
      // expired), so the words are true for every case and depend only on the code's shape.
      if (!result.exists && user && isPointsCode(couponCode)) {
        setCouponError(POINTS_NOT_USABLE_MESSAGE);
        setPointsSignIn('other');
        return;
      }

      // Self-referral or other validation error → show clear message
      if (!result.exists && result.errorMessage) {
        setCouponError(result.errorMessage);
        return;
      }

      // GA4: enrollment_coupon_applied (taxonomy §3.4) — valid code accepted.
      if (result.exists && program) {
        const discountCents = result.discountCents || result.discountAmountCents || 0;
        trackEnrollmentCouponApplied(program.slug, couponCode.trim(), discountCents / 100);
      }

      // Store CP / referral code info when present
      // Public /check endpoint returns codeType + referralMode but not identity (privacy rule)
      // Full identity is resolved at checkout time via authenticated /resolve endpoint
      if (result.exists && (result.codeType === 'cp_code' || result.codeType === 'user_referral')) {
        setCpCodeInfo({
          cpAssociateId: result.cpAssociateId || '',
          cpAssociateName: result.cpAssociateName || '',
          codeType: result.codeType,
          referrerUserId: result.referrerUserId,
          referralMode: result.referralMode,
          voucherDiscountPercentage: result.voucherDiscountPercentage,
          isReferralOnly: result.isReferralOnly,
        });
      }

      if (result.exists && result.requiresPhoneVerification) {
        // Validate that the phone number entered above is +91
        if (!phoneDigits) {
          setCouponError('Please enter your phone number above first');
          return;
        }
        if (phoneCountryCode !== '+91') {
          setCouponResult({ exists: false });
          return;
        }
        setShowPhoneVerification(true);
      }
    } catch (err) {
      setCouponResult({ exists: false });
      // Over the check limit (HTTP 429): the code may be fine, so say so and keep it.
      if ((err as { status?: number } | null)?.status === 429) {
        setCouponError(TOO_MANY_CHECKS_MESSAGE);
      }
    } finally {
      setCouponLoading(false);
    }
  };

  // Invite link (atlifeline.org/invite/CODE): fill in the friend's saved code
  // once, then check it the same way the Apply button does.
  const inviteCheck = useRef<'idle' | 'pending' | 'done'>('idle');
  useEffect(() => {
    if (inviteCheck.current !== 'idle' || !program) return;
    inviteCheck.current = 'done';
    const saved = readInviteCode();
    if (!saved || couponCode.trim()) return; // never replace a code the person typed
    inviteCheck.current = 'pending';
    setCouponCode(saved);
  }, [program]);
  useEffect(() => {
    if (inviteCheck.current !== 'pending' || !couponCode) return;
    inviteCheck.current = 'done';
    handleCouponCheck(true);
  }, [couponCode]);

  // Back from sign-in: put back what the person typed, fill the phone from the sign-in when it
  // is empty, and apply the waiting points code once.
  const pointsReturn = useRef<'idle' | 'pending' | 'done'>('idle');
  useEffect(() => {
    if (pointsReturn.current !== 'idle' || !program || !user) return;
    pointsReturn.current = 'done';
    const draft = takeEnrolDraft(enrolPath);
    if (draft) {
      if (draft.name && !name) setName(draft.name);
      if (draft.email && !email) setEmail(draft.email);
      if (draft.phone && !phone) {
        setPhone(draft.phone);
        setPhoneCountryCode(draft.countryCode);
        setPhoneDigits(draft.digits);
      }
    }
    if (!draft?.phone && !phone && user.phoneNumber) {
      const split = splitE164Phone(user.phoneNumber);
      if (split) {
        setPhone(`${split.countryCode} ${split.digits}`);
        setPhoneCountryCode(split.countryCode);
        setPhoneDigits(split.digits);
      }
    }
    const pending = takePendingPointsCode(enrolPath);
    if (pending && !couponCode.trim()) {
      // The points code they typed wins over a saved invite code (one code per checkout),
      // and only one check runs.
      inviteCheck.current = 'done';
      pointsReturn.current = 'pending';
      setCouponCode(pending);
    }
  }, [program, user]);
  useEffect(() => {
    if (pointsReturn.current !== 'pending' || !couponCode) return;
    pointsReturn.current = 'done';
    handleCouponCheck(false);
  }, [couponCode]);

  // Razorpay switched off 2026-12-03 (not used). Kept for reference only.
  // India codes are refused by the server, so the phone step can never reach a price.
  const handleValidateCoupon = async () => {
    setOtpError('This code is no longer valid');
  };
  // const handleValidateCoupon = async () => {
  //   if (!program) return;
  //   try {
  //     // Force-refresh Firebase ID token to include phone_number claim after OTP verification
  //     const currentUser = getCurrentUser();
  //     if (currentUser) {
  //       await currentUser.getIdToken(true);
  //     }
  //     const result = await validateIndiaCoupon(couponCode.trim(), program.id, `+91${phoneDigits}`);
  //     if (result.amendments) setCouponAmendments(result.amendments);
  //     if (result.valid && typeof result.amountINRPaise === 'number' && !isNaN(result.amountINRPaise) && result.amountINRPaise > 0) {
  //       setIndiaPricing({
  //         amountINRPaise: result.amountINRPaise,
  //         pricingSnapshot: result.pricingSnapshot || null,
  //         gateway: result.gateway || 'razorpay',
  //       });
  //     } else {
  //       setOtpError(result.error || 'Coupon validation failed. Please try again or contact support.');
  //     }
  //   } catch (err: unknown) {
  //     const message = err instanceof Error ? err.message : 'Failed to validate coupon';
  //     setOtpError(message);
  //   }
  // };

  const handleSendOTP = async () => {
    if (otpAttempts >= 3) {
      setOtpError('Too many attempts. Please try again later.');
      return;
    }
    if (!phoneDigits || phoneDigits.length < 10) {
      setOtpError('Please enter a valid 10-digit Indian phone number');
      return;
    }
    setOtpLoading(true);
    setOtpError('');

    try {
      const currentUser = getCurrentUser();
      if (currentUser) {
        // Logged in — link phone to existing account
        try {
          await linkPhoneToCurrentUser(phoneDigits);
        } catch (e: unknown) {
          const firebaseError = e as { code?: string; message?: string };
          if (firebaseError.code === 'auth/credential-already-in-use') {
            setOtpError('This phone number is already linked to another account. Please sign out and use this phone number to sign in.');
            setOtpLoading(false);
            return;
          } else if (firebaseError.code === 'auth/provider-already-linked') {
            // Phone already linked — proceed (already verified)
            setOtpSent(true);
            setOtpVerified(true);
            await handleValidateCoupon();
            setOtpLoading(false);
            return;
          }
          throw e;
        }
      } else {
        // Guest — signInWithPhoneNumber creates new account
        await sendOTP(phoneDigits);
      }
      setOtpSent(true);
      setOtpCooldown(60);
      setOtpAttempts(a => a + 1);
    } catch (err: unknown) {
      setOtpError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      setOtpError('Please enter the 6-digit OTP');
      return;
    }
    setOtpLoading(true);
    setOtpError('');

    try {
      await verifyOTP(otp);
      setOtpVerified(true);
      // Now validate coupon with authenticated request
      await handleValidateCoupon();
    } catch (err: unknown) {
      const firebaseError = err as { code?: string; message?: string };
      if (firebaseError.code === 'auth/account-exists-with-different-credential') {
        // OTP was correct but phone belongs to an existing email/Google account.
        // The phone is verified — proceed with enrollment anyway.
        setOtpVerified(true);
        await handleValidateCoupon();
      } else {
        setOtpError(err instanceof Error ? err.message : 'Invalid OTP');
      }
    } finally {
      setOtpLoading(false);
    }
  };

  // Razorpay switched off 2026-12-03 (not used). Kept for reference only.
  // No Razorpay payment can start: the routes, webhook and keys are gone. Kept as a no-op only
  // because the unreachable India price block below still names it.
  const handleRazorpayPayment = async () => {};
  // const handleRazorpayPayment = async () => {
  //   if (!program || !indiaPricing) return;
  //   setRazorpayLoading(true);
//
  //   try {
  //     await loadRazorpayScript();
//
  //     const orderData = await createRazorpayOrder({
  //       programId: program.id,
  //       programSlug: program.slug,
  //       programName: program.name,
  //       couponCode: couponCode.trim(),
  //       scheduleId: schedule?.id,
  //       scheduleStartDate: schedule?.startDate,
  //       scheduleEndDate: schedule?.endDate,
  //       scheduleLocation: schedule?.location,
  //       isPartnerOffer: effectiveHasPartnerOffer,
  //       requiresShipping: effectiveRequiresShipping,
  //       userName: name,
  //       userEmail: email,
  //       userPhone: `+91${phoneDigits}`,
  //       journeySessionId: getOrCreateSessionId(),
  //     });
//
  //     const response = await openRazorpayCheckout({
  //       keyId: orderData.keyId,
  //       amountPaise: orderData.amountINRPaise,
  //       orderId: orderData.razorpayOrderId,
  //       programName: orderData.programName,
  //       userEmail: email,
  //       userPhone: `+91${phoneDigits}`,
  //       userName: name,
  //     });
//
  //     // Verify payment
  //     await verifyRazorpayPayment({
  //       razorpay_order_id: response.razorpay_order_id,
  //       razorpay_payment_id: response.razorpay_payment_id,
  //       razorpay_signature: response.razorpay_signature,
  //       enrollmentId: orderData.enrollmentId,
  //     });
//
  //     // Redirect to success page
  //     window.location.href = `/programs/${program.slug}/enroll/success?razorpay_order_id=${response.razorpay_order_id}`;
  //   } catch (err: unknown) {
  //     const errorMessage = err instanceof Error ? err.message : 'Please try again.';
  //     if (errorMessage === 'Payment cancelled by user') {
  //       toast.error('Payment Cancelled', 'You can try again when ready.');
  //     } else {
  //       toast.error('Payment Failed', errorMessage);
  //     }
  //   } finally {
  //     setRazorpayLoading(false);
  //   }
  // };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!program) return;
    if (!email || !phone) {
      setMissingFieldsNotice(!email && !phone
        ? "Please enter your email and phone number."
        : !email ? "Please enter your email." : "Please enter your phone number.");
      const missing = !email
        ? document.getElementById("email")
        : document.querySelector<HTMLInputElement>('form input[type="tel"]');
      missing?.focus();
      return;
    }
    setMissingFieldsNotice(null);

    // DYH programs require schedule selection
    if ((program.slug.includes('dyh') || program.slug.includes('detox')) && !schedule) {
      toast.error('Batch Required', 'Please select a program batch to continue.');
      return;
    }

    const config = program.enrollmentConfig;

    submittingRef.current = true;
    let redirecting = false;
    setSubmitting(true);
    setError(null);
    setPriceNotice(null);
    // Whether this request carries the sale price (read again in the catch below).
    const saleApplies = programSale !== null;

    try {
      if (!config?.priceInCents) {
        throw new Error("Program price not configured");
      }

      // Create/update CRM lead before checkout (basic info only - no address yet)
      const nameParts = name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      console.log('[Enrollment] Creating CRM lead for:', email.trim().toLowerCase());
      try {
        const utmParams = captureUTMParams();
        await firestoreLeadsApi.createOrUpdate({
          ...leadAttributionField(), // G1b-1: where this person first came from (set once)
          firstName,
          lastName,
          email: email.trim().toLowerCase(),
          phone,
          source: 'program-enrollment',
          sourceDetail: program.name,
          programInterest: program.id,
          pageUrl: window.location.href,
          stage: 'new',
          stageChangedAt: new Date().toISOString(),
          temperature: 'hot',
          score: 85,
          tags: effectiveHasPartnerOffer
            ? ['source:program-enrollment', `program:${program.id}`, 'payment:pending', 'partner-offer-pending']
            : ['source:program-enrollment', `program:${program.id}`, 'payment:pending'],
          followUpCount: 0,
          ...utmParams,
        });
        console.log('[Enrollment] CRM lead created successfully');
      } catch (crmErr) {
        console.error('[Enrollment] CRM lead creation failed:', crmErr);
      }

      // Link journey session to lead
      identifyLead(email.trim().toLowerCase()).catch(() => {});

      // Resolve CP/referral code identity before checkout (direct fetch, no auth needed)
      // CRITICAL: Always pass codeUsed as baseline — even if resolve fails, the webhook
      // can do server-side resolution from the code string in Stripe metadata
      let referralMetadata: Record<string, string | undefined> = {};
      if (couponCode.trim() && couponResult?.exists) {
        referralMetadata.codeUsed = couponCode.trim();
        if (cpCodeInfo) {
          referralMetadata.codeType = cpCodeInfo.codeType;
        }
      }
      if (cpCodeInfo && couponCode.trim()) {
        try {
          const resolveUrl = `${import.meta.env.VITE_API_URL || '/api'}/referrals/resolve`;
          console.log('[Enrollment] Resolving code via:', resolveUrl, 'for code:', couponCode.trim());
          const resolveResp = await fetch(resolveUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(import.meta.env.VITE_STAGING_MODE === 'true' ? { 'x-staging-mode': 'true' } : {}),
            },
            body: JSON.stringify({ code: couponCode.trim(), programSlug: program.slug }),
          });
          if (resolveResp.ok) {
            const resolved = await resolveResp.json();
            console.log('[Enrollment] Resolve result:', JSON.stringify(resolved));
            if (resolved?.valid && resolved.cpAssociateId) {
              referralMetadata = {
                codeUsed: couponCode.trim(),
                codeType: resolved.codeType,
                cpAssociateId: resolved.cpAssociateId,
                referrerUserId: resolved.referrerUserId,
              };
            }
          } else {
            console.error('[Enrollment] Resolve HTTP error:', resolveResp.status, resolveResp.statusText);
          }
        } catch (resolveErr) {
          console.error('[Enrollment] Resolve failed:', resolveErr);
        }
      }
      console.log('[Enrollment] Final referralMetadata:', JSON.stringify(referralMetadata));

      // GA4: enrollment_payment_info_added (taxonomy §3.4) — fires just before
      // the Stripe Checkout redirect. payment_type is set to 'stripe_checkout'
      // since the actual card/wallet selection happens on Stripe's hosted page.
      trackEnrollmentPaymentInfoAdded(
        program.slug,
        checkoutPriceCents,
        'stripe_checkout',
      );

      // Two-phase enrollment: only pass basic info + flags to checkout
      // Shipping address and partner details are collected post-payment
      const response = await enrollmentApi.createCheckoutSession({
        programId: program.id,
        programSlug: program.slug,
        programName: program.name,
        // On a sale day the server prices the line itself, so no Stripe price id.
        stripePriceId: programSale || totalDiscountCents > 0 ? undefined : config.stripePriceId,
        priceInCents: checkoutPriceCents,
        userEmail: email,
        userName: name,
        userPhone: phone,
        userId: user?.uid,
        // Include schedule info if available
        scheduleId: schedule?.id,
        scheduleStartDate: schedule?.startDate,
        scheduleEndDate: schedule?.endDate,
        scheduleLocation: schedule?.location,
        // Flags for post-payment form (details collected on success page)
        isPartnerOffer: effectiveHasPartnerOffer,
        requiresShipping: config.requiresShipping,
        successUrl: `${window.location.origin}/programs/${program.slug}/enroll/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${window.location.origin}/programs/${program.slug}/enroll?cancelled=true`,
        sessionId: getOrCreateSessionId(),
        attribution: getAttributionSnapshot(),
        // Meta Purchase matching and opt-out; the server decides "staff" itself.
        adMatch: getMetaMatchFields(),
        userTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        // The zone the server judges the sale date in (the same one the page used)
        ...(programSale ? { timeZone: getShopperZone() } : {}),
        // Referral / CP code metadata
        ...referralMetadata,
        // Voucher redemption (only if user opted in AND no coupon code in use)
        ...(voucherDiscountCents > 0 && availableVoucher && user?.uid
          ? {
              voucherIdRequested: availableVoucher.voucherId,
              voucherUserId: user.uid,
              voucherDiscountCents,
            }
          : {}),
      });

      // Store data for cancel tracking. Storage can throw (blocked cookies): the redirect never depends on it.
      safeSessionSet('enrollment_email', email.trim().toLowerCase());
      safeSessionSet('enrollment_name', name.trim());
      safeSessionSet('enrollment_program', program.name);
      // "This browser started this checkout": only then does the success page send the Meta Purchase.
      if (response.sessionId) saveCheckoutMark(response.sessionId, Date.now());

      // Redirect to Stripe Checkout
      if (response.url) {
        redirecting = true;
        window.location.href = response.url;
      }
    } catch (err: any) {
      console.error("Error creating checkout session:", err);
      if (
        saleApplies &&
        err?.status === 400 &&
        typeof err?.message === "string" &&
        err.message.startsWith("Price mismatch detected")
      ) {
        // The sale price no longer matches the server's (e.g. the request crossed midnight, or the
        // sale settings changed). Nothing was charged: load the sale settings (past their 5-minute
        // cache) and the program again, so the page shows the server's price before the shopper
        // tries again. Nothing retries by itself.
        setPriceNotice("Prices updated – please review and try again");
        invalidateCache("settings");
        // Load the referral reward again too, so a retry does not send a stale reward amount.
        setAvailableVoucher(null);
        setVoucherReloadKey((k) => k + 1);
        try {
          const [, freshProgram] = await Promise.all([
            refetchSettings(),
            firestoreProgramsApi.getBySlug(program.slug),
          ]);
          if (freshProgram) setProgram(freshProgram);
        } catch (refreshErr) {
          console.error("[Enrollment] reload after a price change failed:", refreshErr);
        }
      } else if (err?.status === 409 && err?.data?.voucherUnavailable === true) {
        // The server could not reserve the referral reward, so it cancelled that payment page
        // and nothing was charged. Say so here and keep the form. Load the reward again so the
        // price and the checkbox show what is still available. Nothing retries by itself.
        setPriceNotice(err.message);
        setAvailableVoucher(null);
        setVoucherReloadKey((k) => k + 1);
      } else {
        setError(err.message || "Failed to start checkout. Please try again.");
      }
    } finally {
      // While the browser leaves for Stripe the button stays busy, so a second tap cannot start a second checkout.
      if (!redirecting) {
        submittingRef.current = false;
        setSubmitting(false);
      }
    }
  };

  // Back from Stripe with the browser's back button restores this page as it was ("busy"): make it usable again.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      submittingRef.current = false;
      setSubmitting(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-bg dark:bg-dark-bg flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  if (error || !program) {
    return (
      <div className="min-h-screen bg-brand-bg dark:bg-dark-bg flex items-center justify-center px-4">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
            {error || "Something went wrong"}
          </h1>
          <Link
            to="/programs"
            className="inline-flex items-center gap-2 text-brand-primary hover:underline mt-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Programs
          </Link>
        </div>
      </div>
    );
  }

  // A residential stay has its own form (who is coming, how to pay). Nothing below runs for it.
  if (program.enrollmentConfig?.stay) {
    return <StayEnroll program={program} stay={program.enrollmentConfig.stay} requestedScheduleId={scheduleId} />;
  }

  const config = program.enrollmentConfig!;

  // Calculate coupon discount for non-India CP/referral codes
  const couponDiscountCents = (() => {
    if (!couponResult?.exists || !config.priceInCents || couponResult.requiresPhoneVerification) return 0;
    if (couponResult.hasDiscount && couponResult.discountValue) {
      if (couponResult.discountType === 'percentage') {
        return Math.round(config.priceInCents * (couponResult.discountValue / 100));
      } else {
        return Math.min(Math.round(couponResult.discountValue * 100), config.priceInCents);
      }
    }
    return 0;
  })();

  // Calculate voucher discount — only applies if user opted in AND no coupon code is being used
  // CP code takes precedence over voucher (per Open Risk #1).
  const voucherDiscountCents = (() => {
    if (!availableVoucher || !applyVoucher || !config.priceInCents) return 0;
    if (couponResult?.exists) return 0;  // CP code in use → voucher does not apply
    return Math.floor((config.priceInCents * availableVoucher.discountPercentage) / 100);
  })();

  const totalDiscountCents = couponDiscountCents + voucherDiscountCents;

  // The automatic sale (utils/programSale.ts, sale id bf2026). On 30 Nov a digital program other
  // than KYH costs programSaleCents(base, rate), as the server charges it (functions/src/api/payments.ts).
  // Best of the sale and the code, never both; a tie goes to the sale, as on the server. The referral
  // voucher comes off as before. Not in the India (Razorpay) flow, which the sale does not cover.
  const programSale = config.priceInCents && program.type === 'digital'
    && !(couponResult?.exists && couponResult?.requiresPhoneVerification)
    ? programSalePrice({ type: program.type, slug: program.slug, name: program.name, price: config.priceInCents / 100 }, salePhase)
    : null;
  const couponFinalCents = (config.priceInCents ?? 0) - couponDiscountCents;
  const saleFinalCents = programSale && config.priceInCents ? programSaleCents(config.priceInCents, programSale.rate) : null;
  const saleWins = saleFinalCents !== null && saleFinalCents <= couponFinalCents;
  // The price the checkout sends. Without the sale: base - coupon - voucher, as before.
  const checkoutPriceCents = (saleWins && saleFinalCents !== null ? saleFinalCents : couponFinalCents) - voucherDiscountCents;

  const price = config.priceInCents
    ? (programSale ? formatSaleDollars(checkoutPriceCents / 100) : formatPrice(config.priceInCents - totalDiscountCents))
    : program.price;

  // Effective values — coupon amendments can strip offers
  // Code-level partner offer from master offer (via CP/referral code)
  const codeHasPartnerOffer = couponResult?.hasPartnerOffer === true;
  const effectiveHasPartnerOffer = couponAmendments?.removePartnerOffer
    ? false
    : (hasActivePartnerOffer || codeHasPartnerOffer);

  // Synthesize partner offer object when it comes from code, not program
  const effectivePartnerOffer = activePartnerOffer || (codeHasPartnerOffer ? {
    type: 'partner' as const,
    isActive: true,
    title: '1+1 Partner Offer',
    shortLabel: '1+1 FREE',
    description: 'Bring a partner or friend for free!',
    partnerDetails: { buyQuantity: 1, getQuantity: 1, getDescription: 'for your partner or friend' },
  } as Partial<ProgramOffer> : null);

  const effectiveRequiresShipping = couponAmendments?.removeShipping ? false : !!config?.requiresShipping;

  // Partner offer value metrics — uses effective flags
  const totalPeople = effectiveHasPartnerOffer && effectivePartnerOffer
    ? (effectivePartnerOffer.partnerDetails?.buyQuantity || 1) + (effectivePartnerOffer.partnerDetails?.getQuantity || 0)
    : 1;
  // With a partner offer the box reads like the program page: $600 against the one-person old price, and
  // "Bring your partner free". No doubled "value", no % chip, no per-person split (owner, 20 Dec 2026).
  const showPartnerLine = !!(effectiveHasPartnerOffer && effectivePartnerOffer && totalPeople > 1);
  const originalPriceNum = program.originalPrice
    ? parseFloat(program.originalPrice.replace(/[^0-9.]/g, ''))
    : null;
  // Compute % off: compare actual price vs crossed-out value (not shown with a partner offer)
  const comparisonCents = originalPriceNum && !isNaN(originalPriceNum) ? originalPriceNum * 100 : null;
  const discountPercent = (!showPartnerLine && comparisonCents && config.priceInCents && comparisonCents > config.priceInCents)
    ? Math.round(((comparisonCents - config.priceInCents) / comparisonCents) * 100)
    : null;

  // True as soon as India coupon is recognized — before pricing loads
  // Razorpay switched off 2026-12-03 (not used). Kept for reference only.
  // const isIndiaFlow = couponResult?.exists && couponResult?.requiresPhoneVerification;
  // Always false: the server never answers requiresPhoneVerification any more, and pinning it here
  // guarantees the Stripe pay button (gated on !isIndiaFlow) can never be hidden.
  const isIndiaFlow = false as boolean;

  // India-specific left panel discount
  const indiaLeftPanelDiscount = indiaPricing?.pricingSnapshot ? (() => {
    const orig = Math.round(indiaPricing.pricingSnapshot.baseUsdCents * indiaPricing.pricingSnapshot.fxRate);
    return orig > indiaPricing.amountINRPaise
      ? Math.round(((orig - indiaPricing.amountINRPaise) / orig) * 100)
      : null;
  })() : null;

  return (
    <div className="enroll-page min-h-screen bg-brand-bg dark:bg-dark-bg pt-24 pb-12 px-4 overflow-x-hidden">
      <div className="max-w-4xl mx-auto">
        {/* Back Link */}
        <Link
          to={`/programs/${program.slug}`}
          className="inline-flex items-center gap-2 text-brand-textLight dark:text-dark-textLight hover:text-brand-primary mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to {program.name}
        </Link>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 md:gap-8">
          {/* Program Summary */}
          <div className="md:col-span-2 min-w-0">
            <div
              className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-4 sm:p-6 shadow-sm md:sticky md:top-8 overflow-hidden"
              style={{ top: 'calc(2rem + var(--promo-ticker-h, 0px))' }}
            >
              {program.heroImage && (
                <img
                  src={program.heroImage}
                  alt={program.name}
                  className="hidden sm:block w-full h-40 object-cover rounded-xl mb-4"
                />
              )}
              <h2 className="text-xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                {program.name}
              </h2>
              <p className="text-brand-textLight dark:text-dark-textLight text-sm mb-4">
                {program.tagline}
              </p>

              <div className="space-y-3 mb-6">
                {schedule && (
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center gap-2 text-sm text-blue-700 dark:text-blue-400 font-medium mb-1">
                      <Calendar className="w-4 h-4 flex-shrink-0" />
                      <span className="min-w-0">{formatDate(schedule.startDate)} – {formatDate(schedule.endDate)}</span>
                    </div>
                    {schedule.location && (
                      <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                        <MapPin className="w-4 h-4" />
                        <span>{schedule.location}</span>
                      </div>
                    )}
                  </div>
                )}
                {program.duration && (
                  <div className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
                    <Clock className="w-4 h-4" />
                    <span>{program.duration}</span>
                  </div>
                )}
              </div>

              <div className={`border-t pt-4 ${
                effectiveHasPartnerOffer && effectivePartnerOffer && totalPeople > 1
                  ? 'border-amber-300/60 dark:border-amber-600/30 mt-4 -mx-4 sm:-mx-6 px-4 sm:px-6 pb-4 border rounded-xl border-t bg-amber-50/30 dark:bg-amber-900/5'
                  : 'border-gray-200 dark:border-dark-border'
              }`}>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-brand-textLight dark:text-dark-textLight">
                    Program Fee
                  </span>
                  {indiaPricing ? (
                    <span className="text-2xl font-bold text-green-700 dark:text-green-300">
                      {'\u20B9'}{(indiaPricing.amountINRPaise / 100).toLocaleString('en-IN')}
                    </span>
                  ) : (
                    <span className="text-2xl font-bold text-brand-text dark:text-dark-text">
                      {price}
                    </span>
                  )}
                </div>
                {saleWins && programSale && config.priceInCents ? (
                  <div className="flex items-center justify-end gap-2 flex-wrap">
                    <p className="text-sm text-brand-textLight dark:text-dark-textLight line-through">
                      {formatPrice(config.priceInCents)}
                    </p>
                    <span className="text-xs font-semibold text-white bg-red-600 px-2 py-0.5 rounded-full">
                      {programSale.label}
                    </span>
                  </div>
                ) : program.originalPrice && (
                  <div className="flex items-center justify-end gap-2">
                    <p className="text-sm text-brand-textLight dark:text-dark-textLight line-through">
                      <span className="sr-only">Was </span>
                      {indiaPricing?.pricingSnapshot
                        ? `₹${(Math.round(indiaPricing.pricingSnapshot.baseUsdCents * indiaPricing.pricingSnapshot.fxRate) / 100).toLocaleString('en-IN')}`
                        : program.originalPrice}
                    </p>
                    {(indiaPricing ? indiaLeftPanelDiscount : discountPercent) && (
                      <span className="text-xs font-medium text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-900/30 px-1.5 py-0.5 rounded-full">
                        {indiaPricing ? indiaLeftPanelDiscount : discountPercent}% off
                      </span>
                    )}
                  </div>
                )}

                {/* Partner offer: the same words as the program page */}
                {showPartnerLine && (
                  <div className="border-t border-amber-200/50 dark:border-amber-700/20 mt-3 pt-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" aria-hidden="true" />
                      <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                        Bring your partner free
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Trust badges */}
              <div className="mt-6 pt-4 border-t border-gray-200 dark:border-dark-border">
                <div className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight mb-2">
                  <Shield className="w-4 h-4 text-green-500 flex-shrink-0" />
                  <span>Secure payment via Stripe</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
                  <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                  <span>Instant access after payment</span>
                </div>
              </div>
            </div>
          </div>

          {/* Enrollment Form */}
          <div className="md:col-span-3 min-w-0">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-4 sm:p-6 md:p-8 shadow-sm overflow-hidden"
            >
              <h1 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                Complete Your Enrollment
              </h1>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Name Field */}
                <div>
                  <label
                    htmlFor="name"
                    className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    type="text"
                    id="name"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="John Doe"
                    className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-brand-text dark:text-dark-text
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  />
                </div>

                {/* Email Field */}
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                  >
                    Email Address *
                  </label>
                  <input
                    type="email"
                    id="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setEmailSuggestion(null); }}
                    onBlur={(e) => setEmailSuggestion(suggestEmailCorrection(e.target.value))}
                    required
                    placeholder="you@example.com"
                    className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-brand-text dark:text-dark-text
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  />
                  {emailSuggestion ? (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                      Did you mean{' '}
                      <button
                        type="button"
                        onClick={() => { setEmail(emailSuggestion); setEmailSuggestion(null); }}
                        className="underline font-medium hover:text-amber-900"
                      >
                        {emailSuggestion}
                      </button>
                      ?
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-brand-textLight dark:text-dark-textLight">
                      We'll send your confirmation and access details here
                    </p>
                  )}
                </div>

                {/* Phone Field */}
                <PhoneInput
                  value={phone}
                  onChange={setPhone}
                  onRawChange={(code, digits) => {
                    setPhoneCountryCode(code);
                    setPhoneDigits(digits);
                  }}
                  required
                  label="Phone Number"
                  autoComplete="tel-national"
                />

                {/* Partner Offer Reminder (main callout is in price section) */}
                {effectiveHasPartnerOffer && effectivePartnerOffer && (
                  <p className="flex items-center gap-2 text-xs text-brand-textLight dark:text-dark-textLight">
                    <Users className="w-3.5 h-3.5 flex-shrink-0 text-amber-500" />
                    You'll add your partner's details after payment
                  </p>
                )}

                {/* DYH Schedule Picker */}
                {isDYHProgram && !scheduleId && (
                  <div className="space-y-3">
                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text">
                      Select Program Batch <span className="text-red-500">*</span>
                    </label>
                    {availableSchedules.length === 0 ? (
                      <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                        <p className="text-sm text-amber-800 dark:text-amber-200">
                          No upcoming batches available. Please check back later or contact us.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {availableSchedules.map((s) => {
                          const isSelected = schedule?.id === s.id;
                          const spotsLeft = (s.capacity || 999) - (s.enrolledCount || 0);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSchedule(s)}
                              className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
                                isSelected
                                  ? 'border-brand-primary bg-brand-primary/5 dark:bg-brand-primary/10'
                                  : 'border-gray-200 dark:border-gray-700 hover:border-brand-primary/50'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <Calendar className="w-5 h-5 text-brand-primary flex-shrink-0" />
                                  <div>
                                    <p className="font-medium text-brand-text dark:text-dark-text">
                                      {parseISODate(s.startDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                                      {s.endDate && ` — ${parseISODate(s.endDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`}
                                    </p>
                                    {s.location && (
                                      <p className="text-sm text-brand-muted dark:text-dark-muted flex items-center gap-1 mt-0.5">
                                        <MapPin className="w-3.5 h-3.5" /> {s.location}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className={`text-xs px-2 py-1 rounded-full ${
                                    spotsLeft <= 5
                                      ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                                      : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                                  }`}>
                                    {spotsLeft} {spotsLeft === 1 ? 'spot' : 'spots'} left
                                  </span>
                                  {isSelected && (
                                    <Check className="w-5 h-5 text-brand-primary" />
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Shipping Info Notice (if required) */}
                {effectiveRequiresShipping && (
                  <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-xl border border-gray-200 dark:border-dark-border">
                    <div className="flex items-center gap-2 text-sm font-medium text-brand-text dark:text-dark-text">
                      <Package className="w-4 h-4 text-brand-primary flex-shrink-0" />
                      Shipping Required
                    </div>
                    <p className="text-xs text-brand-textLight dark:text-dark-textLight mt-1">
                      We'll collect your shipping address after payment to send your program materials.
                    </p>
                  </div>
                )}

                {/* Coupon Code Input */}
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-brand-text dark:text-dark-text">
                    Coupon Code (optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value.toUpperCase());
                        setCouponResult(null);
                        setCouponError('');
                        setCouponAmendments(null);
                        setCpCodeInfo(null);
                        setShowPhoneVerification(false);
                        setIndiaPricing(null);
                        setOtpVerified(false);
                      }}
                      placeholder="Enter coupon code"
                      className="flex-1 px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                               bg-white dark:bg-dark-bgTertiary text-brand-text dark:text-dark-text
                               focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => handleCouponCheck()}
                      disabled={couponLoading || !couponCode.trim()}
                      className={`px-4 py-3 rounded-lg font-medium transition-all whitespace-nowrap
                        ${couponLoading || !couponCode.trim()
                          ? 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                          : 'bg-brand-primary text-white hover:bg-brand-primaryDark'
                        }`}
                    >
                      {couponLoading ? 'Checking...' : 'Apply'}
                    </button>
                  </div>
                  {couponResult && !couponResult.exists && !couponError && (
                    <p className="text-sm text-red-600 dark:text-red-400">Invalid or expired coupon code</p>
                  )}
                  {couponError && (
                    <p className="text-sm text-red-600 dark:text-red-400">
                      {couponError}
                      {pointsSignIn && (
                        <>
                          {' '}
                          <button type="button" onClick={() => { void signInForPointsCode(); }} className="font-medium underline">
                            {pointsSignIn === 'other' ? 'Switch account' : 'Sign in'}
                          </button>
                        </>
                      )}
                    </p>
                  )}
                  {couponResult?.exists && !couponResult.requiresPhoneVerification && cpCodeInfo && (
                    <ReferralCodeBadge
                      codeType={cpCodeInfo.codeType as "cp_code" | "user_referral"}
                      referralMode={cpCodeInfo.referralMode}
                      voucherDiscountPercentage={cpCodeInfo.voucherDiscountPercentage}
                      cpName={cpCodeInfo.cpAssociateName || undefined}
                      isReferralOnly={cpCodeInfo.isReferralOnly}
                      hasDiscount={couponResult.hasDiscount}
                      discountType={couponResult.discountType}
                      discountValue={couponResult.discountValue}
                    />
                  )}
                  {couponResult?.exists && !couponResult.requiresPhoneVerification && !cpCodeInfo && (
                    <p className="text-sm text-green-600 dark:text-green-400">Coupon applied</p>
                  )}
                  {saleWins && programSale && couponDiscountCents > 0 && (
                    <p className="text-sm font-medium text-brand-text dark:text-dark-text">
                      {programSale.label} already applied — no code needed
                    </p>
                  )}
                </div>

                {/* Referral voucher opt-in (logged-in users only, no coupon entered) */}
                {availableVoucher && !couponResult?.exists && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={applyVoucher}
                        onChange={(e) => setApplyVoucher(e.target.checked)}
                        className="mt-1 w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-sm text-emerald-800 dark:text-emerald-200">
                        Apply your <strong>{availableVoucher.discountPercentage}% off</strong> referral reward to this enrollment
                      </span>
                    </label>
                  </div>
                )}

                {/* Phone OTP Verification for India Coupons */}
                {showPhoneVerification && (
                  <div className="space-y-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-blue-800 dark:text-blue-200 font-medium">
                        Verifying +91 {phoneDigits}
                      </p>
                      {!otpSent && !otpVerified && (
                        <p className="text-xs text-blue-600 dark:text-blue-400">
                          Change number above to update
                        </p>
                      )}
                    </div>

                    {!otpVerified ? (
                      <>
                        {!otpSent ? (
                          <button
                            type="button"
                            onClick={handleSendOTP}
                            disabled={otpLoading}
                            className={`w-full px-4 py-3 rounded-lg font-medium transition-all
                              ${otpLoading
                                ? 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                                : 'bg-blue-600 text-white hover:bg-blue-700'
                              }`}
                          >
                            {otpLoading ? 'Sending...' : 'Send OTP'}
                          </button>
                        ) : (
                          <>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={otp}
                                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                placeholder="Enter 6-digit OTP"
                                maxLength={6}
                                className="flex-1 px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                                         bg-white dark:bg-dark-bgTertiary text-brand-text dark:text-dark-text
                                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                              />
                              <button
                                type="button"
                                onClick={handleVerifyOTP}
                                disabled={otpLoading || otp.length !== 6}
                                className={`px-4 py-3 rounded-lg font-medium transition-all whitespace-nowrap
                                  ${otpLoading || otp.length !== 6
                                    ? 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
                                    : 'bg-green-600 text-white hover:bg-green-700'
                                  }`}
                              >
                                {otpLoading ? 'Verifying...' : 'Verify'}
                              </button>
                            </div>

                            {otpCooldown <= 0 && otpAttempts < 3 && (
                              <button
                                type="button"
                                onClick={handleSendOTP}
                                className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300"
                              >
                                Resend OTP
                              </button>
                            )}
                            {otpCooldown > 0 && (
                              <p className="text-sm text-brand-textLight dark:text-dark-textLight">Resend OTP in {otpCooldown}s</p>
                            )}
                          </>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-green-600 dark:text-green-400 font-medium flex items-center gap-1.5">
                        <Check className="w-4 h-4" />
                        Phone verified successfully
                      </p>
                    )}

                    {otpError && <p className="text-sm text-red-600 dark:text-red-400">{otpError}</p>}
                    <div id="recaptcha-container" />
                  </div>
                )}

                {/* India pricing shimmer — visible between OTP verified and pricing loaded */}
                {isIndiaFlow && otpVerified && !indiaPricing && !otpError && (
                  <div className="p-4 rounded-lg border border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-900/10">
                    <div className="animate-pulse space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="h-3 w-24 bg-green-200 dark:bg-green-800 rounded mb-2" />
                          <div className="h-7 w-32 bg-green-200 dark:bg-green-800 rounded" />
                        </div>
                        <div className="h-11 w-48 bg-green-200 dark:bg-green-800 rounded-lg" />
                      </div>
                    </div>
                    <p className="text-xs text-green-700 dark:text-green-400 mt-2">Calculating your special India price...</p>
                  </div>
                )}

                {/* Razorpay switched off 2026-12-03: unreachable (indiaPricing is never set). Kept for reference only. */}
                {/* India Pricing Display */}
                {indiaPricing && (() => {
                  const snap = indiaPricing.pricingSnapshot;
                  const originalInrPaise = snap ? Math.round(snap.baseUsdCents * snap.fxRate) : null;
                  const indiaDiscount = originalInrPaise && originalInrPaise > indiaPricing.amountINRPaise
                    ? Math.round(((originalInrPaise - indiaPricing.amountINRPaise) / originalInrPaise) * 100)
                    : null;
                  return (
                  <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        {originalInrPaise && originalInrPaise > indiaPricing.amountINRPaise && (
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm text-green-800/60 dark:text-green-300/50 line-through">
                              {'\u20B9'}{(originalInrPaise / 100).toLocaleString('en-IN')}
                            </span>
                            {indiaDiscount && (
                              <span className="text-xs font-medium text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-900/30 px-1.5 py-0.5 rounded-full">
                                {indiaDiscount}% off
                              </span>
                            )}
                          </div>
                        )}
                        <p className="text-sm text-green-800 dark:text-green-200">Special India Price</p>
                        <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                          {'\u20B9'}{(indiaPricing.amountINRPaise / 100).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRazorpayPayment}
                        disabled={razorpayLoading}
                        className={`px-6 py-3 rounded-lg font-semibold transition-all
                          ${razorpayLoading
                            ? 'bg-gray-400 cursor-not-allowed text-white'
                            : 'bg-green-600 text-white hover:bg-green-700 shadow-lg'
                          }`}
                      >
                        {razorpayLoading ? (
                          <span className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Processing...
                          </span>
                        ) : (
                          `Pay ${'\u20B9'}${(indiaPricing.amountINRPaise / 100).toLocaleString('en-IN')} with Razorpay`
                        )}
                      </button>
                    </div>
                  </div>
                  );
                })()}

                {/* Error message */}
                {error && (
                  <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                    <p className="text-red-600 dark:text-red-400 text-sm">
                      {error}
                    </p>
                  </div>
                )}

                {/* A sale-day price that changed, or a referral reward that could not be applied (see handleSubmit) */}
                {priceNotice && (
                  <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
                    <p className="text-amber-800 dark:text-amber-300 text-sm">
                      {priceNotice}
                    </p>
                  </div>
                )}

                {/* Submit Button — hidden when India flow is active (Razorpay replaces Stripe) */}
                {!indiaPricing && !isIndiaFlow && (
                <motion.button
                  type="submit"
                  disabled={submitting}
                  whileHover={{ scale: submitting ? 1 : 1.02 }}
                  whileTap={{ scale: submitting ? 1 : 0.98 }}
                  className={`w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-semibold
                    text-white shadow-lg transition-all
                    ${
                      submitting
                        ? "bg-gray-400 cursor-not-allowed"
                        : "bg-brand-primary hover:bg-brand-primaryDark"
                    }`}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-5 h-5" />
                      Proceed to Checkout
                    </>
                  )}
                </motion.button>
                )}
                {missingFieldsNotice && (
                  <p role="alert" className="text-center text-sm font-medium text-red-600 dark:text-red-400">
                    {missingFieldsNotice}
                  </p>
                )}

                <p className="text-center text-xs text-brand-textLight dark:text-dark-textLight">
                  By enrolling, you agree to our{" "}
                  <Link to="/terms-of-use" className="underline hover:text-brand-primary">
                    Terms of Service
                  </Link>{" "}
                  and{" "}
                  <Link to="/privacy-policy" className="underline hover:text-brand-primary">
                    Privacy Policy
                  </Link>
                </p>
              </form>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
