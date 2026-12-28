import React, { useCallback, useEffect, useRef, useState } from "react";
import { Smartphone, Check, Loader2 } from "lucide-react";
import type { AttachState, ProgramEnrollment } from "@/types/programEnrollment";
import { maskAppPhone } from "@/utils/appPhone";
import { APP_STORE_URL, GOOGLE_PLAY_URL } from "@/constants/appStoreLinks";
import AppPhoneForm from "./AppPhoneForm";

interface Props {
  enrollment: ProgramEnrollment;
  /** Stripe session id or Razorpay order id from the URL. */
  paymentId: string;
  /** Re-reads the enrollment (existing firestoreEnrollmentsApi lookup). */
  refetch: () => Promise<ProgramEnrollment | null>;
  onUpdate: (e: ProgramEnrollment) => void;
  /** True when a Care Partner is assigned (changes the fallback copy). */
  hasCarePartner?: boolean;
}

type View = "setting_up" | "ready" | "finishing" | "test" | "none";

const FINAL: AttachState[] = ["done", "permanently_failed", "needs_review", "superseded", "skipped_staging"];

function viewOf(state: AttachState | undefined, fallbackReady: boolean, needsReview?: boolean): View {
  if (state === "done" && needsReview) return "ready"; // program is on the new account; only the old one needs a human
  if (!state) return fallbackReady ? "ready" : "none";
  if (state === "done") return "ready";
  if (state === "skipped_staging") return "test";
  if (state === "permanently_failed" || state === "needs_review" || state === "superseded") return "finishing";
  return "setting_up"; // pending, running, failed (still retrying)
}

const FAST_MS = 3000;
const SLOW_MS = 30000;
const FAST_WINDOW_MS = 3 * 60 * 1000;

