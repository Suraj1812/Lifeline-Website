import React from 'react';
import { Search, Filter } from 'lucide-react';
import type { BookingStatus } from '@/types/scheduling';

interface BookingFiltersProps {
  status: BookingStatus | 'all';
  dateRange: 'upcoming' | 'past' | 'today' | 'week' | 'month' | 'all';
  search: string;
  onStatusChange: (status: BookingStatus | 'all') => void;
  onDateRangeChange: (range: 'upcoming' | 'past' | 'today' | 'week' | 'month' | 'all') => void;
  onSearchChange: (search: string) => void;
}

export default function BookingFilters({
  status,
  dateRange,
  search,
  onStatusChange,
  onDateRangeChange,
  onSearchChange,
}: BookingFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Search */}
      <div className="relative flex-1 min-w-[200px]">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={e => onSearchChange(e.target.value)}
          placeholder="Search by name or email..."
          className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder:text-gray-400"
        />
      </div>

      {/* Status filter */}
      <select
        value={status}
        onChange={e => onStatusChange(e.target.value as BookingStatus | 'all')}
        className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
      >
        <option value="all">All statuses</option>
        <option value="confirmed">Confirmed</option>
        <option value="completed">Completed</option>
        <option value="cancelled">Cancelled</option>
        <option value="no-show">No-show</option>
        <option value="rescheduled">Rescheduled</option>
      </select>

      {/* Date range filter */}
      <select
        value={dateRange}
        onChange={e => onDateRangeChange(e.target.value as any)}
        className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
      >
        <option value="upcoming">Upcoming</option>
        <option value="today">Today</option>
        <option value="week">This week</option>
        <option value="month">This month</option>
        <option value="past">Past</option>
        <option value="all">All time</option>
      </select>
    </div>
  );
}
