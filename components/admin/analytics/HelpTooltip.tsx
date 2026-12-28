/**
 * Help tooltip for analytics metrics.
 * Shows a (?) icon that opens a popover with metric definition, benchmarks, and actions.
 */
import { useState, useRef, useEffect } from 'react';
import { ANALYTICS_HELP } from '@/constants/analyticsHelp';

interface Props {
  metricKey: string;
}

export default function HelpTooltip({ metricKey }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const help = ANALYTICS_HELP[metricKey];
  if (!help) return null;

  // Close popover when clicking outside
  useEffect(() => {
    if (!isOpen) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-5 h-5 rounded-full border border-gray-300 dark:border-gray-600 text-gray-400
          text-xs inline-flex items-center justify-center cursor-pointer
          hover:bg-gray-100 dark:hover:bg-dark-bg transition-colors"
        aria-label={`Help: ${help.title}`}
      >
        ?
      </button>

      {isOpen && (
        <div
          className="absolute left-0 top-7 z-50 bg-white dark:bg-dark-bgSecondary
            rounded-lg shadow-lg border border-gray-200 dark:border-dark-border p-4 max-w-xs w-72"
        >
          <p className="font-semibold text-gray-900 dark:text-white mb-2">{help.title}</p>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{help.definition}</p>
          <div className="space-y-2">
            <p className="text-sm">
              <span className="font-medium text-green-600 dark:text-green-400">What's good: </span>
              <span className="text-gray-600 dark:text-gray-400">{help.good}</span>
            </p>
            <p className="text-sm">
              <span className="font-medium text-red-600 dark:text-red-400">What's bad: </span>
              <span className="text-gray-600 dark:text-gray-400">{help.bad}</span>
            </p>
            <p className="text-sm">
              <span className="font-medium text-blue-600 dark:text-blue-400">Recommended action: </span>
              <span className="text-gray-600 dark:text-gray-400">{help.action}</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
