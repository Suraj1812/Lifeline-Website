import React from "react";
import { useLocation } from "react-router-dom";
import { isQuietPage } from "../../../utils/quietPages";
import { ProgramOffer } from "../../../types/programOffer";
import { Program } from "../../../types/program";
import { getActiveOffers, getPrimaryOffer } from "../../../utils/offerUtils";
import FloatingOfferBadge from "./FloatingOfferBadge";
import OfferBanner from "./OfferBanner";
import PricingOfferBadge from "./PricingOfferBadge";
import OfferHighlightSection from "./OfferHighlightSection";

interface ProgramOffersDisplayProps {
  program: Program;
  location?: "hero" | "pricing" | "cta" | "floating" | "secondary";
}

export default function ProgramOffersDisplay({
  program,
  location,
}: ProgramOffersDisplayProps) {
  const { pathname } = useLocation();
  const activeOffers = getActiveOffers(program.offers);
  const primaryOffer = getPrimaryOffer(program.offers);

  if (activeOffers.length === 0) return null;

  // Floating badge - show primary offer with floating badge enabled
  if (location === "floating") {
    // No floating chip on the DYH buy pages (utils/quietPages.ts); the offer band on the page stays.
    if (isQuietPage(pathname)) return null;
    const floatingOffer = activeOffers.find((o) => o.display.showFloatingBadge);
    if (!floatingOffer) return null;

    return (
      <FloatingOfferBadge
        offer={floatingOffer}
        position={floatingOffer.display.badgePosition}
      />
    );
  }

  // Hero/below hero banner
  if (location === "hero") {
    const bannerOffer = activeOffers.find(
      (o) => o.display.showBanner && o.display.bannerPosition === "below_hero"
    );
    if (!bannerOffer) return null;

    return (
      <OfferBanner
        offer={bannerOffer}
        programName={program.name}
        variant="primary"
      />
    );
  }

  // CTA/above CTA banner
  if (location === "cta") {
    const bannerOffer = activeOffers.find(
      (o) => o.display.showBanner && o.display.bannerPosition === "above_cta"
    );
    if (!bannerOffer) return null;

    return (
      <OfferBanner
        offer={bannerOffer}
        programName={program.name}
        variant="accent"
      />
    );
  }

  // Secondary location - show offers beyond the first one as highlight cards
  // This provides distribution across the page instead of stacking all in one place
  if (location === "secondary") {
    // Get offers that should be shown as banners but aren't the primary hero banner
    const secondaryOffers = activeOffers.slice(1).filter((o) => o.display.showBanner);
    if (secondaryOffers.length === 0) return null;

    return <OfferHighlightSection offers={secondaryOffers} title="Special Offers Available" />;
  }

  // Pricing section badges
  if (location === "pricing") {
    const pricingOffers = activeOffers.filter((o) => o.display.showInPricing);
    if (pricingOffers.length === 0) return null;

    // Get price in cents if available
    const priceInCents = program.enrollmentConfig?.priceInCents;

    return (
      <div className="space-y-4 mb-8">
        {pricingOffers.map((offer) => (
          <PricingOfferBadge
            key={offer.id}
            offer={offer}
            variant="card"
            originalPriceInCents={priceInCents}
          />
        ))}
      </div>
    );
  }

  return null;
}

// Export individual components for direct use
export { FloatingOfferBadge, OfferBanner, PricingOfferBadge };
