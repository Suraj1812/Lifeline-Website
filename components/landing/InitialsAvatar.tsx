/**
 * InitialsAvatar — brand-colored circle with 1-2 letter initials.
 * Fallback: shows "?" for empty/unknown names.
 * Used in LandingTestimonials until real photos are supplied.
 */
import React from 'react';

/** Derive 1-2 uppercase initials from a name, with safe fallbacks. */
export function getInitials(name: string | undefined | null): string {
  if (!name) return '?';
  const words = name
    .trim()
    .split(/\s+/)
    .filter(w => /^[A-Za-z]/.test(w)); // ignore "•", numerics, etc.
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

interface InitialsAvatarProps {
  name: string | undefined | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<InitialsAvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-sm',
  md: 'h-12 w-12 text-base',
  lg: 'h-14 w-14 text-lg',
};

export const InitialsAvatar: React.FC<InitialsAvatarProps> = ({ name, size = 'md', className = '' }) => {
  const initials = getInitials(name);
  return (
    <div
      aria-hidden="true"
      className={`inline-flex flex-shrink-0 items-center justify-center rounded-full bg-brand-primaryLight font-serif font-semibold text-brand-primary dark:bg-dark-primaryLight ${SIZE_CLASSES[size]} ${className}`}
    >
      {initials}
    </div>
  );
};

export default InitialsAvatar;
