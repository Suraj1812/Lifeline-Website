/**
 * CalendarFilters Component
 * Filter toggle for program types (All / Residential / Digital)
 */

import React from 'react';
import { motion } from 'framer-motion';
import { Home, Laptop, LayoutGrid } from 'lucide-react';

export type FilterType = 'all' | 'residential' | 'digital';

interface CalendarFiltersProps {
  /** Currently selected filter */
  selectedFilter: FilterType;
  /** Callback when filter changes */
  onFilterChange: (filter: FilterType) => void;
  /** Count of schedules per type */
  counts?: {
    all: number;
    residential: number;
    digital: number;
  };
  /** Additional class names */
  className?: string;
}

const filters: { key: FilterType; label: string; icon: React.ElementType }[] = [
  { key: 'all', label: 'All', icon: LayoutGrid },
  { key: 'residential', label: 'Residential', icon: Home },
  { key: 'digital', label: 'At Home', icon: Laptop },
];

export const CalendarFilters: React.FC<CalendarFiltersProps> = ({
  selectedFilter,
  onFilterChange,
  counts,
  className = '',
}) => {
  const getButtonClasses = (isSelected: boolean): string => {
    const baseClasses = 'px-4 py-2 rounded-xl font-medium text-sm transition-all flex items-center gap-2';

    if (!isSelected) {
      return `${baseClasses} text-brand-textLight dark:text-dark-textLight hover:bg-gray-100 dark:hover:bg-dark-bgTertiary`;
    }

    return `${baseClasses} bg-brand-primary text-white`;
  };

  return (
    <div
      className={`inline-flex bg-white dark:bg-dark-bgSecondary p-1.5 rounded-2xl shadow-sm border border-gray-200 dark:border-dark-border ${className}`}
    >
      {filters.map(({ key, label, icon: Icon }) => {
        const isSelected = selectedFilter === key;

        return (
          <motion.button
            key={key}
            onClick={() => onFilterChange(key)}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className={getButtonClasses(isSelected)}
            aria-pressed={isSelected}
            aria-label={`Filter by ${label} programs`}
          >
            <Icon size={16} />
            <span className="hidden sm:inline">{label}</span>
            {counts && (
              <span
                className={`ml-1 text-xs ${
                  isSelected ? 'opacity-90' : ''
                }`}
              >
                ({counts[key]})
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
};

export default CalendarFilters;
