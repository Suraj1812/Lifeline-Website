import React from 'react';
import { motion } from 'framer-motion';
import { Building2, MapPin } from 'lucide-react';
import { premiumEase } from '../AnimatedText';

interface FacilityOnlyNoticeProps {
  variant: 'hero-badge' | 'program-inline';
}

const FacilityOnlyNotice: React.FC<FacilityOnlyNoticeProps> = ({ variant }) => {
  if (variant === 'hero-badge') {
    return (
      <p className="page-hero-note">
        <Building2 size={20} aria-hidden="true" />
        In-Person Program at Our Facility
      </p>
    );
  }

  // program-inline variant
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2, ease: premiumEase }}
      className="flex items-center gap-2.5 bg-white/10 rounded-xl px-4 py-3 mt-4"
    >
      <MapPin size={16} className="text-white/80 flex-shrink-0" />
      <span className="text-sm text-white/80">
        Available exclusively at our wellness facility
      </span>
      <span className="relative flex h-2 w-2 ml-auto">
        <span
          className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-white/60"
        />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-white/80" />
      </span>
    </motion.div>
  );
};

export default FacilityOnlyNotice;