export default function AppActivationCard({ enrollment, paymentId, refetch, onUpdate, hasCarePartner }: Props) {
  const buyerState = enrollment.attach?.buyer?.state;
  const partnerExpected = !!enrollment.hasPartnerOffer && !!(enrollment.partnerPhoneE164 || enrollment.attach?.partner || enrollment.partnerEnrollee);
  const partnerState = enrollment.attach?.partner?.state;

  const buyerView = viewOf(buyerState, !!enrollment.userAccountCreated, enrollment.attach?.buyer?.needsReview);
  const partnerView = partnerExpected ? viewOf(partnerState, false, enrollment.attach?.partner?.needsReview) : "none";

  const buyerFinal = !enrollment.attach ? true : !buyerState || FINAL.includes(buyerState);
  const partnerFinal = !partnerExpected || !partnerState || FINAL.includes(partnerState);
  const isFinal = buyerFinal && partnerFinal;

  const [editing, setEditing] = useState<"buyer" | "partner" | null>(null);
  const [override, setOverride] = useState<{ buyer?: string; partner?: string }>({});
  const [changed, setChanged] = useState<{ buyer?: boolean; partner?: boolean }>({});
  const [resumeTick, setResumeTick] = useState(0);

  // Keep latest callbacks without restarting the poller.
  const refetchRef = useRef(refetch);
  const onUpdateRef = useRef(onUpdate);
  refetchRef.current = refetch;
  onUpdateRef.current = onUpdate;

  // One poller: every 3 s for 3 min, then every 30 s. Stops on a final state or a hidden tab.
  useEffect(() => {
    if (isFinal) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const startedAt = Date.now();

    const clear = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };
    const schedule = () => {
      if (cancelled || document.hidden) return;
      const delay = Date.now() - startedAt < FAST_WINDOW_MS ? FAST_MS : SLOW_MS;
      timer = setTimeout(async () => {
        try {
          const fresh = await refetchRef.current();
          if (!cancelled && fresh) onUpdateRef.current(fresh);
        } catch {
          /* keep polling; next tick retries */
        }
        schedule();
      }, delay);
    };
    const onVisibility = () => {
      clear();
      if (!document.hidden) schedule();
    };

    document.addEventListener("visibilitychange", onVisibility);
    schedule();
    return () => {
      cancelled = true;
      clear();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isFinal, resumeTick]);

  const buyerPhone = override.buyer || maskAppPhone(enrollment.userPhoneE164);
  const partnerPhone = override.partner || maskAppPhone(enrollment.partnerPhoneE164);
  const WINDOW_MS = 24 * 60 * 60 * 1000;
  const canChange = (role: "buyer" | "partner") => {
    if (changed[role] || enrollment.appPhoneChanged?.[role]) return false;
    if (role === "buyer" && buyerState === "skipped_staging") return false;
    const startIso = role === "partner" ? enrollment.partnerDetailsSavedAt : enrollment.enrolledAt || enrollment.createdAt;
    const start = startIso ? Date.parse(startIso) : NaN;
    return Number.isNaN(start) || Date.now() - start < WINDOW_MS;
  };

  const handleSaved = async (role: "buyer" | "partner", masked: string) => {
    setOverride((o) => ({ ...o, [role]: masked }));
    setChanged((c) => ({ ...c, [role]: true }));
    setEditing(null);
    setResumeTick((t) => t + 1);
    try {
      const fresh = await refetchRef.current();
      if (fresh) onUpdateRef.current(fresh);
    } catch {
      /* poller picks it up */
    }
  };

  const careWho = hasCarePartner ? "your Care Partner" : "our team";
  const statusText = (v: View): React.ReactNode => {
    switch (v) {
      case "setting_up":
        return (
          <span className="inline-flex items-center gap-2 text-brand-textLight dark:text-dark-textLight">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Setting up your program…
          </span>
        );
      case "ready":
        return (
          <span className="inline-flex items-center gap-2 font-medium text-green-700 dark:text-green-400">
            <Check className="w-4 h-4" aria-hidden="true" /> Ready — log in now
          </span>
        );
      case "finishing":
        return (
          <span className="text-brand-text dark:text-dark-text">
            We're finishing your setup — {careWho} will text you shortly.
          </span>
        );
      case "test":
        return <span className="text-brand-textLight dark:text-dark-textLight">Test mode — not attached</span>;
      default:
        return null;
    }
  };

  const changeLink = (role: "buyer" | "partner", hasPhone: boolean) => {
    if (editing === role || !canChange(role)) return null;
    return (
      <button
        type="button"
        onClick={() => setEditing(role)}
        className="text-sm text-brand-primary hover:underline font-medium"
      >
        {hasPhone ? "Wrong number?" : "Add your mobile"}
      </button>
    );
  };

  return (
    <section
      aria-labelledby="app-activation-title"
      className="bg-white dark:bg-dark-bgTertiary border border-gray-200 dark:border-gray-700 rounded-2xl p-4 sm:p-6 mb-8 text-left"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 shrink-0 rounded-full bg-brand-primary/10 flex items-center justify-center">
          <Smartphone className="w-5 h-5 text-brand-primary" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="app-activation-title" className="text-lg font-semibold text-brand-text dark:text-dark-text">
            Your program is ready in the Lifeline app
          </h2>
          <div aria-live="polite" className="mt-1 text-sm min-h-[1.25rem]">
            {statusText(buyerView)}
          </div>
        </div>
      </div>

      <div className="mt-4 text-sm text-brand-text dark:text-dark-text">
        {buyerPhone ? (
          <p>
            Log in with <span className="font-semibold whitespace-nowrap">{buyerPhone}</span>{" "}
            {changeLink("buyer", true)}
          </p>
        ) : (
          <p>We don't have a mobile number for the app yet. {changeLink("buyer", false)}</p>
        )}
        {editing === "buyer" && (
          <AppPhoneForm
            enrollmentId={enrollment.id}
            sessionId={paymentId}
            role="buyer"
            otherPhoneE164={enrollment.partnerPhoneE164}
            onSaved={(m) => handleSaved("buyer", m)}
            onCancel={() => setEditing(null)}
          />
        )}

        {partnerExpected && partnerPhone && (
          <div className="mt-3">
            <p>
              Your partner logs in with <span className="font-semibold whitespace-nowrap">{partnerPhone}</span>{" "}
              {changeLink("partner", true)}
            </p>
            {partnerView !== "none" && partnerView !== "ready" && (
              <div aria-live="polite" className="mt-1 text-sm">
                {statusText(partnerView)}
              </div>
            )}
            {editing === "partner" && (
              <AppPhoneForm
                enrollmentId={enrollment.id}
                sessionId={paymentId}
                role="partner"
                otherPhoneE164={enrollment.userPhoneE164}
                onSaved={(m) => handleSaved("partner", m)}
                onCancel={() => setEditing(null)}
              />
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-col sm:flex-row gap-3">
        <a
          href={APP_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-sm font-semibold"
        >
          Download on the App Store
        </a>
        <a
          href={GOOGLE_PLAY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-sm font-semibold"
        >
          Get it on Google Play
        </a>
      </div>
      <p className="mt-3 text-xs text-brand-textLight dark:text-dark-textLight">
        App already open? Close and reopen it.
      </p>
    </section>
  );
}
