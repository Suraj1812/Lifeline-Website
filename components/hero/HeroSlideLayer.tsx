import React from 'react';
import HeroButton from './HeroButton';
import { heroButtonHref, isAccentWord, type HeroSlideContent } from './heroSlideRules';

interface HeroSlideLayerProps {
  slide: HeroSlideContent;
  index: number;
  isActive: boolean;
  isPhone: boolean;
  onCtaClick: (text: string, destination: string, isSecondary: boolean) => void;
  /** The line under the buttons. Its place is kept free while it is not there. */
  children?: React.ReactNode;
}

/**
 * The words of one slide. Every slide is always in the page, stacked, so search engines read all of them and the page
 * always has its H1. Only the slide on screen is visible.
 */
export default function HeroSlideLayer({
  slide, index, isActive, isPhone, onCtaClick, children,
}: HeroSlideLayerProps) {
  // The first slide holds the page's only H1.
  const TitleTag = index === 0 ? 'h1' : 'h2';
  const SecondTag = index === 0 ? 'h2' : 'h3';
  const secondHeading = slide.secondHeading?.trim();
  const buttons = [
    { cta: slide.cta, isSecondary: false },
    ...(slide.secondaryCta ? [{ cta: slide.secondaryCta, isSecondary: true }] : []),
  ].filter(({ cta }) => cta?.text);

  return (
    <div className="hero-words" data-on={isActive} inert={!isActive} aria-hidden={!isActive}>
      {/* Keyed by its words: Google Translate changes text nodes, so new words need new nodes. */}
      <div key={`${slide.title}|${secondHeading ?? ''}|${slide.description}`} className="hero-copy">
        <p className="hero-eyebrow">{slide.subtitle}</p>
        <TitleTag className="display hero-title">
          {slide.title.split(' ').map((word, position) => (
            <React.Fragment key={position}>
              {position > 0 && ' '}
              {isAccentWord(word, slide.accentWord) ? <em>{word}</em> : word}
            </React.Fragment>
          ))}
        </TitleTag>
        {secondHeading && <SecondTag className="hero-second">{secondHeading}</SecondTag>}
        <p className="hero-text">{slide.description}</p>
        <div className="hero-buttons">
          {buttons.map(({ cta, isSecondary }) => {
            const href = heroButtonHref(cta, isPhone);
            return (
              <HeroButton
                key={isSecondary ? 'secondary' : 'primary'}
                text={cta.text}
                href={href}
                isSecondary={isSecondary}
                onClick={() => onCtaClick(cta.text, href, isSecondary)}
              />
            );
          })}
        </div>
        <div className="hero-next">{children}</div>
      </div>
    </div>
  );
}
