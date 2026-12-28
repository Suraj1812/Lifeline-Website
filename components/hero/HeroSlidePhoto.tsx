import React from 'react';
import type { HeroSlideContent } from './heroSlideRules';

interface HeroSlidePhotoProps {
  slide: HeroSlideContent;
  index: number;
  isActive: boolean;
  isPrevious: boolean;
  /** False until the first photo is in, unless the loading screen is up: that one waits for all of them. */
  canLoadImage: boolean;
  onImageSettled?: () => void;
}

/** One hero photo. The next one fades in over the one that was there: never an empty moment. */
export default function HeroSlidePhoto({ slide, index, isActive, isPrevious, canLoadImage, onImageSettled }: HeroSlidePhotoProps) {
  if (!slide.image) return null;
  return (
    <div className="hero-photo" data-state={isActive ? 'on' : isPrevious ? 'before' : 'off'} aria-hidden={!isActive}>
      <img
        src={canLoadImage || isActive ? slide.image : undefined}
        alt={slide.title}
        fetchPriority={index === 0 ? 'high' : 'low'}
        onLoad={onImageSettled}
        onError={onImageSettled}
      />
    </div>
  );
}
