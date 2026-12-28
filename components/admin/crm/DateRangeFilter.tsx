/**
 * DateRangeFilter Component
 * Date range filter with presets
 */
import { useState, useRef, useEffect } from "react";
import { Calendar, ChevronDown, X } from "lucide-react";
import { DATE_RANGE_PRESETS } from "../../../types/savedFilter";

interface DateRangeValue {
  field: 'createdAt' | 'lastContactedAt' | 'updatedAt';
  start: string | null;
  end: string | null;
}

interface DateRangeFilterProps {
  value: DateRangeValue | null;
  onChange: (value: DateRangeValue | null) => void;
}

const DATE_FIELDS = [
  { value: 'createdAt', label: 'Created Date' },
  { value: 'lastContactedAt', label: 'Last Contact' },
  { value: 'updatedAt', label: 'Updated Date' },
];

export default function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedField, setSelectedField] = useState<DateRangeValue['field']>(
    value?.field || 'createdAt'
  );
  const [startDate, setStartDate] = useState<string>(
    value?.start ? value.start.split('T')[0] : ''
  );
  const [endDate, setEndDate] = useState<string>(
    value?.end ? value.end.split('T')[0] : ''
  );
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Update internal state when value changes
  useEffect(() => {
    if (value) {
      setSelectedField(value.field);
      setStartDate(value.start ? value.start.split('T')[0] : '');
      setEndDate(value.end ? value.end.split('T')[0] : '');
    } else {
      setStartDate('');
      setEndDate('');
    }
  }, [value]);

  const handleApply = () => {
    if (startDate || endDate) {
      onChange({
        field: selectedField,
        start: startDate ? new Date(startDate).toISOString() : null,
        end: endDate ? new Date(endDate + 'T23:59:59').toISOString() : null,
      });
    } else {
      onChange(null);
    }
    setIsOpen(false);
  };

  const handlePreset = (preset: typeof DATE_RANGE_PRESETS[0]) => {
    const { start, end } = preset.getValue();
    setStartDate(start.split('T')[0]);
    setEndDate(end.split('T')[0]);
    onChange({
      field: selectedField,
      start,
      end,
    });
    setIsOpen(false);
  };

  const handleClear = () => {
    setStartDate('');
    setEndDate('');
    onChange(null);
    setIsOpen(false);
  };

  const formatDisplayValue = () => {
    if (!value) return 'Date';
    if (value.start && value.end) {
      const start = new Date(value.start).toLocaleDateString();
      const end = new Date(value.end).toLocaleDateString();
      return start === end ? start : `${start} - ${end}`;
    }
    if (value.start) {
      return `From ${new Date(value.start).toLocaleDateString()}`;
    }
    if (value.end) {
      return `Until ${new Date(value.end).toLocaleDateString()}`;
    }
    return 'Date';
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors
          ${value
            ? "border-brand-primary bg-brand-primary/5 text-brand-primary"
            : "border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:border-gray-300"
          }`}
      >
        <Calendar className="w-4 h-4" />
        <span className="text-sm truncate max-w-[150px]">
          {formatDisplayValue()}
        </span>
        {value ? (
          <X
            className="w-4 h-4 hover:text-red-500"
            onClick={(e) => {
              e.stopPropagation();
              handleClear();
            }}
          />
        ) : (
          <ChevronDown className="w-4 h-4" />
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-80 bg-white dark:bg-dark-bgSecondary rounded-lg border border-gray-200 dark:border-dark-border shadow-lg z-20">
          {/* Field selector */}
          <div className="p-3 border-b border-gray-100 dark:border-dark-border">
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
              Filter by
            </label>
            <select
              value={selectedField}
              onChange={(e) => setSelectedField(e.target.value as any)}
              className="w-full px-3 py-1.5 text-sm rounded border border-gray-200 dark:border-dark-border
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                focus:outline-none focus:ring-1 focus:ring-brand-primary"
            >
              {DATE_FIELDS.map((field) => (
                <option key={field.value} value={field.value}>
                  {field.label}
                </option>
              ))}
            </select>
          </div>

          {/* Presets */}
          <div className="p-3 border-b border-gray-100 dark:border-dark-border">
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-2">
              Quick select
            </label>
            <div className="flex flex-wrap gap-1">
              {DATE_RANGE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handlePreset(preset)}
                  className="px-2 py-1 text-xs rounded bg-gray-100 dark:bg-dark-bg
                    text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                    transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom range */}
          <div className="p-3">
            <label className="block text-xs text-gray-500 dark:text-gray-400 mb-2">
              Custom range
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  From
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm rounded border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-1 focus:ring-brand-primary"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  To
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-2 py-1.5 text-sm rounded border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-1 focus:ring-brand-primary"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="p-3 border-t border-gray-100 dark:border-dark-border flex justify-between">
            <button
              onClick={handleClear}
              className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            >
              Clear
            </button>
            <button
              onClick={handleApply}
              className="px-3 py-1 text-sm bg-brand-primary text-white rounded
                hover:bg-opacity-90 transition-colors"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
