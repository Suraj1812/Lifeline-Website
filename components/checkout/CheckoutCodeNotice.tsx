import { AlertCircle } from 'lucide-react';

export interface CodeNotice {
  /** refused: the order route turned the code down (no order). check_failed: it could not check it. */
  kind: 'refused' | 'check_failed';
  message: string;
}

interface Props {
  notice: CodeNotice | null;
  /** The total without the code, shown after a refusal. */
  totalNow: number;
}

/**
 * Sits directly under the submit button, so the button never moves when it appears and a second tap
 * cannot land on a different control.
 */
export default function CheckoutCodeNotice({ notice, totalNow }: Props) {
  if (!notice) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        {notice.message}
        {notice.kind === 'refused' && <> Your total is now <strong>${totalNow.toFixed(2)}</strong>.</>}
      </p>
    </div>
  );
}
