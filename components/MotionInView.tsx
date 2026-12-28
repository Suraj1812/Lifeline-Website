import React, { forwardRef, useMemo } from 'react';
import { motion, type MotionProps } from 'framer-motion';
import { useReliableInView } from '../hooks/useReliableInView';

type ElementType = keyof typeof motion;

const TOO_MUCH = ['filter', 'scale', 'x', 'rotate', 'rotateX', 'rotateY'];

/** Content fades in and moves a few pixels at most: no blur, zoom, spin or slide from the side. */
function calm<T>(target: T): T {
  if (!target || typeof target !== 'object' || Array.isArray(target)) return target;
  const kept = Object.entries(target as Record<string, unknown>).filter(([key]) => !TOO_MUCH.includes(key));
  return Object.fromEntries(kept.map(([key, value]) => (
    key === 'y' && typeof value === 'number' ? [key, Math.max(-12, Math.min(12, value))] : [key, value]
  ))) as T;
}

/** Short, and never a long wait: the visitor is already reading. */
function quick(transition: MotionProps['transition']): MotionProps['transition'] {
  if (!transition) return { duration: 0.4 };
  const { delay, duration } = transition as { delay?: number; duration?: number };
  return { ...transition, delay: Math.min(delay ?? 0, 0.15), duration: Math.min(duration ?? 0.5, 0.5) } as MotionProps['transition'];
}

/**
 * The fade and the small move are drawn here. A card that also carries "transition-all" would let the browser fade it
 * in a second time as soon as ours is done, seen as a blink, so the browser keeps only the colours.
 */
const COLOURS_ONLY: React.CSSProperties = { transitionProperty: 'color, background-color, border-color, box-shadow' };

interface MotionInViewProps extends Omit<MotionProps, 'whileInView' | 'viewport'> {
  as?: ElementType;
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  onClick?: React.MouseEventHandler;
  whileInView?: MotionProps['animate'];
  viewport?: { once?: boolean; amount?: number | 'some' | 'all'; margin?: string };
}

const MotionInView = forwardRef<Element, MotionInViewProps>(
  ({ as = 'div', whileInView, viewport, initial, transition, style, children, ...rest }, _externalRef) => {
    const { once = true, amount = 0, margin = '0px' } = viewport || {};
    const { ref, isVisible } = useReliableInView({ once, amount, margin });

    const animate = useMemo(() => {
      if (isVisible) return calm(whileInView);
      return undefined;
    }, [isVisible, whileInView]);

    const Component = motion[as] as React.ComponentType<any>;

    return (
      <Component
        ref={ref}
        initial={calm(initial)}
        animate={animate}
        transition={quick(transition)}
        style={{ ...COLOURS_ONLY, ...style }}
        {...rest}
      >
        {children}
      </Component>
    );
  }
);

MotionInView.displayName = 'MotionInView';
export default MotionInView;
