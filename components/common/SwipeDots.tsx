import React, { useEffect, useRef, useState } from 'react';

/**
 * Phones only (styles/home.css): one dot for each card of the row that stands right before this in the page,
 * so that a visitor sees there is more to swipe to, and how far along they are. For the eye only: the cards themselves
 * are reached by swiping, by keyboard and by screen readers without it.
 */
const SwipeDots: React.FC = () => {
  const root = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const row = root.current?.previousElementSibling;
    if (!(row instanceof HTMLElement)) return;

    let frame = 0;
    const read = () => {
      frame = 0;
      const cards = Array.from(row.children).filter((card): card is HTMLElement => card instanceof HTMLElement);
      setCount(cards.length);
      const end = row.scrollWidth - row.clientWidth;
      if (cards.length === 0 || end <= 0) return setCurrent(0);
      // The last card can stand at the right edge without ever reaching the left one.
      if (row.scrollLeft >= end - 4) return setCurrent(cards.length - 1);
      const start = cards[0].offsetLeft;
      const distance = (card: HTMLElement) => Math.abs(card.offsetLeft - start - row.scrollLeft);
      setCurrent(cards.reduce((best, card, i) => (distance(card) < distance(cards[best]) ? i : best), 0));
    };
    const later = () => { frame ||= requestAnimationFrame(read); };

    read();
    const cardsChanged = new MutationObserver(later);
    cardsChanged.observe(row, { childList: true });
    row.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    return () => {
      cancelAnimationFrame(frame);
      cardsChanged.disconnect();
      row.removeEventListener('scroll', later);
      window.removeEventListener('resize', later);
    };
  }, []);

  return (
    <div ref={root} className="swipe-dots" aria-hidden="true">
      {count > 1 && Array.from({ length: count }, (_, i) => <span key={i} data-on={i === current || undefined} />)}
    </div>
  );
};

export default SwipeDots;
