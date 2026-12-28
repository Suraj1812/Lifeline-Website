import React from 'react';
import { Users, Gift, Percent } from 'lucide-react';
import { ProgramOffer } from '@/types/programOffer';
import { isOfferVisible, getUrgencyLevel } from '@/utils/offerUtils';

interface OfferBadgeProps {
  offer: ProgramOffer;
  className?: string;
}

/**
 * Displays a promotional badge for program offers
 * Only renders if the offer is visible and has showFloatingBadge enabled
 */
const OfferBadge: React.FC<OfferBadgeProps> = ({ offer, className = '' }) => {
  // Don't render if offer shouldn't be shown
  if (!isOfferVisible(offer) || !offer.display.showFloatingBadge) {
    return null;
  }

  const urgencyLevel = getUrgencyLevel(offer);

  // Get icon based on offer type
  const getIcon = () => {
    switch (offer.type) {
      case 'partner':
        return <Users size={12} />;
      case 'free_kit':
        return <Gift size={12} />;
      case 'percentage_discount':
        return <Percent size={12} />;
      default:
        return null;
    }
  };

  // Get color classes based on urgency level
  const getColorClasses = () => {
    switch (urgencyLevel) {
      case 'high':
        return 'bg-red-500 text-white animate-pulse';
      case 'medium':
        return 'bg-amber-500 text-white';
      default:
        return 'bg-brand-accent text-brand-text';
    }
  };

  const label = offer.shortLabel || offer.title;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-lg ${getColorClasses()} ${className}`}
    >
      {getIcon()}
      {label}
    </span>
  );
};

export default OfferBadge;
