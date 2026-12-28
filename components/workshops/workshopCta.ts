import type { Workshop, WorkshopStatus } from '@/types/workshop';
import { WORKSHOP_TEXT, type WorkshopText } from '@/functions/src/shared/workshopText';

/** The action offered in the hero, the register band and the sticky bar. */
export type WorkshopCta =
  | { kind: 'register'; label: string }
  | { kind: 'link'; label: string; href: string; tone: 'live' | 'past' }
  | null;

/**
 * Single source of truth for what the CTA does in each status.
 *
 * Mirrors the legacy page's getCTAProps (WorkshopDetailPage.tsx:88-96) exactly:
 *   live + meetingLink -> Join Live
 *   past + videoUrl    -> Watch Recording
 *   upcoming           -> the inline registration form
 *   past, no recording -> nothing
 * Anything else renders no button rather than a dead one.
 */
export function resolveWorkshopCta(
  workshop: Workshop,
  status: WorkshopStatus | null,
  t: WorkshopText = WORKSHOP_TEXT.en
): WorkshopCta {
  if (status === 'live' && workshop.meetingLink) {
    return { kind: 'link', label: t.ctaJoinLive, href: workshop.meetingLink, tone: 'live' };
  }
  if (status === 'past' && workshop.videoUrl) {
    return { kind: 'link', label: t.ctaWatchRecording, href: workshop.videoUrl, tone: 'past' };
  }
  if (status === 'upcoming') {
    return { kind: 'register', label: t.ctaRegister };
  }
  return null;
}

/** The anchor the hero, register band and sticky bar all agree on. */
export const WK_REGISTER_ID = 'wk-register';
