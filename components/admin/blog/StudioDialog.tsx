import React, { useEffect, useId, useRef } from 'react';
import { ToastOutlet } from '@/contexts/ToastContext';

interface Props { open: boolean; title: string; children?: React.ReactNode; actions: React.ReactNode; onCancel: () => void }
// A small modal for decisions (unsaved changes, publish, load latest). Escape counts as Cancel.
export default function StudioDialog({ open, title, children, actions, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null), titleId = useId();
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);
  return <dialog ref={dialog} className="studio-dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onCancel(); }}>
    {open && <><h2 id={titleId}>{title}</h2>{children}<div className="dialog-actions">{actions}</div></>}
    <ToastOutlet active={open} />
  </dialog>;
}
