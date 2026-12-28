import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useIsPresent } from 'framer-motion';
import { X } from 'lucide-react';
import { getOwnVideoUrl } from '@/utils/youtube';
import { holdSound } from './experience/sound';

// What a play control hands over (from takeOverPlayClick) and the caption. `id` is the YouTube
// video id, or the address of a video file in this site's own storage.
export interface PopupVideo {
  id: string;
  title: string;
  subtitle?: string;
}

interface VideoPopupProps {
  /** The YouTube video id, or the address of a video file in this site's own storage. */
  videoId: string | null;
  onClose: () => void;
  title?: string;
  subtitle?: string;
}

interface VideoDialogProps extends VideoPopupProps {
  videoId: string;
}

// The player is never taller than the screen: on a phone held sideways the full-width
// player would run off the top and the bottom. 6rem is kept for the caption and the gaps.
const PANEL_WIDTH = 'min(100%, calc((100vh - 6rem) * 16 / 9))';

function VideoDialog({ videoId, onClose, title, subtitle }: VideoDialogProps) {
  // False from the moment the pop-up starts to close, while it still fades out.
  const isPresent = useIsPresent();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  // The second stop for the Tab key: the YouTube frame, the <video> of a file of ours, or the
  // link that stands in when that file did not load.
  const playerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const label = title || 'Testimonial video';
  // Checked again here, so the pop-up never plays a file from anywhere but our own storage.
  const fileUrl = getOwnVideoUrl(videoId);
  const [isFileBroken, setIsFileBroken] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isPresent) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // index.html gives both <html> and <body> `overflow-x: hidden`, so the page scrolls on
    // <html>: both are locked, and each gets back the inline value it had before.
    const root = document.documentElement;
    const body = document.body;
    const previousRootOverflow = root.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    root.style.overflow = 'hidden';
    body.style.overflow = 'hidden';

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      // Two stops only: the close button and the player.
      event.preventDefault();
      if (document.activeElement === closeButtonRef.current && playerRef.current) playerRef.current.focus();
      else closeButtonRef.current?.focus();
    };
    // Keys pressed inside the player never reach this page, so Tab can walk out of it.
    // Focus that lands on the page behind is brought back.
    const handleFocusIn = (event: FocusEvent) => {
      if (event.target instanceof Node && !dialogRef.current?.contains(event.target)) {
        closeButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
      root.style.overflow = previousRootOverflow;
      body.style.overflow = previousBodyOverflow;
      opener?.focus({ preventScroll: true });
    };
  }, [isPresent]);

  // The site's music waits until the video is closed.
  useEffect(() => holdSound(), []);

  return (
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center p-0 sm:p-6 md:p-10"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {/* Close Button */}
      <button
        ref={closeButtonRef}
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 md:top-6 md:right-6 z-10 w-11 h-11 md:w-12 md:h-12 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center"
        aria-label="Close video"
      >
        <X size={24} className="text-white" />
      </button>

      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-4xl"
        style={{ width: PANEL_WIDTH }}
      >
        <div className="aspect-video w-full overflow-hidden sm:rounded-2xl bg-black shadow-2xl">
          {/* Taken out as soon as the pop-up starts to close, so the sound stops at once. */}
          {isPresent && fileUrl && !isFileBroken && (
            <video
              ref={(element) => { playerRef.current = element; }}
              src={fileUrl}
              controls
              autoPlay
              playsInline
              preload="metadata"
              // A stop for the Tab key in every browser, like the YouTube frame.
              tabIndex={0}
              aria-label={label}
              onError={() => setIsFileBroken(true)}
              className="w-full h-full bg-black"
            />
          )}
          {isPresent && fileUrl && isFileBroken && (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-white">
              <p className="text-base">This video did not load.</p>
              <a
                ref={(element) => { playerRef.current = element; }}
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-brand-text focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-secondary"
              >
                Open the video in a new tab
              </a>
            </div>
          )}
          {isPresent && !fileUrl && (
            <iframe
              ref={(element) => { playerRef.current = element; }}
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&playsinline=1`}
              title={label}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              className="w-full h-full"
            />
          )}
        </div>

        {title && (
          <div className="mt-4 px-4 sm:px-0">
            <p className="text-white font-semibold text-base md:text-lg">{title}</p>
            {subtitle && <p className="text-white/60 text-sm">{subtitle}</p>}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

/**
 * Plays one video over the page: a YouTube video, or a video file kept in this site's own
 * storage. Shows nothing while `videoId` is null.
 *
 * It renders into <body>, not where it is placed: some testimonial cards keep a CSS filter
 * after they animate in (`cardReveal`), and inside such a card a fixed layer is positioned
 * against the card and cut off by the carousel.
 */
export default function VideoPopup({ videoId, onClose, title, subtitle }: VideoPopupProps) {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {videoId && (
        <VideoDialog key="video-popup" videoId={videoId} onClose={onClose} title={title} subtitle={subtitle} />
      )}
    </AnimatePresence>,
    document.body
  );
}
