/**
 * ExitIntentModal — desktop-only mouseleave-top detector.
 *
 * Gated on `matchMedia('(pointer: fine) and (hover: hover)')` AND
 * `!('ontouchstart' in window)` — prevents iPad / hybrid-device misfires.
 *
 * Shown at most once per session (localStorage flag). Captures a single email
 * for a "Free Detox Guide" PDF download — lower-friction alt to the main form.
 */
import React, { useEffect, useState } from 'react';
import Modal from './Modal';
import { LP_STORAGE_KEYS } from '../../constants/landingPages';
import { fireLpExitIntent } from '../../services/analytics/adPixels';

interface ExitIntentModalProps {
  landingPageSlug: string;
  /**
   * In US flow: opens the lead form modal (DYH guide PDF nudge).
   * In WhatsApp flow (India): redirects to wa.me link via the parent's handler.
   */
  onOpenFullForm: () => void;
  /** When true, swap copy + CTA to point at WhatsApp instead of the lead-form modal. */
  whatsappMode?: boolean;
}

function isDesktopWithMouse(): boolean {
  if (typeof window === 'undefined') return false;
  if ('ontouchstart' in window) return false;
  return window.matchMedia('(pointer: fine) and (hover: hover)').matches;
}

export const ExitIntentModal: React.FC<ExitIntentModalProps> = ({ landingPageSlug, onOpenFullForm, whatsappMode = false }) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isDesktopWithMouse()) return;

    // Only once per session.
    try {
      if (sessionStorage.getItem(LP_STORAGE_KEYS.exitIntentShown) === '1') return;
    } catch {
      // ignore
    }

    let triggered = false;
    let armed = false;

    const handleMouseLeave = (e: MouseEvent) => {
      if (triggered || !armed) return;
      // Fire only when cursor exits the viewport from the TOP
      // (going to address bar / close tab), not sides.
      if (e.clientY > 0) return;
      triggered = true;
      setOpen(true);
      fireLpExitIntent(landingPageSlug);
      try {
        sessionStorage.setItem(LP_STORAGE_KEYS.exitIntentShown, '1');
      } catch {
        // ignore
      }
      document.removeEventListener('mouseleave', handleMouseLeave);
    };

    // Track whether the user has scrolled at least once — proxies engagement.
    // Without this, mouseleave fires too early (e.g., user drops in from URL
    // bar then goes back up to copy the link to share).
    let hasScrolled = false;
    const onScroll = () => {
      if (window.scrollY > 100) hasScrolled = true;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    // Arm only after BOTH (a) 15s on page AND (b) at least one meaningful scroll.
    // Polling is cheap and avoids a more elaborate state machine here.
    const armPoll = window.setInterval(() => {
      if (hasScrolled) {
        armed = true;
        window.clearInterval(armPoll);
      }
    }, 1000);

    const timer = window.setTimeout(() => {
      document.addEventListener('mouseleave', handleMouseLeave);
    }, 15000);

    return () => {
      window.clearTimeout(timer);
      window.clearInterval(armPoll);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [landingPageSlug]);

  const handleOpenFullForm = () => {
    setOpen(false);
    onOpenFullForm();
  };

  if (whatsappMode) {
    return (
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Wait — chat with us before you go?"
        description="One quick message on WhatsApp and we’ll answer your questions about the 7-day reset."
      >
        <p className="text-sm text-gray-600 dark:text-gray-400">
          No commitment. We’ll share details on the program, pricing, and the next start date — straight on WhatsApp.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleOpenFullForm}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-base font-semibold text-white hover:bg-[#1ebe5a]"
          >
            <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.198-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.71.306 1.263.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.999-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            <span>Chat on WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-sm text-gray-500 underline hover:text-gray-700 dark:text-gray-400"
          >
            No thanks, I’ll keep browsing
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Wait — want to see exactly what’s inside?" description="Get the free DYH Detox Guide PDF, delivered to your inbox.">
      <p className="text-sm text-gray-600 dark:text-gray-400">
        No commitment. Just a plain-English breakdown of the 7-day protocol, the kit contents, and what real participants experienced.
      </p>
      <div className="mt-5 flex flex-col gap-2">
        <button
          type="button"
          onClick={handleOpenFullForm}
          className="inline-flex w-full items-center justify-center rounded-full bg-brand-primary px-6 py-3 text-base font-semibold text-white hover:bg-brand-primaryDark"
        >
          Yes, send the guide
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-sm text-gray-500 underline hover:text-gray-700 dark:text-gray-400"
        >
          No thanks, I’ll keep browsing
        </button>
      </div>
    </Modal>
  );
};

export default ExitIntentModal;
