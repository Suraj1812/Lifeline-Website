import { useState } from 'react';

interface Props {
  value: number;
}

/** A number that rolls to its next value: up when it grows, down when it shrinks. It stands still when it first appears. */
export default function RollingNumber({ value }: Props) {
  const [shown, setShown] = useState<{ value: number; before: number | null }>({ value, before: null });
  if (shown.value !== value) setShown({ value, before: shown.value });

  const { before } = shown;
  return (
    <span className="roll" data-way={before === null ? undefined : value > before ? 'up' : 'down'}>
      {before !== null && (
        <span key={`was-${before}-${value}`} data-was="" aria-hidden="true" onAnimationEnd={() => setShown({ value, before: null })}>
          {before}
        </span>
      )}
      <span key={value}>{value}</span>
    </span>
  );
}
