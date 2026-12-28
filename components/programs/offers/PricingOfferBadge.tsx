import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Gift, Percent, Clock, ChevronDown, Check } from "lucide-react";
import { ProgramOffer } from "../../../types/programOffer";
import { computeOfferState, applyDiscount, formatTimeRemaining } from "../../../utils/offerUtils";

interface PricingOfferBadgeProps {
  offer: ProgramOffer;
  variant?: "inline" | "card";
  originalPriceInCents?: number;
}

const TYPE_ICONS = {
  partner: Users,
  free_kit: Gift,
  percentage_discount: Percent,
};

export default function PricingOfferBadge({
  offer,
  variant = "inline",
  originalPriceInCents,
}: PricingOfferBadgeProps) {
  const [kitExpanded, setKitExpanded] = useState(false);
  const state = computeOfferState(offer);

  if (!state.isVisible) return null;

  const Icon = TYPE_ICONS[offer.type];
  const hasKitItems = offer.kitItems && offer.kitItems.length > 0;

  // Calculate discounted price if applicable
  const discountedPrice =
    offer.type === "percentage_discount" &&
    offer.discountPercentage &&
    originalPriceInCents
      ? applyDiscount(originalPriceInCents, offer.discountPercentage)
      : null;

  if (variant === "inline") {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-brand-primaryLight dark:bg-brand-primary/10 rounded-lg">
        <Icon className="w-4 h-4 text-brand-primary" />
        <span className="text-sm font-medium text-brand-primary">
          {offer.shortLabel || offer.title}
        </span>
      </div>
    );
  }

  // Card variant
  return (
    <div className="bg-brand-primaryLight dark:bg-brand-primary/10 border border-brand-primary/20 rounded-xl p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-brand-primary/10 flex items-center justify-center">
            <Icon className="w-5 h-5 text-brand-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-brand-text dark:text-dark-text">
                {offer.title}
              </h4>
              {offer.shortLabel && (
                <span className="px-2 py-0.5 bg-brand-secondary text-brand-text text-xs font-bold rounded">
                  {offer.shortLabel}
                </span>
              )}
            </div>
            <p className="text-sm text-brand-textLight dark:text-dark-textLight mt-0.5">
              {offer.description}
            </p>
          </div>
        </div>

        {/* Time/Spots indicator */}
        {(state.timeRemaining || (state.spotsRemaining !== null && state.spotsRemaining <= 10)) && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-dark-bg rounded-full text-xs font-medium text-brand-textLight dark:text-dark-textLight">
            <Clock className="w-3.5 h-3.5" />
            {state.timeRemaining
              ? formatTimeRemaining(state.timeRemaining)
              : `${state.spotsRemaining} left`}
          </div>
        )}
      </div>

      {/* Type-specific content */}
      <div className="mt-4">
        {/* Partner offer */}
        {offer.type === "partner" && offer.partnerDetails && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 bg-white dark:bg-dark-bg rounded-lg">
            <div className="flex min-w-0 items-center gap-3">
              <div className="w-9 h-9 shrink-0 rounded-full bg-brand-primary flex items-center justify-center">
                <Users className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm font-medium text-brand-text dark:text-dark-text">You</span>
            </div>
            <span className="text-brand-secondary font-bold text-lg">+</span>
            <div className="flex min-w-0 items-center gap-3">
              <div className="w-9 h-9 shrink-0 rounded-full bg-brand-secondary flex items-center justify-center">
                <Users className="w-4 h-4 text-brand-text" />
              </div>
              <div>
                <span className="text-sm font-medium text-brand-text dark:text-dark-text">
                  {offer.partnerDetails.getDescription || "Partner"}
                </span>
                <span className="ml-2 text-sm font-bold text-green-700 dark:text-green-300">FREE</span>
              </div>
            </div>
          </div>
        )}

        {/* Discount offer */}
        {offer.type === "percentage_discount" && offer.discountPercentage && (
          <div className="flex items-center justify-between p-4 bg-white dark:bg-dark-bg rounded-lg">
            <div className="flex items-center gap-3">
              <span className="text-2xl font-bold text-brand-primary">
                {offer.discountPercentage}% OFF
              </span>
              {offer.discountCode && (
                <code className="px-3 py-1.5 bg-brand-primaryLight dark:bg-brand-primary/10 rounded text-sm font-mono font-semibold text-brand-primary">
                  {offer.discountCode}
                </code>
              )}
            </div>
            {discountedPrice !== null && originalPriceInCents && (
              <div className="text-right">
                <div className="text-sm text-brand-textLight dark:text-dark-textLight line-through">
                  ${(originalPriceInCents / 100).toFixed(0)}
                </div>
                <div className="text-xl font-bold text-green-700 dark:text-green-300">
                  ${(discountedPrice / 100).toFixed(0)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Free kit */}
        {offer.type === "free_kit" && (
          <div>
            {hasKitItems ? (
              <>
                <button
                  onClick={() => setKitExpanded(!kitExpanded)}
                  className="w-full flex items-center justify-between p-4 bg-white dark:bg-dark-bg rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgSecondary transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Gift className="w-5 h-5 text-brand-primary" />
                    <span className="font-medium text-brand-text dark:text-dark-text">
                      Includes {offer.kitItems!.length} free item{offer.kitItems!.length > 1 ? "s" : ""}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 text-brand-textLight transition-transform ${
                      kitExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {kitExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-3 space-y-2">
                        {offer.kitItems!.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-3 p-3 bg-white dark:bg-dark-bg rounded-lg"
                          >
                            {item.image ? (
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-10 h-10 rounded object-cover"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded bg-brand-primaryLight dark:bg-brand-primary/10 flex items-center justify-center">
                                <Check className="w-5 h-5 text-brand-primary" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm text-brand-text dark:text-dark-text">
                                {item.name}
                              </p>
                              {item.description && (
                                <p className="text-xs text-brand-textLight dark:text-dark-textLight truncate">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            ) : (
              /* Simplified display when no kit items are defined */
              <div className="flex items-center gap-3 p-4 bg-white dark:bg-dark-bg rounded-lg">
                <Gift className="w-5 h-5 text-brand-primary" />
                <span className="font-medium text-brand-text dark:text-dark-text">
                  Free items included with enrollment
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
