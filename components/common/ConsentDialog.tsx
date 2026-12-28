/**
 * ConsentDialog — the main-site cookie sheet.
 *
 * A native <dialog> opened with showModal(), so the rest of the page is inert and the sheet sits above
 * every other layer (pattern: components/admin/blog/StudioDialog.tsx). Phones: pinned to the bottom
 * edge, so the page title stays visible and the button sits under the thumb. Desktop: a card in the
 * centre. There is no close button and Esc does nothing (owner's decision). The "Do Not Sell My Info"
 * link was removed on 5 Nov 2026 (owner's decision); the opt-out page still works by its address.
 */
import React, { useEffect, useRef } from 'react';
import { ToastOutlet } from '@/contexts/ToastContext';

// On blog pages an imported article design brings its own CSS, which could hide an open sheet and leave the
// page locked. While the sheet is open these win over any page rule; they are removed before every close, or
// the closed dialog would show in the page flow.
const FORCED_STYLES: ReadonlyArray<[string, string]> = [['display', 'block'], ['visibility', 'visible'], ['opacity', '1']];

function forceVisible(el: HTMLDialogElement): void {
  for (const [name, value] of FORCED_STYLES) el.style.setProperty(name, value, 'important');
}

function closeSheet(el: HTMLDialogElement): void {
  for (const [name] of FORCED_STYLES) el.style.removeProperty(name);
  if (el.open) el.close();
}

function isShown(el: HTMLDialogElement): boolean {
  if (typeof el.checkVisibility === 'function') {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  } else {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
  }
  const box = el.getBoundingClientRect();
  return box.width > 0 && box.height > 0;
}

interface Props {
  /** The page the visitor is on. Unused since the opt-out link was removed; kept so callers stay the same. */
  returnPath: string;
  onAccept: () => void;
  /** The browser closed the sheet without a choice (Chrome lets a second Esc force-close a dialog). */
  onClosedWithoutChoice: () => void;
}

export default function ConsentDialog({ onAccept, onClosedWithoutChoice }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sentence = useRef<HTMLParagraphElement>(null);
  const isChoosing = useRef(false);
  // In a ref, so a page change while the sheet is open does not run the open/close effect again (a
  // close queued by that cleanup would then reach the new listener and hide the sheet).
  const closedWithoutChoice = useRef(onClosedWithoutChoice);
  closedWithoutChoice.current = onClosedWithoutChoice;

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onClose = () => {
      // A close event queued by an earlier cleanup arrives after the sheet was opened again.
      if (el.open || isChoosing.current) return;
      closeSheet(el);
      closedWithoutChoice.current();
    };
    el.addEventListener('close', onClose);
    if (!el.open) {
      // Browsers that know `closedby` then ignore Esc and the Android back gesture for this sheet.
      el.setAttribute('closedby', 'none');
      try {
        el.showModal();
      } catch {
        // Cannot open (for example another modal is open): leave the page usable, ask on the next page.
        el.removeEventListener('close', onClose);
        closedWithoutChoice.current();
        return undefined;
      }
      forceVisible(el);
      if (!isShown(el)) {
        // The page's own CSS still hides it: never leave the page locked behind an invisible sheet.
        el.removeEventListener('close', onClose);
        closeSheet(el);
        closedWithoutChoice.current();
        return undefined;
      }
      // Start on the sentence, not on the button, so an Enter pressed as the page loads cannot accept.
      sentence.current?.focus();
    }
    return () => {
      el.removeEventListener('close', onClose);
      closeSheet(el);
    };
  }, []);

  const accept = () => {
    isChoosing.current = true;
    if (dialog.current) closeSheet(dialog.current);
    // Store the choice after the sheet is gone, so the tap is answered at once.
    requestAnimationFrame(() => onAccept());
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Cookie choice"
      onCancel={(event) => event.preventDefault()}
      className="m-0 mt-auto w-full max-w-none max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-white text-brand-text shadow-2xl backdrop:bg-brand-text/40 sm:m-auto sm:max-w-[400px] sm:rounded-2xl dark:bg-dark-bgSecondary dark:text-dark-text"
      style={{ padding: 0, border: 0 }}
    >
      <div
        className="border-t-4 border-brand-secondary px-5 pt-5 sm:rounded-t-2xl"
        style={{ paddingBottom: 'calc(20px + env(safe-area-inset-bottom))' }}
      >
        <p ref={sentence} tabIndex={-1} className="m-0 font-sans text-[15px] leading-relaxed text-brand-text outline-none dark:text-dark-text">
          We use cookies to see how visitors use this site.
        </p>
        <button
          type="button"
          onClick={accept}
          className="mt-4 flex min-h-[48px] w-full items-center justify-center rounded-full bg-brand-primaryDark px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-brand-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primaryDark"
        >
          Accept and continue
        </button>
      </div>
      <ToastOutlet active />
    </dialog>
  );
}
