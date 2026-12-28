import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useHeroSlides } from '@/contexts/SiteContentContext';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useWorkshops } from '@/hooks/useWorkshops';
import { trackHomepageHeroCtaClicked, trackHomepageHeroSlideChanged } from '@/services/analytics';
import { bufferEvent } from '@/services/journeyEventBuffer';
import '@/styles/home.css';
import HeroSlideLayer from './HeroSlideLayer';
import HeroSlidePhoto from './HeroSlidePhoto';
import HeroWorkshopLine from './HeroWorkshopLine';
import { slidesToShow } from './heroSlideRules';
import { usePageOpen } from '@/hooks/usePageLoading';

const AUTOPLAY_MS = 10000;
const RESUME_AFTER_DOT_MS = 10000;

/** The top of the homepage: the slide's photo with the slide buttons at its foot, and its words on the calm dark side with the next workshop under them. */
export default function HeroCarousel() {
  const { slides: savedSlides } = useHeroSlides();
  const slides = useMemo(() => slidesToShow(savedSlides), [savedSlides]);
  const count = slides.length;
  const hasMany = count > 1;

  const [position, setPosition] = useState({ current: 0, previous: -1 });
  // The saved list can be shorter than the built-in one that was on screen.
  const current = position.current % count;
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isFirstPhotoSettled, setIsFirstPhotoSettled] = useState(false);
  const resumeTimer = useRef<number | undefined>(undefined);
  const isPageOpen = usePageOpen();

  const isPhone = useMediaQuery('(max-width: 767px)');
  const { live, upcoming } = useWorkshops();
  const workshop = live[0] ?? upcoming[0] ?? null;

  const show = useCallback((index: number, direction: 'prev' | 'next' | 'dot' | 'auto') => {
    trackHomepageHeroSlideChanged(index, direction);
    setPosition((now) => (now.current === index ? now : { current: index, previous: now.current }));
  }, []);

  /** Stops the slides. Also drops a waiting restart from an earlier dot click, so a pause stays a pause. */
  const pause = useCallback(() => {
    window.clearTimeout(resumeTimer.current);
    setIsAutoPlaying(false);
  }, []);

  const togglePlay = () => {
    if (isAutoPlaying) {
      pause();
    } else {
      window.clearTimeout(resumeTimer.current);
      setIsAutoPlaying(true);
    }
  };

  const goToDot = (index: number) => {
    pause();
    show(index, 'dot');
    resumeTimer.current = window.setTimeout(() => setIsAutoPlaying(true), RESUME_AFTER_DOT_MS);
  };

  const goPrevious = () => show((current - 1 + count) % count, 'prev');
  const goNext = () => show((current + 1) % count, 'next');

  useEffect(() => {
    if (!isPageOpen || !isAutoPlaying || !hasMany) return;
    const timer = window.setTimeout(() => show((current + 1) % count, 'auto'), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [isPageOpen, isAutoPlaying, hasMany, current, count, show]);

  useEffect(() => () => window.clearTimeout(resumeTimer.current), []);

  const handleCtaClick = (index: number, text: string, destination: string, isSecondary: boolean) => {
    trackHomepageHeroCtaClicked(text, destination, index, isSecondary);
    bufferEvent('cta_clicked', { metadata: { cta: 'home_hero', slide: index + 1, secondary: isSecondary, dest: destination } });
  };
  const handleWorkshopClick = (index: number, destination: string) => {
    bufferEvent('cta_clicked', { metadata: { cta: 'home_hero_workshop', slide: index + 1, dest: destination } });
  };

  return (
    <section id="home" className="hero" onClick={pause}>
      <div className="hero-photos">
        {/* Keyed by position: the built-in and the saved slides have different ids, and must not remount. */}
        {slides.map((slide, index) => (
          <HeroSlidePhoto
            key={index}
            slide={slide}
            index={index}
            isActive={index === current}
            isPrevious={index === position.previous}
            canLoadImage={index === 0 || isFirstPhotoSettled || !isPageOpen}
            onImageSettled={index === 0 ? () => setIsFirstPhotoSettled(true) : undefined}
          />
        ))}
      </div>

      <div className="hero-stack">
        {slides.map((slide, index) => (
          <HeroSlideLayer
            key={index}
            slide={slide}
            index={index}
            isActive={index === current}
            isPhone={isPhone}
            onCtaClick={(text, destination, isSecondary) => handleCtaClick(index, text, destination, isSecondary)}
          >
            {workshop && <HeroWorkshopLine workshop={workshop} onClick={(destination) => handleWorkshopClick(index, destination)} />}
          </HeroSlideLayer>
        ))}
      </div>

      {hasMany && (
        <div className="hero-controls">
          <button
            type="button"
            aria-label={isAutoPlaying ? 'Pause slideshow' : 'Play slideshow'}
            title={isAutoPlaying ? 'Pause slideshow' : 'Play slideshow'}
            onClick={(e) => { e.stopPropagation(); togglePlay(); }}
          >
            {isAutoPlaying ? <Pause size={17} /> : <Play size={17} />}
          </button>
          {slides.map((_, index) => (
            <button
              key={index}
              type="button"
              className="hero-dot"
              aria-label={`Show slide ${index + 1}`}
              aria-current={index === current}
              // Stops here: a click on the hero itself means "pause", a dot only pauses for a while.
              onClick={(e) => { e.stopPropagation(); goToDot(index); }}
            />
          ))}
          <button type="button" aria-label="Previous slide" onClick={goPrevious}><ChevronLeft size={21} /></button>
          <button type="button" aria-label="Next slide" onClick={goNext}><ChevronRight size={21} /></button>
        </div>
      )}
    </section>
  );
}
