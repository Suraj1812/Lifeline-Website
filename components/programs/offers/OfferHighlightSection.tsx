import React from "react";
import { motion } from "framer-motion";
import { Users, Gift, Percent, Clock, Sparkles } from "lucide-react";
import { ProgramOffer } from "../../../types/programOffer";
import { computeOfferState, formatTimeRemaining } from "../../../utils/offerUtils";

interface OfferHighlightSectionProps {
  offers: ProgramOffer[];
  title?: string;
}

const TYPE_ICONS = {
  partner: Users,
  free_kit: Gift,
  percentage_discount: Percent,
};

const TYPE_COLORS = {
  partner: {
    bg: "bg-blue-50 dark:bg-blue-900/20",
    border: "border-blue-200 dark:border-blue-800",
    icon: "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400",
    badge: "bg-blue-600 text-white",
  },
  free_kit: {
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    border: "border-emerald-200 dark:border-emerald-800",
    icon: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400",
    badge: "bg-emerald-600 text-white",
  },
  percentage_discount: {
    bg: "bg-amber-50 dark:bg-amber-900/20",
    border: "border-amber-200 dark:border-amber-800",
    icon: "bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400",
    badge: "bg-amber-600 text-white",
  },
};

function OfferHighlightCard({ offer }: { offer: ProgramOffer }) {
  const state = computeOfferState(offer);
  if (!state.isVisible) return null;

  const Icon = TYPE_ICONS[offer.type];
  const colors = TYPE_COLORS[offer.type];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4 }}
      className={`relative ${colors.bg} ${colors.border} border rounded-2xl p-6 overflow-hidden`}
    >
      {/* Decorative element */}
      <div className="absolute top-0 right-0 w-32 h-32 -mr-8 -mt-8 opacity-10">
        <Sparkles className="w-full h-full" />
      </div>

      <div className="relative">
        {/* Header */}
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-xl ${colors.icon} flex items-center justify-center flex-shrink-0`}>
            <Icon className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text">
                {offer.title}
              </h3>
              {offer.shortLabel && (
                <span className={`px-2.5 py-0.5 ${colors.badge} text-xs font-bold rounded-full`}>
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
        <div className="mt-4">
          {/* Partner offer visualization */}
          {offer.type === "partner" && offer.partnerDetails && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4 bg-white dark:bg-dark-bg rounded-xl">
              <div className="flex min-w-0 items-center gap-2">
                <div className="w-8 h-8 shrink-0 rounded-full bg-brand-primary flex items-center justify-center">
                  <Users className="w-4 h-4 text-white" />
                </div>
                <span className="text-sm font-medium text-brand-text dark:text-dark-text">You</span>
              </div>
              <span className="text-brand-secondary font-bold text-lg">+</span>
              <div className="flex min-w-0 items-center gap-2">
                <div className="w-8 h-8 shrink-0 rounded-full bg-brand-secondary flex items-center justify-center">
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

          {/* Discount display */}
          {offer.type === "percentage_discount" && offer.discountPercentage && (
            <div className="flex items-center gap-4 p-4 bg-white dark:bg-dark-bg rounded-xl">
              <span className="text-2xl font-bold text-brand-primary">
                {offer.discountPercentage}% OFF
              </span>
              {offer.discountCode && (
                <code className="px-3 py-1.5 bg-brand-primaryLight dark:bg-brand-primary/10 rounded text-sm font-mono font-semibold text-brand-primary">
                  {offer.discountCode}
                </code>
              )}
            </div>
          )}

          {/* Free kit - simplified display when no items */}
          {offer.type === "free_kit" && (
            <div className="p-4 bg-white dark:bg-dark-bg rounded-xl">
              {offer.kitItems && offer.kitItems.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {offer.kitItems.slice(0, 3).map((item) => (
                    <div key={item.id} className="flex items-center gap-2">
                      {item.image ? (
                        <img src={item.image} alt={item.name} className="w-8 h-8 rounded object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                          <Gift className="w-4 h-4 text-emerald-600" />
                        </div>
                      )}
                      <span className="text-sm text-brand-text dark:text-dark-text truncate">{item.name}</span>
                    </div>
                  ))}
                  {offer.kitItems.length > 3 && (
                    <div className="flex items-center text-sm text-brand-textLight">
                      +{offer.kitItems.length - 3} more
                    </div>
                  )}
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
        </div>

        {/* Urgency indicators */}
        {(state.timeRemaining || (state.spotsRemaining !== null && state.spotsRemaining <= 10)) && (
          <div className="mt-4 flex items-center gap-2 text-sm">
            <Clock className="w-4 h-4 text-brand-textLight dark:text-dark-textLight" />
            <span className="text-brand-textLight dark:text-dark-textLight">
              {state.timeRemaining
                ? `Ends in ${formatTimeRemaining(state.timeRemaining)}`
                : `Only ${state.spotsRemaining} spots left`}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export default function OfferHighlightSection({
  offers,
  title = "Special Offers",
}: OfferHighlightSectionProps) {
  // Filter to only visible offers
  const visibleOffers = offers.filter((offer) => computeOfferState(offer).isVisible);

  if (visibleOffers.length === 0) return null;

  return (
    <section className="py-12 sm:py-16 bg-brand-bg dark:bg-dark-bg">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-secondary/20 rounded-full mb-4">
            <Sparkles className="w-4 h-4 text-brand-secondary" />
            <span className="text-sm font-medium text-brand-text dark:text-dark-text">
              Limited Time
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif text-brand-text dark:text-dark-text">
            {title}
          </h2>
        </div>

        {/* Offers grid */}
        <div className={`grid gap-6 ${visibleOffers.length === 1 ? 'max-w-lg mx-auto' : 'sm:grid-cols-2'}`}>
          {visibleOffers.map((offer) => (
            <OfferHighlightCard key={offer.id} offer={offer} />
          ))}
        </div>
      </div>
    </section>
  );
}
