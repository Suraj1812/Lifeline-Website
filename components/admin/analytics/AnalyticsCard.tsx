/**
 * Reusable analytics card wrapper with consistent styling.
 */
import type { ReactNode } from 'react';
import HelpTooltip from '@/components/admin/analytics/HelpTooltip';

interface Props {
  title: string;
  subtitle?: string;
  helpKey?: string;
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'highlight' | 'alert';
  action?: ReactNode;
}

const variantStyles = {
  default: 'bg-white dark:bg-dark-bgSecondary border-gray-200 dark:border-dark-border',
  highlight: 'bg-blue-50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-800/40',
  alert: 'bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800/40',
};

export default function AnalyticsCard({ title, subtitle, helpKey, children, className = '', variant = 'default', action }: Props) {
  return (
    <div
      className={`border rounded-xl p-6 ${variantStyles[variant]} ${className}`}
    >
      <div className="mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              {title}
            </h3>
            {helpKey && <HelpTooltip metricKey={helpKey} />}
          </div>
          {action}
        </div>
        {subtitle && (
          <p className="mt-1 text-sm text-gray-400 dark:text-gray-500">{subtitle}</p>
        )}
      </div>
      {children}
    </div>
  );
}
