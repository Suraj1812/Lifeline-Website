import React, { type FC } from 'react';
import MotionInView from '@/components/MotionInView';
import ErrorBoundary from '@/components/ErrorBoundary';
import { useSectionVisibility } from '@/hooks/useSectionVisibility';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { trackWorkshopSectionVisible } from '@/services/analytics';
import type { WorkshopSection, WorkshopTint } from '@/types/workshopSection';
import { bandTint, tintVar } from './accents';

interface Props {
  section: WorkshopSection;
  workshopId: string;
  /** Index among VISIBLE sections — drives the default band alternation. */
  index: number;
  tint?: WorkshopTint;
  /**
   * Edge to edge, with no band padding, background or width cap. For uploaded HTML,
   * which brings its own layout and spacing — wrapping it in our band would double the
   * padding and squeeze a 1080px design into our column.
   */
  fullBleed?: boolean;
  children: React.ReactNode;
}

/**
 * One wrapper, four jobs: band background, entrance animation, visibility
 * analytics, and crash containment.
 *
 * The error boundary is the important one. Root.tsx:573 holds the ONLY other
 * ErrorBoundary in the app, so without this a single malformed section — `items`
 * holding a string instead of an array, from a world-writable collection — throws,
 * escapes to the root, and white-screens the entire SPA. Here it degrades to a gap.
 */
const WorkshopSectionShell: FC<Props> = ({ section, workshopId, index, tint, fullBleed = false, children }) => {
  const reduce = usePrefersReducedMotion();

  // MotionInView forwards no ref (it owns one for useReliableInView), so the
  // visibility ref lives on the outer <section>.
  const visRef = useSectionVisibility<HTMLElement>(
    `workshop_detail:${workshopId}:${section.id || section.type}`,
    () => trackWorkshopSectionVisible(workshopId, section.type),
    0.3,
  );

  const background = fullBleed ? undefined : tintVar(tint ?? bandTint(index));

  return (
    <section
      ref={visRef}
      id={`wk-section-${section.id}`}
      className={fullBleed ? undefined : 'wk-section'}
      style={background ? { backgroundColor: background } : undefined}
    >
      {/* fallback must be TRUTHY-but-empty, not null: ErrorBoundary.tsx:68 does
          `if (this.props.fallback)`, so a null fallback falls through to its
          default full-screen `min-h-screen` error card — which would take over the
          viewport mid-page. An empty fragment renders nothing. */}
      <ErrorBoundary fallback={<></>}>
        <MotionInView
          as="div"
          className={fullBleed ? undefined : 'wk-wrap'}
          initial={reduce ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          // Uploaded HTML can be taller than the screen / 0.15 (a 7,181px design on an 844px phone shows
          // at most 11.8%), so a share threshold never fires and the section stays invisible. Start on the first pixel.
          viewport={{ once: true, amount: fullBleed ? 0 : 0.15 }}
          transition={reduce ? { duration: 0 } : { duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </MotionInView>
      </ErrorBoundary>
    </section>
  );
};

export default WorkshopSectionShell;
