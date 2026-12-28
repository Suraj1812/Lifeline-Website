/**
 * AdvancedFilters Component
 * Collapsible filter panel for leads
 */
import { useState, useEffect } from "react";
import {
  Search,
  Filter,
  ChevronDown,
  ChevronUp,
  X,
  Thermometer,
  GitBranch,
  UserCircle,
  Phone,
  MessageCircle,
  FolderOpen,
  BookOpen,
} from "lucide-react";
import { firestoreLeadListsApi } from "../../../services/firestoreLeadLists";
import type { LeadList } from "../../../types/leadList";
import { UNASSIGNED_LIST_ID } from "../../../types/leadList";
import TagFilter from "./TagFilter";
import DateRangeFilter from "./DateRangeFilter";
import SavedFiltersDropdown from "./SavedFiltersDropdown";
import {
  type FilterState,
  type SortConfig,
  EMPTY_FILTER_STATE,
  hasActiveFilters,
  countActiveFilters,
} from "../../../types/savedFilter";
import {
  PIPELINE_STAGES,
  PROGRAM_STAGES,
  ECOMMERCE_STAGES,
  LEAD_SOURCES,
  type LeadStage,
  type LeadSource,
  type LeadTemperature,
  type PipelineType,
  type Lead,
} from "../../../types/lead";

interface AdvancedFiltersProps {
  filters: FilterState;
  sort: SortConfig;
  onFiltersChange: (filters: FilterState) => void;
  onSortChange: (sort: SortConfig) => void;
  userId: string;
  teamMembers?: Array<{ id: string; name: string }>;
  leads?: Lead[];
}

const PROGRAM_OPTIONS = [
  { id: 'Detox Your Health', label: 'Detox Your Health (DYH)' },
  { id: 'Know Your Health', label: 'Know Your Health (KYH)' },
  { id: 'Transform Your Health', label: 'Transform Your Health (TYH)' },
  { id: 'Sustain Your Health', label: 'Sustain Your Health (SYH)' },
  { id: '4-Day Boost', label: '4-Day Boost' },
  { id: '__workshop__', label: 'Workshop Registrations' },
];

const TEMPERATURES: Array<{ id: LeadTemperature; label: string; color: string }> = [
  { id: 'hot', label: 'Hot', color: '#EF4444' },
  { id: 'warm', label: 'Warm', color: '#F59E0B' },
  { id: 'cold', label: 'Cold', color: '#3B82F6' },
];

