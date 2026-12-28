/**
 * Modal primitive — accessible dialog for /lp/* pages.
 *
 * Implements: focus trap, Esc-to-close, role="dialog", aria-modal, aria-labelledby,
 * focus restore to the element that opened it, body scroll lock + iOS Safari
 * viewport-jump prevention (body position:fixed + scrollY preservation).
 *
 * Purposefully standalone — does NOT reuse the existing RequestCallbackModal
 * which lacks any of this (see audit P0-A11Y-01).
 */
import React, { useCallback, useEffect, useId, useRef } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** Accessible dialog title. Rendered as H2 and used for aria-labelledby. */
  title: string;
  /** Optional description for aria-describedby. */
  description?: string;
  children: React.ReactNode;
  /** Width class override. Default: max-w-md. */
  widthClass?: string;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  widthClass = 'max-w-md',
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const scrollY = useRef<number>(0);

  // Focus trap + focus restore + body scroll lock (iOS safe).
  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;
    scrollY.current = window.scrollY;

    // iOS Safari viewport-jump fix: freeze body at current scroll.
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY.current}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';

    // Move focus into the dialog (first focusable element).
    const focusFirst = () => {
      const node = dialogRef.current;
      if (!node) return;
      const focusable = node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusable.length > 0) focusable[0].focus();
      else node.focus();
    };
    const timer = window.setTimeout(focusFirst, 0);

    return () => {
      window.clearTimeout(timer);
      // Restore body scroll.
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      window.scrollTo(0, scrollY.current);

      // Restore focus to the button that opened the modal.
      if (previouslyFocused.current && typeof previouslyFocused.current.focus === 'function') {
        previouslyFocused.current.focus();
      }
    };
  }, [open]);

  // Esc to close + Tab focus trap.
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;

      const node = dialogRef.current;
      if (!node) return;
      const nodeList = node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (nodeList.length === 0) return;
      const first: HTMLElement | null = nodeList.item(0);
      const last: HTMLElement | null = nodeList.item(nodeList.length - 1);
      if (!first || !last) return;
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    },
    [onClose]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={`relative w-full ${widthClass} max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-gray-900`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-3 top-3 rounded-full p-2 text-gray-500 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary dark:text-gray-400 dark:hover:bg-gray-800"
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        <h2 id={titleId} className="mb-1 text-xl font-serif font-semibold text-gray-900 dark:text-gray-50">
          {title}
        </h2>
        {description && (
          <p id={descId} className="mb-4 text-sm text-gray-600 dark:text-gray-400">
            {description}
          </p>
        )}

        {children}
      </div>
    </div>
  );
};

export default Modal;
