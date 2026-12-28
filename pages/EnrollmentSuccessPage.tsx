import React, { useEffect, useState, useRef } from "react";
import StaySuccess from "@/components/enrollment/StaySuccess";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CheckCircle,
  Download,
  Mail,
  ArrowRight,
  Loader2,
  AlertCircle,
  Smartphone,
  Package,
  Users,
  Check,
} from "lucide-react";
import { firestoreProgramsApi } from "../services/firestorePrograms";
import { firestoreEnrollmentsApi } from "../services/firestoreEnrollments";
import { enrollmentApi } from "../services/api";
import { Program } from "../types/program";
import { ProgramEnrollment, ShippingAddress } from "../types/programEnrollment";
import PhoneInput from "../components/ui/PhoneInput";
import { trackEnrollmentComplete } from "@/services/analytics";
import { trackProgramPurchase } from "@/services/analytics/metaPixel";
import { hasCheckoutMark, takeCheckoutMark } from "@/services/analytics/metaPurchaseMark";
import { identifyLead } from "@/services/journeyIdentity";
import { bufferEvent } from "@/services/journeyEventBuffer";
import HearAboutUsCard from "@/components/enrollment/HearAboutUsCard";
import AppActivationCard from "@/components/enrollment/AppActivationCard";

export default function EnrollmentSuccessPage() {
  const { programSlug } = useParams<{ programSlug: string }>();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const razorpayOrderId = searchParams.get("razorpay_order_id");

  const [program, setProgram] = useState<Program | null>(null);
  const [enrollment, setEnrollment] = useState<ProgramEnrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Complete Details Form State
  const [showDetailsForm, setShowDetailsForm] = useState(false);
  const [submittingDetails, setSubmittingDetails] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [detailsCompleted, setDetailsCompleted] = useState(false);

  // "Where did you hear about us?" — required-when-possible, cleared locally once answered/skipped.
  const [hearAboutUsLocalDone, setHearAboutUsLocalDone] = useState(false);

  // Shipping address state
  const [shippingAddress, setShippingAddress] = useState<ShippingAddress>({
    street: "",
    city: "",
    state: "",
    zipCode: "",
    country: "United States",
  });

  // Partner enrollee state
  const [partnerName, setPartnerName] = useState("");
  const [partnerEmail, setPartnerEmail] = useState("");
  const [partnerPhone, setPartnerPhone] = useState("");
  const [usePrimaryAddress, setUsePrimaryAddress] = useState(true);
  const [partnerShippingAddress, setPartnerShippingAddress] = useState<ShippingAddress>({
    street: "",
    city: "",
    state: "",
    zipCode: "",
    country: "United States",
  });

  // Track enrollment_complete event once
  const hasTrackedComplete = useRef(false);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollCountRef = useRef(0);
  const MAX_POLLS = 15; // Poll up to 15 times (30 seconds total)

  // Meta Purchase. Only in the browser that started this checkout (it holds the mark), and only once the record
  // says Stripe was paid. Reads on its own and never sets page state, so the partner and shipping form is never
  // overwritten. Staff opening this page from admin, or a buyer re-opening it, has no mark: nothing is sent.
  // The server sends the same Purchase with the same id (functions/src/meta/programPurchaseCapi.ts).
  useEffect(() => {
    if (!sessionId || !programSlug || !hasCheckoutMark(sessionId, Date.now())) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const startedAt = Date.now();
    // A read that hangs (a stalled database connection) must not stop the checks: each read gets 8 seconds.
    const READ_LIMIT_MS = 8000;
    const check = async () => {
      if (cancelled) return;
      try {
        const record = await Promise.race([
          firestoreEnrollmentsApi.getByStripeSession(sessionId),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), READ_LIMIT_MS)),
        ]);
        if (cancelled) return;
        if (record && record.status === "active" && record.stripePaymentStatus) {
          // A bank transfer still on its way ("unpaid") is sent by the server once Stripe says paid.
          if (takeCheckoutMark(sessionId, Date.now()) && record.stripePaymentStatus === "paid" && record.amountPaid > 0) {
            trackProgramPurchase({
              stripeSessionId: sessionId,
              programSlug: record.programSlug || programSlug,
              amountMinor: record.amountPaid,
              currency: record.currency,
            });
          }
          return;
        }
      } catch {
        // try again below
      }
      if (!cancelled && Date.now() - startedAt < 60_000) timer = setTimeout(check, 2000);
    };
    void check();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [sessionId, programSlug]);

  // Determine if details form is needed based on enrollment or program config
  const determineNeedsDetails = (
    enrollmentData: ProgramEnrollment | null,
    programData: Program | null
  ): boolean => {
    if (enrollmentData) {
      if (enrollmentData.detailsCompleted) return false;
      return !!(enrollmentData.hasPartnerOffer || enrollmentData.requiresShipping);
    }
    // Fallback: use program config when enrollment not found
    if (programData) {
      const hasActivePartnerOffer = programData.offers?.some(
        (o) => o.type === "partner" && o.isActive
      );
      return !!(programData.enrollmentConfig?.requiresShipping || hasActivePartnerOffer);
    }
    return false;
  };

  useEffect(() => {
    const fetchData = async () => {
      if (!programSlug) {
        setError("Program not found");
        setLoading(false);
        return;
      }

      try {
        // Fetch program
        const programData = await firestoreProgramsApi.getBySlug(programSlug);
        if (programData) {
          setProgram(programData);
        }

        // Fetch enrollment based on payment gateway
        const paymentId = razorpayOrderId || sessionId;
        if (paymentId) {
          let enrollmentData: ProgramEnrollment | null = null;
          if (razorpayOrderId) {
            enrollmentData = await firestoreEnrollmentsApi.getByRazorpayOrder(razorpayOrderId);
          } else if (sessionId) {
            enrollmentData = await firestoreEnrollmentsApi.getByStripeSession(sessionId);
          }

          if (enrollmentData) {
            setEnrollment(enrollmentData);

            // Pre-fill shipping country for India enrollments
            if (enrollmentData.isIndiaEnrollment) {
              setShippingAddress((prev) => ({ ...prev, country: "India" }));
              setPartnerShippingAddress((prev) => ({ ...prev, country: "India" }));
            }

            // Track enrollment_complete event once
            if (!hasTrackedComplete.current && programData) {
              hasTrackedComplete.current = true;
              trackEnrollmentComplete(
                programData.slug,
                enrollmentData.programId,
                programData.name,
                enrollmentData.stripeSessionId || enrollmentData.razorpayOrderId || paymentId,
                enrollmentData.amountPaid || 0
              );
              bufferEvent('checkout_completed', {
                metadata: {
                  programSlug: programData.slug,
                  programId: enrollmentData.programId,
                  programName: programData.name,
                  amount: enrollmentData.amountPaid || 0,
                  transactionId: enrollmentData.stripeSessionId || enrollmentData.razorpayOrderId || paymentId,
                },
              });
              bufferEvent('program_enrolled', {
                metadata: {
                  programSlug: programData.slug,
                  programId: enrollmentData.programId,
                  programName: programData.name,
                },
              });
            }

            // Link current session to lead identity for journey analytics
            if (enrollmentData.userEmail) {
              identifyLead(enrollmentData.userEmail).catch(() => {});
            }

            // Show details form based on enrollment data + program config
            const needsDetails = determineNeedsDetails(enrollmentData, programData);
            setShowDetailsForm(needsDetails);
            setDetailsCompleted(!!enrollmentData.detailsCompleted);

            // If enrollment is pending, poll for status update from webhook
            if (enrollmentData.status === "pending") {
              startPolling(paymentId, programData);
            }
          } else {
            // No enrollment found yet — start polling
            if (!razorpayOrderId) {
              // Stripe: enrollment may not exist yet (created by webhook), use program defaults as hint
              const needsDetails = determineNeedsDetails(null, programData);
              setShowDetailsForm(needsDetails);
            }
            // Razorpay: enrollment was created pre-payment, should exist — don't show form until loaded
            startPolling(paymentId, programData);
          }
        }
      } catch (err) {
        console.error("Error fetching data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [programSlug, sessionId, razorpayOrderId]);

  // Poll for enrollment updates (pending -> active, or enrollment appearing)
  const startPolling = (paymentId: string, programData: Program | null) => {
    if (pollIntervalRef.current) return; // Already polling

    // Determine which lookup to use based on which URL param is present
    const fetchEnrollment = async (): Promise<ProgramEnrollment | null> => {
      if (razorpayOrderId) {
        return await firestoreEnrollmentsApi.getByRazorpayOrder(razorpayOrderId);
      } else if (sessionId) {
        return await firestoreEnrollmentsApi.getByStripeSession(sessionId);
      }
      return null;
    };

    pollIntervalRef.current = setInterval(async () => {
      pollCountRef.current += 1;

      if (pollCountRef.current >= MAX_POLLS) {
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
        return;
      }

      try {
        const enrollmentData = await fetchEnrollment();
        if (enrollmentData) {
          setEnrollment(enrollmentData);

          // Pre-fill shipping country for India enrollments
          if (enrollmentData.isIndiaEnrollment) {
            setShippingAddress((prev) => prev.country === "United States" ? { ...prev, country: "India" } : prev);
            setPartnerShippingAddress((prev) => prev.country === "United States" ? { ...prev, country: "India" } : prev);
          }

          // Track enrollment_complete event once
          if (!hasTrackedComplete.current && programData) {
            hasTrackedComplete.current = true;
            trackEnrollmentComplete(
              programData.slug,
              enrollmentData.programId,
              programData.name,
              enrollmentData.stripeSessionId || enrollmentData.razorpayOrderId || paymentId,
              enrollmentData.amountPaid || 0
            );
            bufferEvent('checkout_completed', {
              metadata: {
                programSlug: programData.slug,
                programId: enrollmentData.programId,
                programName: programData.name,
                amount: enrollmentData.amountPaid || 0,
                transactionId: enrollmentData.stripeSessionId || enrollmentData.razorpayOrderId || paymentId,
              },
            });
            bufferEvent('program_enrolled', {
              metadata: {
                programSlug: programData.slug,
                programId: enrollmentData.programId,
                programName: programData.name,
              },
            });

            // Link current session to lead identity for journey analytics
            if (enrollmentData.userEmail) {
              identifyLead(enrollmentData.userEmail).catch(() => {});
            }
          }

          const needsDetails = determineNeedsDetails(enrollmentData, programData);
          setShowDetailsForm(needsDetails);
          setDetailsCompleted(!!enrollmentData.detailsCompleted);

          // Stop polling once enrollment is active
          if (enrollmentData.status === "active") {
            if (pollIntervalRef.current) {
              clearInterval(pollIntervalRef.current);
              pollIntervalRef.current = null;
            }
          }
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 2000); // Poll every 2 seconds
  };

  // Determine what fields to show - use enrollment data first, fall back to program config
  const requiresShipping = enrollment?.requiresShipping ?? program?.enrollmentConfig?.requiresShipping;
  const hasPartnerOffer = enrollment?.hasPartnerOffer ??
    program?.offers?.some((o) => o.type === "partner" && o.isActive);

  // "Where did you hear about us?" gating — shown only once the enrollment is confirmed and any
  // required details form is done. If the enrollment can't load (webhook slow) it stays hidden and
  // the gate lifts, so a paid customer is never trapped.
  const hearAboutUsAnswered = !!enrollment?.hearAboutUs;
  const canShowHearAboutUs = !!(
    enrollment?.id &&
    enrollment.userEmail &&
    enrollment.status !== "pending" &&
    (detailsCompleted || !showDetailsForm)
  );
  const mustAnswerHearAboutUs = canShowHearAboutUs && !hearAboutUsAnswered && !hearAboutUsLocalDone;

  // Handle details form submission
  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrollment) {
      setDetailsError("Your enrollment is still being processed. Please wait a moment and try again.");
      return;
    }

    // Validate shipping address if required
    if (requiresShipping) {
      if (!shippingAddress.street || !shippingAddress.city || !shippingAddress.state || !shippingAddress.zipCode) {
        setDetailsError("Please fill in all shipping address fields");
        return;
      }
    }

    // Validate partner fields if partner offer exists and any field is filled
    const hasAnyPartnerField = partnerName || partnerEmail || partnerPhone;
    if (hasPartnerOffer && hasAnyPartnerField) {
      if (!partnerName || !partnerEmail || !partnerPhone) {
        setDetailsError("Please fill in all partner details or leave them all empty");
        return;
      }
      // Validate emails are different
      if (partnerEmail.trim().toLowerCase() === enrollment.userEmail.toLowerCase()) {
        setDetailsError("Partner email must be different from your email");
        return;
      }
      // Validate partner shipping address if required and not using primary
      if (requiresShipping && !usePrimaryAddress) {
        if (!partnerShippingAddress.street || !partnerShippingAddress.city || !partnerShippingAddress.state || !partnerShippingAddress.zipCode) {
          setDetailsError("Please fill in all partner shipping address fields");
          return;
        }
      }
    }

    setSubmittingDetails(true);
    setDetailsError(null);

    try {
      const data: {
        sessionId?: string;
        razorpayOrderId?: string;
        shippingAddress?: ShippingAddress;
        partnerEnrollee?: {
          name: string;
          email: string;
          phone: string;
          shippingAddress?: ShippingAddress;
          usePrimaryAddress?: boolean;
        };
      } = {
        sessionId: sessionId || undefined,
        razorpayOrderId: razorpayOrderId || undefined,
      };

      if (requiresShipping) {
        data.shippingAddress = shippingAddress;
      }

      if (hasPartnerOffer && partnerEmail) {
        data.partnerEnrollee = {
          name: partnerName,
          email: partnerEmail.trim().toLowerCase(),
          phone: partnerPhone,
          usePrimaryAddress,
          shippingAddress: usePrimaryAddress ? undefined : partnerShippingAddress,
        };
      }

      await enrollmentApi.completeDetails(enrollment.id, data);

      setDetailsCompleted(true);
      setShowDetailsForm(false);

      // Update local enrollment state
      setEnrollment({
        ...enrollment,
        detailsCompleted: true,
        shippingAddress: requiresShipping ? shippingAddress : enrollment.shippingAddress,
        partnerEnrollee: partnerEmail ? {
          name: partnerName,
          email: partnerEmail,
          phone: partnerPhone,
          shippingAddress: usePrimaryAddress ? shippingAddress : partnerShippingAddress,
          usePrimaryAddress,
        } : enrollment.partnerEnrollee,
      });
    } catch (err: any) {
      console.error("Error completing details:", err);
      setDetailsError(err.message || "Failed to save details. Please try again.");
    } finally {
      setSubmittingDetails(false);
    }
  };

  // Skip the form
  const handleSkip = async () => {
    if (!enrollment) {
      setShowDetailsForm(false);
      return;
    }

    setSubmittingDetails(true);
    try {
      // Submit with minimal data to mark as completed
      await enrollmentApi.completeDetails(enrollment.id, {
        sessionId: sessionId || undefined,
        razorpayOrderId: razorpayOrderId || undefined,
      });

      setDetailsCompleted(true);
      setShowDetailsForm(false);
      setEnrollment({
        ...enrollment,
        detailsCompleted: true,
      });
    } catch (err: any) {
      console.error("Error skipping details:", err);
      // Don't show error for skip - just hide the form
      setShowDetailsForm(false);
    } finally {
      setSubmittingDetails(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-bg dark:bg-dark-bg flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-brand-bg dark:bg-dark-bg flex items-center justify-center px-4">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
            {error}
          </h1>
          <Link
            to="/programs"
            className="inline-flex items-center gap-2 text-brand-primary hover:underline mt-4"
          >
            View All Programs
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  // A residential stay has its own thank-you page (room reserved, balance, second guest).
  if (program?.enrollmentConfig?.stay) {
    return (
      <StaySuccess
        program={program}
        enrollment={enrollment}
        sessionId={sessionId}
        onGuestSaved={(guest) => {
          setDetailsCompleted(true);
          setShowDetailsForm(false);
          setEnrollment((current) => (current ? { ...current, detailsCompleted: true, partnerEnrollee: guest } : current));
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-24 pb-12 px-4 overflow-x-hidden">
      <div className="max-w-2xl mx-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-4 sm:p-6 md:p-8 shadow-lg text-center"
        >
          {/* Success Icon */}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6"
          >
            <CheckCircle className="w-10 h-10 text-green-500" />
          </motion.div>

          {/* Title */}
          <h1 className="text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
            You're Enrolled!
          </h1>
          <p className="text-brand-textLight dark:text-dark-textLight mb-8">
            Welcome to {program?.name || "the program"}. Your transformation journey begins now.
          </p>

          {/* App activation — first block, never behind the attribution survey */}
          {enrollment?.id && enrollment.status === "active" && (razorpayOrderId || sessionId) && (
            <AppActivationCard
              enrollment={enrollment}
              paymentId={(razorpayOrderId || sessionId) as string}
              refetch={() =>
                razorpayOrderId
                  ? firestoreEnrollmentsApi.getByRazorpayOrder(razorpayOrderId)
                  : firestoreEnrollmentsApi.getByStripeSession(sessionId as string)
              }
              onUpdate={setEnrollment}
              hasCarePartner={!!enrollment.assignedToAtEnrollment}
            />
          )}

          {/* Enrollment Details */}
          {enrollment && (
            <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-xl p-4 sm:p-6 mb-8 text-left">
              <h3 className="font-semibold text-brand-text dark:text-dark-text mb-4">
                Enrollment Details
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-brand-textLight dark:text-dark-textLight">
                    Program
                  </span>
                  <span className="font-medium text-brand-text dark:text-dark-text text-right min-w-0 break-all">
                    {program?.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-textLight dark:text-dark-textLight">
                    Email
                  </span>
                  <span className="font-medium text-brand-text dark:text-dark-text text-right min-w-0 break-all">
                    {enrollment.userEmail}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-brand-textLight dark:text-dark-textLight">
                    Enrollment Date
                  </span>
                  <span className="font-medium text-brand-text dark:text-dark-text text-right min-w-0 break-all">
                    {enrollment.enrolledAt
                      ? new Date(enrollment.enrolledAt).toLocaleDateString()
                      : new Date().toLocaleDateString()}
                  </span>
                </div>
                {enrollment.status === "pending" && (
                  <div className="flex justify-between">
                    <span className="text-brand-textLight dark:text-dark-textLight">
                      Status
                    </span>
                    <span className="font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Confirming payment...
                    </span>
                  </div>
                )}
                {enrollment.partnerEnrollee && (
                  <div className="flex justify-between">
                    <span className="text-brand-textLight dark:text-dark-textLight">
                      +1 Partner
                    </span>
                    <span className="font-medium text-brand-text dark:text-dark-text text-right min-w-0 break-all">
                      {enrollment.partnerEnrollee.name}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Complete Your Details Form - Two-Phase Enrollment */}
          {showDetailsForm && !detailsCompleted && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white dark:bg-dark-bgTertiary rounded-xl p-4 sm:p-6 mb-8 text-left border-2 border-brand-primary/30"
            >
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-brand-primary/20 rounded-full flex items-center justify-center">
                  <Package className="w-4 h-4 text-brand-primary" />
                </div>
                <h3 className="font-semibold text-brand-text dark:text-dark-text">
                  Complete Your Details
                </h3>
              </div>
              <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-6">
                {hasPartnerOffer && requiresShipping
                  ? "Please provide your shipping address and add your +1 partner to complete your enrollment."
                  : hasPartnerOffer
                  ? "Add your +1 partner so they can receive their welcome email and program access."
                  : "Please provide your shipping address so we can send your program materials."}
              </p>

              <form onSubmit={handleDetailsSubmit} className="space-y-6">
                {/* Shipping Address Section */}
                {requiresShipping && (
                  <div className="space-y-4 p-4 bg-gray-50 dark:bg-dark-bg rounded-xl border border-gray-200 dark:border-dark-border">
                    <div className="flex items-center gap-2 text-sm font-medium text-brand-text dark:text-dark-text">
                      <Package className="w-4 h-4 text-brand-primary flex-shrink-0" />
                      Shipping Address
                    </div>

                    <div>
                      <label
                        htmlFor="street"
                        className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                      >
                        Street Address *
                      </label>
                      <input
                        type="text"
                        id="street"
                        value={shippingAddress.street}
                        onChange={(e) =>
                          setShippingAddress((prev) => ({ ...prev, street: e.target.value }))
                        }
                        placeholder="123 Main St, Apt 4"
                        className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                                 bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                                 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="city"
                          className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                        >
                          City *
                        </label>
                        <input
                          type="text"
                          id="city"
                          value={shippingAddress.city}
                          onChange={(e) =>
                            setShippingAddress((prev) => ({ ...prev, city: e.target.value }))
                          }
                          placeholder="New York"
                          className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                                   bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="state"
                          className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                        >
                          State *
                        </label>
                        <input
                          type="text"
                          id="state"
                          value={shippingAddress.state}
                          onChange={(e) =>
                            setShippingAddress((prev) => ({ ...prev, state: e.target.value }))
                          }
                          placeholder="NY"
                          className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                                   bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="zipCode"
                          className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                        >
                          ZIP Code *
                        </label>
                        <input
                          type="text"
                          id="zipCode"
                          value={shippingAddress.zipCode}
                          onChange={(e) =>
                            setShippingAddress((prev) => ({ ...prev, zipCode: e.target.value }))
                          }
                          placeholder="10001"
                          className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                                   bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="country"
                          className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                        >
                          Country *
                        </label>
                        <input
                          type="text"
                          id="country"
                          value={shippingAddress.country}
                          onChange={(e) =>
                            setShippingAddress((prev) => ({ ...prev, country: e.target.value }))
                          }
                          className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                                   bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Partner Section */}
                {hasPartnerOffer && (
                  <div className="space-y-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-400">
                      <Users className="w-4 h-4 flex-shrink-0" />
                      +1 Partner Details
                    </div>
                    <p className="text-xs text-blue-600 dark:text-blue-400 -mt-2">
                      Add your partner's details so they can join the program with you at no extra cost!
                    </p>

                    <div>
                      <label
                        htmlFor="partnerName"
                        className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                      >
                        Full Name
                      </label>
                      <input
                        type="text"
                        id="partnerName"
                        value={partnerName}
                        onChange={(e) => setPartnerName(e.target.value)}
                        placeholder="Jane Doe"
                        className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                                 bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                                 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="partnerEmail"
                        className="block text-sm font-medium text-brand-text dark:text-dark-text mb-1"
                      >
                        Email Address
                      </label>
                      <input
                        type="email"
                        id="partnerEmail"
                        value={partnerEmail}
                        onChange={(e) => setPartnerEmail(e.target.value)}
                        placeholder="partner@example.com"
                        className="w-full px-4 py-3 border border-gray-300 dark:border-dark-border rounded-lg
                                 bg-white dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text
                                 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                      />
                      <p className="mt-1 text-xs text-brand-textLight dark:text-dark-textLight">
                        They'll receive their own welcome email and program details
                      </p>
                    </div>

                    <PhoneInput
                      value={partnerPhone}
                      onChange={setPartnerPhone}
                      label="Phone Number"
                      id="partnerPhone"
                    />

                    {/* One kit, single address — no separate partner shipping (business rule:
                        only one kit ships per enrollment, to the primary address above). */}
                    {requiresShipping && partnerEmail && (
                      <div className="pt-4 border-t border-blue-200 dark:border-blue-800">
                        <p className="text-sm font-medium text-brand-text dark:text-dark-text mb-1">
                          📦 One kit ships to your address above
                        </p>
                        <p className="text-xs text-brand-textLight dark:text-dark-textLight">
                          Only one program kit is delivered, to the single shipping address above.
                          Your +1 is enrolled digitally — they get their own welcome email and full
                          program access; a separate kit is not shipped.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Error message */}
                {detailsError && (
                  <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                    <p className="text-red-600 dark:text-red-400 text-sm">{detailsError}</p>
                  </div>
                )}

                {/* Submit Button */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <motion.button
                    type="submit"
                    disabled={submittingDetails || !enrollment}
                    whileHover={{ scale: (submittingDetails || !enrollment) ? 1 : 1.02 }}
                    whileTap={{ scale: (submittingDetails || !enrollment) ? 1 : 0.98 }}
                    className={`flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold
                      text-white shadow-lg transition-all
                      ${(submittingDetails || !enrollment) ? "bg-gray-400 cursor-not-allowed" : "bg-brand-primary hover:bg-brand-primaryDark"}`}
                  >
                    {submittingDetails ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Saving...
                      </>
                    ) : !enrollment ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Loading enrollment…
                      </>
                    ) : (
                      <>
                        <Check className="w-5 h-5" />
                        {requiresShipping ? "Save Address & Continue" : "Complete My Enrollment"}
                      </>
                    )}
                  </motion.button>
                  {/* Only allow skip if shipping is not required */}
                  {!requiresShipping && hasPartnerOffer && (
                    <button
                      type="button"
                      onClick={handleSkip}
                      disabled={submittingDetails}
                      className="px-6 py-3 text-brand-textLight dark:text-dark-textLight hover:text-brand-text dark:hover:text-dark-text transition-colors text-sm"
                    >
                      I'll add partner details later
                    </button>
                  )}
                </div>
                {/* Info message when shipping is required */}
                {requiresShipping && (
                  <p className="text-center text-xs text-brand-textLight dark:text-dark-textLight">
                    Shipping address is required to send your program materials
                  </p>
                )}
              </form>
            </motion.div>
          )}

          {/* Details Completed Confirmation */}
          {detailsCompleted && enrollment?.partnerEnrollee && (
            <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4 mb-8 border border-green-200 dark:border-green-800">
              <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">Partner Added Successfully!</span>
              </div>
              <p className="text-sm text-green-600 dark:text-green-400 mt-1 break-words">
                {enrollment.partnerEnrollee.name} ({enrollment.partnerEnrollee.email}) will receive their welcome email shortly.
              </p>
            </div>
          )}

          {/* Where did you hear about us? — required-when-possible, gates Next Steps below */}
          {mustAnswerHearAboutUs && enrollment && (
            <HearAboutUsCard
              kind="enrollment"
              id={enrollment.id}
              alreadyAnswered={hearAboutUsAnswered}
              onComplete={() => setHearAboutUsLocalDone(true)}
            />
          )}

          {/* Next Steps + actions — hidden until the attribution question is answered/cleared */}
          {!mustAnswerHearAboutUs && (
          <>
          {/* Next Steps */}
          <div className="space-y-4 mb-8">
            <h3 className="font-semibold text-brand-text dark:text-dark-text">
              Next Steps
            </h3>
            <div className="grid gap-4 text-left">
              <div className="flex items-start gap-4 p-4 bg-brand-primaryLight/30 dark:bg-brand-primary/10 rounded-xl">
                <div className="w-10 h-10 bg-brand-primary/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <Mail className="w-5 h-5 text-brand-primary" />
                </div>
                <div>
                  <h4 className="font-medium text-brand-text dark:text-dark-text">
                    Check Your Email
                  </h4>
                  <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                    We've sent your confirmation and access details to your email address.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 bg-brand-accent/10 dark:bg-brand-accent/10 rounded-xl">
                <div className="w-10 h-10 bg-brand-accent/20 rounded-full flex items-center justify-center flex-shrink-0">
                  <Smartphone className="w-5 h-5 text-brand-accent" />
                </div>
                <div>
                  <h4 className="font-medium text-brand-text dark:text-dark-text">
                    Download the App
                  </h4>
                  <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                    Get the Lifeline app to access your program content and track your progress.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-xl">
                <div className="w-10 h-10 bg-gray-200 dark:bg-dark-border rounded-full flex items-center justify-center flex-shrink-0">
                  <Download className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </div>
                <div>
                  <h4 className="font-medium text-brand-text dark:text-dark-text">
                    Access Your Content
                  </h4>
                  <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                    Log in to the app with your email to start your program immediately.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/app"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-full font-semibold hover:bg-brand-primaryDark transition-colors"
            >
              <Smartphone className="w-5 h-5" />
              Get the App
            </Link>
            <Link
              to="/programs"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gray-100 dark:bg-dark-bgTertiary text-brand-text dark:text-dark-text rounded-full font-semibold hover:bg-gray-200 dark:hover:bg-dark-border transition-colors"
            >
              Explore More Programs
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          </>
          )}
        </motion.div>

        {/* Support Section */}
        <div className="mt-8 text-center">
          <p className="text-sm text-brand-textLight dark:text-dark-textLight">
            Need help?{" "}
            <Link to="/contact" className="text-brand-primary hover:underline">
              Contact our support team
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
