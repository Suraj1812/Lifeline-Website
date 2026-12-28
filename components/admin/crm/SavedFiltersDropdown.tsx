/**
 * SavedFiltersDropdown Component
 * Save and load filter presets
 */
import { useState, useRef, useEffect } from "react";
import { Bookmark, ChevronDown, Save, Trash2, Globe, User, X } from "lucide-react";
import { firestoreSavedFiltersApi } from "../../../services/firestoreSavedFilters";
import type { SavedFilter, FilterState, SortConfig } from "../../../types/savedFilter";

interface SavedFiltersDropdownProps {
  userId: string;
  currentFilters: FilterState;
  currentSort: SortConfig;
  onLoadFilter: (filters: FilterState, sort: SortConfig) => void;
}

export default function SavedFiltersDropdown({
  userId,
  currentFilters,
  currentSort,
  onLoadFilter,
}: SavedFiltersDropdownProps) {
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [saveAsGlobal, setSaveAsGlobal] = useState(false);
  const [saving, setSaving] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadFilters();
  }, [userId]);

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

  const loadFilters = async () => {
    try {
      setLoading(true);
      const filters = await firestoreSavedFiltersApi.listForUser(userId);
      setSavedFilters(filters);
    } catch (error) {
      console.error("Error loading saved filters:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!saveName.trim()) return;

    try {
      setSaving(true);
      await firestoreSavedFiltersApi.create({
        name: saveName.trim(),
        userId,
        isGlobal: saveAsGlobal,
        filters: currentFilters,
        sortBy: currentSort.field,
        sortDirection: currentSort.direction,
      });
      await loadFilters();
      setShowSaveModal(false);
      setSaveName("");
      setSaveAsGlobal(false);
    } catch (error) {
      console.error("Error saving filter:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await firestoreSavedFiltersApi.delete(id);
      await loadFilters();
    } catch (error) {
      console.error("Error deleting filter:", error);
    }
  };

  const handleLoad = (filter: SavedFilter) => {
    onLoadFilter(
      filter.filters,
      {
        field: filter.sortBy || 'createdAt',
        direction: filter.sortDirection || 'desc',
      }
    );
    setIsOpen(false);
  };

  // Separate user's filters from global filters
  const myFilters = savedFilters.filter((f) => f.userId === userId);
  const globalFilters = savedFilters.filter((f) => f.isGlobal && f.userId !== userId);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
          text-gray-700 dark:text-gray-300 hover:border-gray-300 transition-colors"
      >
        <Bookmark className="w-4 h-4" />
        <span className="text-sm">Saved Filters</span>
        <ChevronDown className="w-4 h-4" />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute top-full right-0 mt-1 w-64 bg-white dark:bg-dark-bgSecondary rounded-lg border border-gray-200 dark:border-dark-border shadow-lg z-20">
          {/* Save current filter button */}
          <div className="p-2 border-b border-gray-100 dark:border-dark-border">
            <button
              onClick={() => {
                setShowSaveModal(true);
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded
                bg-brand-primary/10 text-brand-primary hover:bg-brand-primary/20 transition-colors"
            >
              <Save className="w-4 h-4" />
              Save Current Filters
            </button>
          </div>

          {/* Filters list */}
          <div className="max-h-64 overflow-y-auto">
            {loading ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                Loading...
              </p>
            ) : savedFilters.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
                No saved filters yet
              </p>
            ) : (
              <>
                {/* My Filters */}
                {myFilters.length > 0 && (
                  <div className="p-2">
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1 flex items-center gap-1">
                      <User className="w-3 h-3" />
                      My Filters
                    </p>
                    {myFilters.map((filter) => (
                      <FilterItem
                        key={filter.id}
                        filter={filter}
                        onLoad={() => handleLoad(filter)}
                        onDelete={() => handleDelete(filter.id)}
                        canDelete={true}
                      />
                    ))}
                  </div>
                )}

                {/* Global Filters */}
                {globalFilters.length > 0 && (
                  <div className="p-2 border-t border-gray-100 dark:border-dark-border">
                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1 flex items-center gap-1">
                      <Globe className="w-3 h-3" />
                      Shared Filters
                    </p>
                    {globalFilters.map((filter) => (
                      <FilterItem
                        key={filter.id}
                        filter={filter}
                        onLoad={() => handleLoad(filter)}
                        onDelete={() => {}}
                        canDelete={false}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Save Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-sm w-full shadow-xl">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Save Filter
              </h3>
              <button
                onClick={() => setShowSaveModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Filter Name
                </label>
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder="e.g., Hot Leads This Month"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                    bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                    focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                />
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  id="saveAsGlobal"
                  checked={saveAsGlobal}
                  onChange={(e) => setSaveAsGlobal(e.target.checked)}
                  className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                />
                <label htmlFor="saveAsGlobal" className="text-sm text-gray-700 dark:text-gray-300">
                  Share with all team members
                </label>
              </div>
            </div>
            <div className="flex gap-3 p-4 border-t border-gray-200 dark:border-dark-border">
              <button
                onClick={() => setShowSaveModal(false)}
                className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                  text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!saveName.trim() || saving}
                className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg
                  hover:bg-opacity-90 disabled:opacity-50 transition-colors"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Filter item component
interface FilterItemProps {
  filter: SavedFilter;
  onLoad: () => void;
  onDelete: () => void;
  canDelete: boolean;
}

function FilterItem({ filter, onLoad, onDelete, canDelete }: FilterItemProps) {
  return (
    <div className="flex items-center gap-2 group">
      <button
        onClick={onLoad}
        className="flex-1 text-left px-2 py-1.5 rounded text-sm text-gray-700 dark:text-gray-300
          hover:bg-gray-100 dark:hover:bg-dark-bg transition-colors truncate"
      >
        {filter.name}
      </button>
      {canDelete && (
        <button
          onClick={onDelete}
          className="p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