export default function AdvancedFilters({
  filters,
  sort,
  onFiltersChange,
  onSortChange,
  userId,
  teamMembers = [],
  leads,
}: AdvancedFiltersProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [searchValue, setSearchValue] = useState(filters.search);
  const [lists, setLists] = useState<LeadList[]>([]);

  // Load lists on mount
  useEffect(() => {
    const loadLists = async () => {
      try {
        const data = await firestoreLeadListsApi.list();
        setLists(data);
      } catch (error) {
        console.error("Error loading lists:", error);
      }
    };
    loadLists();
  }, []);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchValue !== filters.search) {
        onFiltersChange({ ...filters, search: searchValue });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchValue]);

  // Update search when filters change externally
  useEffect(() => {
    setSearchValue(filters.search);
  }, [filters.search]);

  const handleClearAll = () => {
    onFiltersChange(EMPTY_FILTER_STATE);
    setSearchValue("");
  };

  const handleLoadFilter = (newFilters: FilterState, newSort: SortConfig) => {
    onFiltersChange(newFilters);
    onSortChange(newSort);
    setSearchValue(newFilters.search);
  };

  const activeFilterCount = countActiveFilters(filters);
  const hasFilters = hasActiveFilters(filters);

  return (
    <div className="space-y-3">
      {/* Main filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search leads..."
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
              bg-white dark:bg-dark-bg text-gray-900 dark:text-white
              focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
          />
          {searchValue && (
            <button
              onClick={() => {
                setSearchValue("");
                onFiltersChange({ ...filters, search: "" });
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Quick filters */}
        <TagFilter
          selectedTags={filters.tags}
          onChange={(tags) => onFiltersChange({ ...filters, tags })}
          leads={leads}
        />

        <DateRangeFilter
          value={filters.dateRange}
          onChange={(dateRange) => onFiltersChange({ ...filters, dateRange })}
        />

        {/* Expand/collapse toggle */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors
            ${isExpanded || hasFilters
              ? "border-brand-primary bg-brand-primary/5 text-brand-primary"
              : "border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:border-gray-300"
            }`}
        >
          <Filter className="w-4 h-4" />
          <span className="text-sm">
            Filters
            {activeFilterCount > 0 && ` (${activeFilterCount})`}
          </span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>

        {/* Saved filters */}
        <SavedFiltersDropdown
          userId={userId}
          currentFilters={filters}
          currentSort={sort}
          onLoadFilter={handleLoadFilter}
        />

        {/* Clear all */}
        {hasFilters && (
          <button
            onClick={handleClearAll}
            className="text-sm text-gray-500 hover:text-red-500 flex items-center gap-1"
          >
            <X className="w-4 h-4" />
            Clear all
          </button>
        )}
      </div>

      {/* Expanded filters */}
      {isExpanded && (
        <div className="p-4 bg-gray-50 dark:bg-dark-bg rounded-lg border border-gray-200 dark:border-dark-border space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Pipeline filter */}
            <div>
              <label className="flex items-center gap-1 text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <GitBranch className="w-4 h-4" />
                Pipeline
              </label>
              <select
                value={filters.pipeline || ""}
                onChange={(e) => {
                  const pipeline = e.target.value as PipelineType | "";
                  onFiltersChange({
                    ...filters,
                    pipeline: pipeline || null,
                    stage: [], // Reset stage filter when pipeline changes
                  });
                }}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white text-sm
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50 mb-2"
              >
                <option value="">All Pipelines</option>
                <option value="program">Program</option>
                <option value="ecommerce">E-commerce</option>
              </select>

              {/* Stage filter (filtered by pipeline) */}
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {(filters.pipeline
                  ? PIPELINE_STAGES[filters.pipeline]
                  : [...PROGRAM_STAGES, ...ECOMMERCE_STAGES.filter(s => !PROGRAM_STAGES.some(ps => ps.id === s.id))]
                ).map((stage) => (
                  <label
                    key={stage.id}
                    className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-dark-bgSecondary cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={filters.stage.includes(stage.id as LeadStage)}
                      onChange={(e) => {
                        const newStages = e.target.checked
                          ? [...filters.stage, stage.id as LeadStage]
                          : filters.stage.filter((s) => s !== stage.id);
                        onFiltersChange({ ...filters, stage: newStages });
                      }}
                      className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                    />
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: stage.color }}
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {stage.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Source filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Source
              </label>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {LEAD_SOURCES.map((source) => (
                  <label
                    key={source.id}
                    className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-dark-bgSecondary cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={filters.source.includes(source.id)}
                      onChange={(e) => {
                        const newSources = e.target.checked
                          ? [...filters.source, source.id]
                          : filters.source.filter((s) => s !== source.id);
                        onFiltersChange({ ...filters, source: newSources });
                      }}
                      className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {source.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Temperature filter */}
            <div>
              <label className="flex items-center gap-1 text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <Thermometer className="w-4 h-4" />
                Temperature
              </label>
              <div className="space-y-1">
                {TEMPERATURES.map((temp) => (
                  <label
                    key={temp.id}
                    className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-dark-bgSecondary cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={filters.temperature.includes(temp.id)}
                      onChange={(e) => {
                        const newTemps = e.target.checked
                          ? [...filters.temperature, temp.id]
                          : filters.temperature.filter((t) => t !== temp.id);
                        onFiltersChange({ ...filters, temperature: newTemps });
                      }}
                      className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                    />
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: temp.color }}
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {temp.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Assigned to filter */}
            <div>
              <label className="flex items-center gap-1 text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <UserCircle className="w-4 h-4" />
                Assigned To
              </label>
              <select
                value={filters.assignedTo || ""}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    assignedTo: e.target.value || null,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white text-sm
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              >
                <option value="">All</option>
                <option value="unassigned">Unassigned</option>
                {teamMembers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>

            {/* List filter */}
            <div>
              <label className="flex items-center gap-1 text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <FolderOpen className="w-4 h-4" />
                List
              </label>
              <select
                value={filters.listId || ""}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    listId: e.target.value || null,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                  bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white text-sm
                  focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
              >
                <option value="">All Lists</option>
                <option value={UNASSIGNED_LIST_ID}>Uncategorized</option>
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Program / Workshop filter */}
            <div>
              <label className="flex items-center gap-1 text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                <BookOpen className="w-4 h-4" />
                Program / Workshop
              </label>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {PROGRAM_OPTIONS.map((program) => (
                  <label
                    key={program.id}
                    className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-100 dark:hover:bg-dark-bgSecondary cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={filters.programFilter?.includes(program.id) || false}
                      onChange={(e) => {
                        const current = filters.programFilter || [];
                        const newPrograms = e.target.checked
                          ? [...current, program.id]
                          : current.filter((p) => p !== program.id);
                        onFiltersChange({ ...filters, programFilter: newPrograms });
                      }}
                      className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                      {program.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Additional filters row */}
          <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-gray-200 dark:border-dark-border">
            {/* Has phone */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.hasPhone === true}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    hasPhone: e.target.checked ? true : null,
                  })
                }
                className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
              />
              <Phone className="w-4 h-4 text-gray-500" />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Has phone number
              </span>
            </label>

            {/* WhatsApp opt-in */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.whatsappOptIn === true}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    whatsappOptIn: e.target.checked ? true : null,
                  })
                }
                className="rounded border-gray-300 text-green-500 focus:ring-green-500"
              />
              <MessageCircle className="w-4 h-4 text-green-500" />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                WhatsApp opted-in
              </span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
