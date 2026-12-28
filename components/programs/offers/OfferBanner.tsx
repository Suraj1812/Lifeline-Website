import React, { useState } from "react";
import { motion } from "framer-motion";
import { Users, Gift, Percent, Clock, Sparkles } from "lucide-react";
import { ProgramOffer } from "../../../types/programOffer";
import { computeOfferState } from "../../../utils/offerUtils";
import CountdownTimer from "./CountdownTimer";
import KitContents from "./KitContents";

interface OfferBannerProps {
  offer: ProgramOffer;
  programName?: string;
  variant?: "primary" | "accent" | "dark";
}

const TYPE_ICONS = {
  partner: Users,
  free_kit: Gift,
  percentage_discount: Percent,
};

export default function OfferBanner({
  offer,
  programName,
  variant = "primary",
}: OfferBannerProps) {
  const [kitExpanded, setKitExpanded] = useState(false);
  const state = computeOfferState(offer);

  if (!state.isVisible) return null;

  const Icon = TYPE_ICONS[offer.type];
  const hasKitItems = offer.kitItems && offer.kitItems.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="w-full bg-brand-primary"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          {/* Left: Offer Info */}
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center flex-shrink-0">
              <Icon className="w-5 h-5 text-white" />
            </div>

            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-white font-semibold text-lg">
                  {offer.title}
                </h3>
                {offer.shortLabel && (
                  <span className="px-2.5 py-0.5 bg-brand-secondary text-brand-text text-xs font-bold rounded-full">
                    {offer.shortLabel}
                  </span>
                )}
              </div>
              <p className="text-white/80 text-sm mt-0.5">
                {offer.description}
              </p>
            </div>
          </div>

          {/* Right: Type-specific content or countdown */}
          <div className="flex items-center gap-4 sm:gap-6">
            {/* Partner offer visualization */}
            {offer.type === "partner" && offer.partnerDetails && (
              <div className="flex items-center gap-2 text-white/90 text-sm">
                <span className="font-medium">You</span>
                <span className="text-brand-secondary font-bold">+</span>
                <span className="font-medium">{offer.partnerDetails.getDescription || "Partner"}</span>
                <span className="ml-1 text-brand-secondary font-bold">FREE</span>
              </div>
            )}

            {/* Discount display */}
            {offer.type === "percentage_discount" && offer.discountPercentage && (
              <div className="flex items-center gap-3">
                <span className="text-white font-bold text-2xl">
                  {offer.discountPercentage}% OFF
                </span>
                {offer.discountCode && (
                  <code className="px-3 py-1 bg-white/10 rounded text-white/90 text-sm font-mono">
                    {offer.discountCode}
                  </code>
                )}
              </div>
            )}

            {/* Kit contents toggle */}
            {offer.type === "free_kit" && offer.kitItems && offer.kitItems.length > 0 && (
              <button
                onClick={() => setKitExpanded(!kitExpanded)}
                className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/15 rounded-full text-white text-sm font-medium transition-colors"
              >
                <Gift className="w-4 h-4" />
                View {offer.kitItems.length} items
              </button>
            )}

            {/* Countdown or spots */}
            {state.timeRemaining && (
              <div className="flex items-center gap-2 text-white/90">
                <Clock className="w-4 h-4" />
                <CountdownTimer
                  targetDate={offer.rules.expiryDate!}
                  variant="inline"
                />
              </div>
            )}

            {state.spotsRemaining !== null && state.spotsRemaining <= 10 && (
              <span className="px-3 py-1.5 bg-white/10 rounded-full text-white text-sm font-medium">
                {state.spotsRemaining} spots left
              </span>
            )}
          </div>
        </div>

        {/* Expanded Kit Contents */}
        {offer.type === "free_kit" && kitExpanded && offer.kitItems && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mt-4 pt-4 border-t border-white/10"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {offer.kitItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-3 bg-white/5 rounded-lg"
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-10 h-10 rounded object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-white/10 flex items-center justify-center">
                      <Gift className="w-5 h-5 text-white/70" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{item.name}</p>
                    {item.description && (
                      <p className="text-white/60 text-xs truncate">{item.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
