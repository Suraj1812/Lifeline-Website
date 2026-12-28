import React, { useState } from "react";
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from "framer-motion";
import { X, Users, Gift, Percent, Clock, Copy, Check } from "lucide-react";
import { ProgramOffer } from "../../../types/programOffer";
import { computeOfferState, formatTimeRemaining } from "../../../utils/offerUtils";
import Modal from "../../ui/Modal";

interface FloatingOfferBadgeProps {
  offer: ProgramOffer;
  position?: "top_right" | "bottom_right" | "bottom_left";
  onClick?: () => void;
}

const TYPE_ICONS = {
  partner: Users,
  free_kit: Gift,
  percentage_discount: Percent,
};

const TYPE_COLORS = {
  partner: {
    icon: "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400",
    badge: "bg-blue-600 text-white",
  },
  free_kit: {
    icon: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400",
    badge: "bg-emerald-600 text-white",
  },
  percentage_discount: {
    icon: "bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400",
    badge: "bg-amber-600 text-white",
  },
};

// All positions map to left side to avoid chatbot FAB overlap (bottom-right)
const POSITION_CLASSES = {
  top_right: "top-24 left-4",
  bottom_right: "bottom-6 left-4",
  bottom_left: "bottom-6 left-4",
};

export default function FloatingOfferBadge({
  offer,
  position = "bottom_left",
  onClick,
}: FloatingOfferBadgeProps) {
  const [isDismissed, setIsDismissed] = useState(() => {
    if (typeof window !== "undefined") {
      return sessionStorage.getItem(`offerBadgeDismissed_${offer.id}`) === "true";
    }
    return false;
  });
  const [isVisible, setIsVisible] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { scrollY } = useScroll();

  const state = computeOfferState(offer);

  useMotionValueEvent(scrollY, "change", (latest) => {
    if (latest > 400 && !isDismissed && state.isVisible) {
      setIsVisible(true);
    } else if (latest < 100) {
      setIsVisible(false);
    }
  });

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDismissed(true);
    sessionStorage.setItem(`offerBadgeDismissed_${offer.id}`, "true");
  };

  const handleClick = () => {
    if (onClick) {
      onClick();
      return;
    }
    setIsDialogOpen(true);
  };

  const handleCTAClick = () => {
    setIsDialogOpen(false);
    const targets = ["pricing", "cta", "enrollment", "enroll"];
    for (const id of targets) {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  };

  if (!state.isVisible || isDismissed) return null;

  const Icon = TYPE_ICONS[offer.type];
  const colors = TYPE_COLORS[offer.type];

  return (
    <>
      <AnimatePresence>
        {isVisible && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={`fixed ${POSITION_CLASSES[position]} z-40 max-w-[calc(100vw-6rem)]`}
          >
            <button
              onClick={handleClick}
              className="relative group flex items-center gap-3 pl-4 pr-5 py-3 bg-brand-primary hover:bg-brand-primaryDark text-white rounded-full shadow-lg transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="font-semibold text-sm truncate">
                  {offer.shortLabel || offer.title}
                </div>
                <div className="text-white/70 text-xs">
                  {state.timeRemaining
                    ? formatTimeRemaining(state.timeRemaining)
                    : state.spotsRemaining !== null
                    ? `${state.spotsRemaining} spots left`
                    : "View offer"}
                </div>
              </div>

              {/* Dismiss */}
              <span
                role="button"
                onClick={handleDismiss}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-white rounded-full shadow flex items-center justify-center text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={10} />
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <OfferDetailsDialog
        offer={offer}
        state={state}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onCTAClick={handleCTAClick}
        colors={colors}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Offer Details Dialog                                               */
/* ------------------------------------------------------------------ */

interface OfferDetailsDialogProps {
  offer: ProgramOffer;
  state: ReturnType<typeof computeOfferState>;
  isOpen: boolean;
  onClose: () => void;
  onCTAClick: () => void;
  colors: (typeof TYPE_COLORS)[keyof typeof TYPE_COLORS];
}

function OfferDetailsDialog({
  offer,
  state,
  isOpen,
  onClose,
  onCTAClick,
  colors,
}: OfferDetailsDialogProps) {
  const [copied, setCopied] = useState(false);
  const Icon = TYPE_ICONS[offer.type];

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm">
      <div className="space-y-5">
        {/* Header: Icon + Title + Badge */}
        <div className="flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-xl ${colors.icon} flex items-center justify-center flex-shrink-0`}
          >
            <Icon className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text">
                {offer.title}
              </h3>
              {offer.shortLabel && (
                <span
                  className={`px-2.5 py-0.5 ${colors.badge} text-xs font-bold rounded-full`}
                >
                  {offer.shortLabel}
                </span>
              )}
            </div>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight mt-1">
              {offer.description}
            </p>
          </div>
        </div>

        {/* Type-specific content */}
        {offer.type === "partner" && offer.partnerDetails && (
          <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-brand-primary flex items-center justify-center">
                <Users className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm font-medium text-brand-text dark:text-dark-text">
                You
              </span>
            </div>
            <span className="text-brand-secondary font-bold text-lg">+</span>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-brand-secondary flex items-center justify-center">
                <Users className="w-4 h-4 text-brand-text" />
              </div>
              <div>
                <span className="text-sm font-medium text-brand-text dark:text-dark-text">
                  {offer.partnerDetails.getDescription || "Partner"}
                </span>
                <span className="ml-2 text-sm font-bold text-green-600">
                  FREE
                </span>
              </div>
            </div>
          </div>
        )}

        {offer.type === "percentage_discount" && offer.discountPercentage && (
          <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
            <span className="text-2xl font-bold text-brand-primary">
              {offer.discountPercentage}% OFF
            </span>
            {offer.discountCode && (
              <button
                onClick={() => handleCopyCode(offer.discountCode!)}
                className="flex items-center gap-2 px-3 py-1.5 bg-brand-primaryLight dark:bg-brand-primary/10 rounded text-sm font-mono font-semibold text-brand-primary hover:opacity-80 transition-opacity"
              >
                {offer.discountCode}
                {copied ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        )}

        {offer.type === "free_kit" && (
          <div className="p-4 bg-gray-50 dark:bg-dark-bg rounded-xl">
            {offer.kitItems && offer.kitItems.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {offer.kitItems.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-10 h-10 rounded object-cover flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center flex-shrink-0">
                        <Gift className="w-5 h-5 text-emerald-600" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="text-sm font-medium text-brand-text dark:text-dark-text block truncate">
                        {item.name}
                      </span>
                      {item.description && (
                        <span className="text-xs text-brand-textLight dark:text-dark-textLight block truncate">
                          {item.description}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Gift className="w-5 h-5 text-emerald-600" />
                <span className="text-sm font-medium text-brand-text dark:text-dark-text">
                  Free items included with enrollment
                </span>
              </div>
            )}
          </div>
        )}

        {/* Urgency indicator */}
        {(state.timeRemaining ||
          (state.spotsRemaining !== null && state.spotsRemaining <= 10)) && (
          <div className="flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-brand-textLight dark:text-dark-textLight" />
            <span className="text-brand-textLight dark:text-dark-textLight">
              {state.timeRemaining
                ? `Ends in ${formatTimeRemaining(state.timeRemaining)}`
                : `Only ${state.spotsRemaining} spots left`}
            </span>
          </div>
        )}

        {/* CTA */}
        <button
          onClick={onCTAClick}
          className="w-full py-3 bg-brand-primary hover:bg-brand-primaryDark text-white font-semibold rounded-xl transition-colors"
        >
          View Pricing
        </button>
      </div>
    </Modal>
  );
}
