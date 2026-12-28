/**
 * BulkActionProgress Component
 * Progress indicator for bulk actions
 */
import { Loader2, Check, X, AlertCircle, Copy, CheckCheck } from "lucide-react";
import { useState } from "react";

interface BulkActionProgressProps {
  isOpen: boolean;
  title: string;
  total: number;
  processed: number;
  success: number;
  failed: number;
  status: 'processing' | 'complete' | 'error';
  errors?: Array<{ id: string; error: string }>;
  onClose: () => void;
}

export default function BulkActionProgress({
  isOpen,
  title,
  total,
  processed,
  success,
  failed,
  status,
  errors = [],
  onClose,
}: BulkActionProgressProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyErrors = async () => {
    const text = errors.map((e) => e.error).join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  const percent = total > 0 ? Math.round((processed / total) * 100) : 0;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-md w-full shadow-xl">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-3">
            {status === 'processing' && (
              <Loader2 className="w-5 h-5 text-brand-primary animate-spin" />
            )}
            {status === 'complete' && (
              <div className="w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Check className="w-3 h-3 text-green-600 dark:text-green-400" />
              </div>
            )}
            {status === 'error' && (
              <div className="w-5 h-5 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <X className="w-3 h-3 text-red-600 dark:text-red-400" />
              </div>
            )}
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              {title}
            </h3>
          </div>
        </div>

        {/* Progress */}
        <div className="p-4 space-y-4">
          {/* Progress bar */}
          <div>
            <div className="flex items-center justify-between mb-1 text-sm">
              <span className="text-gray-600 dark:text-gray-400">
                {status === 'processing' ? 'Processing...' : 'Completed'}
              </span>
              <span className="text-gray-900 dark:text-white font-medium">
                {processed} / {total}
              </span>
            </div>
            <div className="h-2 bg-gray-200 dark:bg-dark-border rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  status === 'error' ? 'bg-red-500' : 'bg-brand-primary'
                }`}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {success}
              </p>
              <p className="text-sm text-green-700 dark:text-green-500">
                Successful
              </p>
            </div>
            <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                {failed}
              </p>
              <p className="text-sm text-red-700 dark:text-red-500">
                Failed
              </p>
            </div>
          </div>

          {/* Errors list */}
          {errors.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Errors ({errors.length}):
                </p>
                <button
                  onClick={handleCopyErrors}
                  className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                >
                  {copied ? (
                    <>
                      <CheckCheck className="w-3.5 h-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy all
                    </>
                  )}
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1">
                {errors.map((error, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-2 text-sm text-red-600 dark:text-red-400"
                  >
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{error.error}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {status !== 'processing' && (
          <div className="p-4 border-t border-gray-200 dark:border-dark-border">
            <button
              onClick={onClose}
              className="w-full px-4 py-2 bg-brand-primary text-white rounded-lg
                hover:bg-opacity-90 transition-colors"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
