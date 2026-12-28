/**
 * Leads List Page
 * Searchable, filterable table of all leads with bulk actions and pagination
 * Supports List View and Board View (kanban) with toggle
 */
import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Search,
  Plus,
  Download,
  Upload,
  Phone,
  MessageSquare,
  Mail,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Settings,
  FolderOpen,
  List,
  LayoutGrid,
  Clock,
  Save,
  X,
  Bookmark,
  Sparkles,
} from "lucide-react";
import { collection as fsCollection, addDoc, serverTimestamp } from "firebase/firestore";
import { useAuth } from "../../contexts/AuthContext";
import { useRegion } from "../../contexts/RegionContext";
import { db } from "../../services/firebase";
import { getRegionCollections } from "../../services/collectionNames";
import { toCSV, downloadCSV, isoDateTime, todayISO } from "../../services/csvExport";
import { isNewCrmEnabled } from "../../services/featureFlags";
import { useToast } from "../../contexts/ToastContext";
import { firestoreLeadsApi } from "../../services/firestoreLeads";
import { firestoreLeadListsApi } from "../../services/firestoreLeadLists";
import type { LeadList } from "../../types/leadList";
import { UNASSIGNED_LIST_ID } from "../../types/leadList";
import type { Lead, LeadStage, LeadSource, LeadTemperature, PipelineType } from "../../types/lead";
import {
  getTemperatureConfig,
  getStageConfig,
  getSourceConfig,
  formatLeadName,
  PIPELINE_STAGES,
} from "../../types/lead";
import type { FilterState, SortConfig } from "../../types/savedFilter";
import {
  DEFAULT_FILTER_STATE,
  serializeFiltersToURL,
  deserializeFiltersFromURL,
} from "../../types/savedFilter";
import { usePagination } from "../../hooks/usePagination";
import { Pagination } from "../../components/ui";
import AddLeadModal from "../../components/admin/crm/AddLeadModal";
import LeadQuickView from "../../components/admin/crm/LeadQuickView";
import SendEmailModal from "../../components/admin/crm/SendEmailModal";
import SendWhatsAppModal from "../../components/admin/crm/SendWhatsAppModal";
import LogCallModal from "../../components/admin/crm/LogCallModal";
import AddNoteModal from "../../components/admin/crm/AddNoteModal";
import { StageBadge } from "../../components/admin/crm/StageSelector";
import { LeadScoreBar } from "../../components/admin/crm/LeadScoreBadge";
import AdvancedFilters from "../../components/admin/crm/AdvancedFilters";
import BulkActionsToolbar from "../../components/admin/crm/BulkActionsToolbar";
import LeadCSVImportModal from "../../components/admin/crm/LeadCSVImportModal";

// Lazy-load the pipeline kanban board (only needed if user switches to board view)
import React from "react";
const PipelineBoardView = React.lazy(() => import("./PipelinePage"));

// ---- View toggle type ----
type ViewMode = "list" | "board";
const VIEW_MODE_KEY = "leads-view-mode";

// ---- Preset filter views ----
interface PresetView {
  name: string;
  filters: Partial<FilterState>;
}

const PRESET_VIEWS: PresetView[] = [
  { name: "Hot Leads", filters: { temperature: ["hot"] as LeadTemperature[], stage: ["new", "contacted", "qualified"] as LeadStage[] } },
  { name: "Stale Leads", filters: {} }, // special: handled via staleDays logic
  { name: "Workshop Attendees", filters: { tags: ["workshop-registrant"], stage: ["new", "contacted"] as LeadStage[] } },
  { name: "All Leads", filters: {} },
];

// Key for custom saved views in localStorage
const SAVED_VIEWS_KEY = "leads-saved-views";

interface SavedView {
  id: string;
  name: string;
  filters: FilterState;
}

// ---- Helpers ----
/** Returns a human-readable relative time string ("just now", "3d ago", etc.) */
function relativeTime(isoDate: string | undefined): string {
  if (!isoDate) return "";
  const now = Date.now();
  const then = new Date(isoDate).getTime();
  const diffMs = now - then;
  if (diffMs < 0) return "just now";

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;

  const years = Math.floor(months / 12);
  return `${years}y ago`;
}

/** Number of days since the lead entered the current stage */
function daysInStage(stageChangedAt: string | undefined): number {
  if (!stageChangedAt) return 0;
  const diffMs = Date.now() - new Date(stageChangedAt).getTime();
  return Math.max(0, Math.floor(diffMs / 86_400_000));
}

/** Guess last activity type from available data */
function lastActivityLabel(lead: Lead): string {
  if (lead.lastContactedAt) {
    // We don't have the activity type stored on the lead, so show generic "Contact"
    return "Contact";
  }
  return "Updated";
}

// Sortable column type
type SortableColumn = 'name' | 'email' | 'createdAt' | 'updatedAt' | 'lastContactedAt' | 'score' | 'stage';

export default function LeadsPage() {
  const { user, userProfile } = useAuth();
  const { activeRegion } = useRegion();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Data state
  const [leads, setLeads] = useState<Lead[]>([]);
  const [lists, setLists] = useState<LeadList[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter state (initialized from URL params)
  const [filters, setFilters] = useState<FilterState>(() => {
    const urlFilters = deserializeFiltersFromURL(searchParams);
    return { ...DEFAULT_FILTER_STATE, ...urlFilters };
  });

  // Sort state
  const [sortConfig, setSortConfig] = useState<SortConfig>(() => {
    const field = searchParams.get("sortBy") || "updatedAt";
    const direction = (searchParams.get("sortDirection") as "asc" | "desc") || "desc";
    return { field, direction };
  });

  // Selection state - using Set of IDs for cross-page selection
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(new Set());

  // Modal state
  const [showAddLead, setShowAddLead] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showQuickView, setShowQuickView] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);

  // View mode (list vs board)
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      return (localStorage.getItem(VIEW_MODE_KEY) as ViewMode) || "list";
    } catch {
      return "list";
    }
  });

  // Active preset view tracking
  const [activePreset, setActivePreset] = useState<string | null>(null);

  // Custom saved views (localStorage)
  const [savedViews, setSavedViews] = useState<SavedView[]>(() => {
    try {
      const stored = localStorage.getItem(SAVED_VIEWS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [showSaveViewInput, setShowSaveViewInput] = useState(false);
  const [newViewName, setNewViewName] = useState("");

  useEffect(() => {
    loadLeads();
  }, []);

  // Update URL params when filters or sort change
  useEffect(() => {
    const params = serializeFiltersToURL(filters);
    if (sortConfig.field !== "updatedAt") {
      params.set("sortBy", sortConfig.field);
    }
    if (sortConfig.direction !== "desc") {
      params.set("sortDirection", sortConfig.direction);
    }
    setSearchParams(params);
  }, [filters, sortConfig]);

  const loadLeads = async () => {
    try {
      setLoading(true);
      const [{ leads }, loadedLists] = await Promise.all([
        firestoreLeadsApi.list(),
        firestoreLeadListsApi.list(),
      ]);
      setLeads(leads);
      setLists(loadedLists);
    } catch (error) {
      console.error("Error loading leads:", error);
    } finally {
      setLoading(false);
    }
  };

  // Filter and sort leads
  const filteredLeads = useMemo(() => {
    let filtered = [...leads];

    // Apply search filter
    if (filters.search) {
      const query = filters.search.toLowerCase();
      filtered = filtered.filter(
        (lead) =>
          lead.firstName.toLowerCase().includes(query) ||
          lead.lastName.toLowerCase().includes(query) ||
          lead.email.toLowerCase().includes(query) ||
          (lead.phone && lead.phone.includes(query))
      );
    }

    // Apply pipeline filter
    if (filters.pipeline) {
      filtered = filtered.filter((lead) => lead.pipeline === filters.pipeline);
    }

    // Apply stage filter
    if (filters.stage.length > 0) {
      filtered = filtered.filter((lead) => filters.stage.includes(lead.stage));
    }

    // Apply source filter
    if (filters.source.length > 0) {
      filtered = filtered.filter((lead) => filters.source.includes(lead.source));
    }

    // Apply temperature filter
    if (filters.temperature.length > 0) {
      filtered = filtered.filter((lead) => filters.temperature.includes(lead.temperature));
    }

    // Apply tags filter (OR logic - lead has any of the selected tags)
    if (filters.tags.length > 0) {
      filtered = filtered.filter((lead) =>
        filters.tags.some((tag) => lead.tags?.includes(tag))
      );
    }

    // Apply program/workshop filter
    if (filters.programFilter && filters.programFilter.length > 0) {
      filtered = filtered.filter((lead) => {
        const hasWorkshopFilter = filters.programFilter.includes('__workshop__');
        const programFilters = filters.programFilter.filter(p => p !== '__workshop__');

        // Check workshop match
        if (hasWorkshopFilter && (lead.source === 'workshop-subscription' || lead.source === 'workshop-registration')) {
          return true;
        }

        // Check program match by sourceDetail (case-insensitive includes)
        if (programFilters.length > 0 && lead.sourceDetail) {
          return programFilters.some(p =>
            lead.sourceDetail!.toLowerCase().includes(p.toLowerCase())
          );
        }

        return false;
      });
    }

    // Apply assigned to filter
    if (filters.assignedTo) {
      filtered = filtered.filter((lead) => lead.assignedTo === filters.assignedTo);
    }

    // Apply date range filter
    if (filters.dateRange) {
      const { field, start, end } = filters.dateRange;
      filtered = filtered.filter((lead) => {
        const dateValue = lead[field as keyof Lead] as string | undefined;
        if (!dateValue) return false;
        const date = new Date(dateValue);
        if (start && date < new Date(start)) return false;
        if (end && date > new Date(end + "T23:59:59")) return false;
        return true;
      });
    }

    // Apply list filter
    if (filters.listId === UNASSIGNED_LIST_ID) {
      filtered = filtered.filter((lead) => !lead.listId);
    } else if (filters.listId) {
      filtered = filtered.filter((lead) => lead.listId === filters.listId);
    }

    // Apply hasPhone filter
    if (filters.hasPhone !== null) {
      filtered = filtered.filter((lead) => {
        const hasPhone = lead.phone && lead.phone.trim() !== "";
        return filters.hasPhone ? hasPhone : !hasPhone;
      });
    }

    // Apply whatsappOptIn filter
    if (filters.whatsappOptIn !== null) {
      filtered = filtered.filter((lead) => lead.whatsappOptIn === filters.whatsappOptIn);
    }

    // Apply custom field filters
    if (Object.keys(filters.customFields).length > 0) {
      filtered = filtered.filter((lead) => {
        for (const [key, value] of Object.entries(filters.customFields)) {
          if (value === undefined || value === null || value === "") continue;
          const leadValue = lead.customFields?.[key];
          if (Array.isArray(value)) {
            // Multi-select: check if lead value contains any of the selected values
            if (!Array.isArray(leadValue)) return false;
            if (!value.some((v) => leadValue.includes(v))) return false;
          } else if (typeof value === "boolean") {
            if (leadValue !== value) return false;
          } else {
            // String/number comparison
            if (leadValue !== value) return false;
          }
        }
        return true;
      });
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortConfig.field) {
        case "name":
          aValue = `${a.firstName} ${a.lastName}`.toLowerCase();
          bValue = `${b.firstName} ${b.lastName}`.toLowerCase();
          break;
        case "email":
          aValue = a.email.toLowerCase();
          bValue = b.email.toLowerCase();
          break;
        case "createdAt":
          aValue = new Date(a.createdAt).getTime();
          bValue = new Date(b.createdAt).getTime();
          break;
        case "updatedAt":
          aValue = new Date(a.updatedAt).getTime();
          bValue = new Date(b.updatedAt).getTime();
          break;
        case "lastContactedAt":
          aValue = a.lastContactedAt ? new Date(a.lastContactedAt).getTime() : 0;
          bValue = b.lastContactedAt ? new Date(b.lastContactedAt).getTime() : 0;
          break;
        case "score":
          aValue = a.score;
          bValue = b.score;
          break;
        case "stage":
          const stageOrder = ["new", "contacted", "qualified", "proposal", "negotiation", "won", "lost"];
          aValue = stageOrder.indexOf(a.stage);
          bValue = stageOrder.indexOf(b.stage);
          break;
        default:
          aValue = a.createdAt;
          bValue = b.createdAt;
      }

      if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
      // Tiebreaker: sort by ID for stability
      return a.id.localeCompare(b.id);
    });

    return filtered;
  }, [leads, filters, sortConfig]);

  // Pagination
  const {
    items: paginatedLeads,
    state: paginationState,
    goToPage,
    goToNextPage,
    goToPrevPage,
    goToFirstPage,
    goToLastPage,
    setPageSize,
    visiblePageNumbers,
  } = usePagination({ items: filteredLeads });

  // Resolve selected IDs to Lead objects (for bulk actions)
  const selectedLeads = useMemo(() => {
    return leads.filter((lead) => selectedLeadIds.has(lead.id));
  }, [leads, selectedLeadIds]);

  // Selection handlers - now works with Set<string> for cross-page selection
  const handleSelectAll = () => {
    // Select/deselect all leads on current page only
    const currentPageIds = new Set(paginatedLeads.map((l) => l.id));
    const allCurrentPageSelected = paginatedLeads.every((l) => selectedLeadIds.has(l.id));

    if (allCurrentPageSelected) {
      // Deselect all on current page
      setSelectedLeadIds((prev) => {
        const next = new Set(prev);
        currentPageIds.forEach((id) => next.delete(id));
        return next;
      });
    } else {
      // Select all on current page
      setSelectedLeadIds((prev) => {
        const next = new Set(prev);
        currentPageIds.forEach((id) => next.add(id));
        return next;
      });
    }
  };

  const handleSelectLead = (lead: Lead) => {
    setSelectedLeadIds((prev) => {
      const next = new Set(prev);
      if (next.has(lead.id)) {
        next.delete(lead.id);
      } else {
        next.add(lead.id);
      }
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedLeadIds(new Set());
  };

  // Sort handler
  const handleSort = (column: SortableColumn) => {
    const dateColumns: SortableColumn[] = ['createdAt', 'updatedAt', 'lastContactedAt'];
    const defaultDirection = dateColumns.includes(column) ? 'desc' : 'asc';
    setSortConfig((prev) => ({
      field: column,
      direction: prev.field === column
        ? (prev.direction === 'asc' ? 'desc' : 'asc')
        : defaultDirection,
    }));
  };

  const getSortIcon = (column: SortableColumn) => {
    if (sortConfig.field !== column) {
      return <ArrowUpDown className="w-3 h-3 text-gray-400" />;
    }
    return sortConfig.direction === "asc" ? (
      <ArrowUp className="w-3 h-3 text-brand-primary" />
    ) : (
      <ArrowDown className="w-3 h-3 text-brand-primary" />
    );
  };

  const handleExportCSV = () => {
    if (filteredLeads.length === 0) {
      toast.info("No leads to export");
      return;
    }

    const headers = [
      "First Name",
      "Last Name",
      "Email",
      "Phone",
      "Program Interest",
      "Source",
      "Pipeline",
      "Stage",
      "Temperature",
      "Score",
      "Tags",
      "Assigned To",
      "Created At (ISO)",
      "Last Contacted At (ISO)",
      "Follow-up Count",
    ];

    // Tags joined with "|" because tag names can legitimately contain ";"
    const rows: (string | number | null | undefined)[][] = filteredLeads.map((lead) => [
      lead.firstName,
      lead.lastName,
      lead.email,
      lead.phone ?? "",
      lead.programInterest ?? "",
      lead.source,
      lead.pipeline,
      lead.stage,
      lead.temperature,
      lead.score,
      lead.tags?.join("|") ?? "",
      lead.assignedToName ?? lead.assignedTo ?? "",
      isoDateTime(lead.createdAt),
      isoDateTime(lead.lastContactedAt),
      lead.followUpCount ?? 0,
    ]);

    const csv = toCSV(headers, rows);
    downloadCSV(`leads-${todayISO()}.csv`, csv);

    // Audit log — staging + region aware; metadata only, no PHI.
    if (db && user) {
      const collections = getRegionCollections(activeRegion);
      const filterSummary = {
        search: filters.search || "",
        pipeline: filters.pipeline || "",
        stage: filters.stage,
        source: filters.source,
        temperature: filters.temperature,
        tagCount: filters.tags.length,
        listId: filters.listId || "",
      };
      addDoc(fsCollection(db, collections.adminExports), {
        adminId: user.uid,
        adminEmail: user.email ?? "",
        action: "leads_export",
        filters: filterSummary,
        region: activeRegion,
        rowCount: filteredLeads.length,
        exportedAt: serverTimestamp(),
        userAgent: navigator.userAgent,
      }).catch((err) => console.error("admin export audit log failed", err));
    }

    toast.success("Export complete", `${filteredLeads.length} lead(s) exported`);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const handleLeadClick = (lead: Lead) => {
    setSelectedLead(lead);
    setShowQuickView(true);
  };

  // View mode toggle
  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_MODE_KEY, mode);
    } catch {
      // localStorage not available
    }
  }, []);

  // Quick stage change handler
  const handleQuickStageChange = useCallback(async (lead: Lead, newStage: LeadStage) => {
    if (newStage === lead.stage) return;
    try {
      await firestoreLeadsApi.changeStage(
        lead.id,
        newStage,
        user?.uid || "",
        userProfile?.displayName || "Admin"
      );
      // Optimistically update local state
      setLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id
            ? { ...l, stage: newStage, stageChangedAt: new Date().toISOString() }
            : l
        )
      );
    } catch (error) {
      console.error("Error changing stage:", error);
    }
  }, [user?.uid, userProfile?.displayName]);

  // Preset view handler
  const handlePresetClick = useCallback((preset: PresetView) => {
    if (activePreset === preset.name) {
      // Deactivate preset
      setActivePreset(null);
      setFilters({ ...DEFAULT_FILTER_STATE, listId: filters.listId });
      return;
    }
    setActivePreset(preset.name);

    if (preset.name === "Stale Leads") {
      // Special: filter by stageChangedAt older than 14 days
      // We use dateRange to approximate this
      const fourteenDaysAgo = new Date();
      fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
      setFilters({
        ...DEFAULT_FILTER_STATE,
        listId: filters.listId,
        dateRange: {
          field: "updatedAt",
          start: null,
          end: fourteenDaysAgo.toISOString().split("T")[0],
        },
      });
      return;
    }

    if (preset.name === "All Leads") {
      setFilters({ ...DEFAULT_FILTER_STATE, listId: null });
      return;
    }

    setFilters({
      ...DEFAULT_FILTER_STATE,
      listId: filters.listId,
      ...preset.filters,
    } as FilterState);
  }, [activePreset, filters.listId]);

  // Custom saved view handlers
  const handleSaveView = useCallback(() => {
    if (!newViewName.trim()) return;
    const view: SavedView = {
      id: Date.now().toString(),
      name: newViewName.trim(),
      filters: { ...filters },
    };
    const updated = [...savedViews, view];
    setSavedViews(updated);
    try {
      localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(updated));
    } catch {
      // localStorage not available
    }
    setNewViewName("");
    setShowSaveViewInput(false);
  }, [newViewName, filters, savedViews]);

  const handleLoadSavedView = useCallback((view: SavedView) => {
    setActivePreset(null);
    setFilters(view.filters);
  }, []);

  const handleDeleteSavedView = useCallback((viewId: string) => {
    const updated = savedViews.filter((v) => v.id !== viewId);
    setSavedViews(updated);
    try {
      localStorage.setItem(SAVED_VIEWS_KEY, JSON.stringify(updated));
    } catch {
      // localStorage not available
    }
  }, [savedViews]);

  const hasActiveFilters =
    filters.search ||
    filters.stage.length > 0 ||
    filters.source.length > 0 ||
    filters.temperature.length > 0 ||
    filters.tags.length > 0 ||
    filters.listId ||
    filters.assignedTo ||
    filters.dateRange ||
    filters.hasPhone !== null ||
    filters.whatsappOptIn !== null ||
    Object.keys(filters.customFields).length > 0;

  // Calculate lead counts per list
  const getLeadCountForList = (listId: string | null) => {
    if (listId === null) {
      return leads.length; // All leads
    }
    if (listId === UNASSIGNED_LIST_ID) {
      return leads.filter((l) => !l.listId).length; // Uncategorized
    }
    return leads.filter((l) => l.listId === listId).length;
  };

  // Handle list tab click
  const handleListTabClick = (listId: string | null) => {
    setFilters((prev) => ({ ...prev, listId }));
    setSelectedLeadIds(new Set()); // Clear selection when switching lists
  };

  // Check if all leads on current page are selected
  const allCurrentPageSelected = paginatedLeads.length > 0 && paginatedLeads.every((l) => selectedLeadIds.has(l.id));
  const someCurrentPageSelected = paginatedLeads.some((l) => selectedLeadIds.has(l.id));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Leads
            {selectedLeadIds.size > 0 && (
              <span className="ml-2 text-base font-normal text-brand-primary">
                ({selectedLeadIds.size} selected)
              </span>
            )}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {filteredLeads.length} of {leads.length} leads
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center bg-gray-100 dark:bg-dark-bg rounded-lg p-0.5">
            <button
              onClick={() => handleViewModeChange("list")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5
                ${viewMode === "list"
                  ? "bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                }`}
            >
              <List className="w-4 h-4" />
              List
            </button>
            <button
              onClick={() => handleViewModeChange("board")}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5
                ${viewMode === "board"
                  ? "bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                }`}
            >
              <LayoutGrid className="w-4 h-4" />
              Board
            </button>
          </div>

          <div className="w-px h-6 bg-gray-200 dark:bg-dark-border" />

          {isNewCrmEnabled() && (
            <button
              onClick={() => navigate("/admin/crm/contacts")}
              className="px-3 py-2 bg-[#2d8cff] text-white rounded-lg hover:bg-[#1f6fe5]
                transition-colors flex items-center gap-2 text-sm font-medium"
              title="Open the new Ontraport-style CRM"
            >
              <Sparkles className="w-4 h-4" />
              New CRM
            </button>
          )}

          <button
            onClick={() => navigate("/admin/crm/settings")}
            className="px-3 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              rounded-lg transition-colors flex items-center gap-2"
            title="CRM Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={handleExportCSV}
            className="px-3 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              rounded-lg transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <button
            onClick={() => setShowImportModal(true)}
            className="px-3 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              rounded-lg transition-colors flex items-center gap-2"
          >
            <Upload className="w-4 h-4" />
            Import
          </button>
          <button
            onClick={() => setShowAddLead(true)}
            className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
              transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Lead
          </button>
        </div>
      </div>

      {/* List Tabs */}
      {lists.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {/* All Leads tab */}
          <button
            onClick={() => handleListTabClick(null)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
              ${!filters.listId
                ? "bg-brand-primary text-white"
                : "bg-gray-100 dark:bg-dark-bg text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border"
              }`}
          >
            <FolderOpen className="w-4 h-4" />
            All Leads
            <span className={`px-1.5 py-0.5 rounded text-xs ${
              !filters.listId
                ? "bg-white/20 text-white"
                : "bg-gray-200 dark:bg-dark-border text-gray-600 dark:text-gray-400"
            }`}>
              {getLeadCountForList(null)}
            </span>
          </button>

          {/* Uncategorized tab */}
          <button
            onClick={() => handleListTabClick(UNASSIGNED_LIST_ID)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
              ${filters.listId === UNASSIGNED_LIST_ID
                ? "bg-brand-primary text-white"
                : "bg-gray-100 dark:bg-dark-bg text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border"
              }`}
          >
            <FolderOpen className="w-4 h-4" />
            Uncategorized
            <span className={`px-1.5 py-0.5 rounded text-xs ${
              filters.listId === UNASSIGNED_LIST_ID
                ? "bg-white/20 text-white"
                : "bg-gray-200 dark:bg-dark-border text-gray-600 dark:text-gray-400"
            }`}>
              {getLeadCountForList(UNASSIGNED_LIST_ID)}
            </span>
          </button>

          {/* List tabs */}
          {lists.map((list) => (
            <button
              key={list.id}
              onClick={() => handleListTabClick(list.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
                ${filters.listId === list.id
                  ? "bg-brand-primary text-white"
                  : "bg-gray-100 dark:bg-dark-bg text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border"
                }`}
            >
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: list.color }}
              />
              {list.name}
              <span className={`px-1.5 py-0.5 rounded text-xs ${
                filters.listId === list.id
                  ? "bg-white/20 text-white"
                  : "bg-gray-200 dark:bg-dark-border text-gray-600 dark:text-gray-400"
              }`}>
                {getLeadCountForList(list.id)}
              </span>
            </button>
          ))}

        </div>
      )}

      {/* Preset Filter Views */}
      <div className="flex items-center gap-2 flex-wrap">
        {PRESET_VIEWS.map((preset) => (
          <button
            key={preset.name}
            onClick={() => handlePresetClick(preset)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors border
              ${activePreset === preset.name
                ? "bg-brand-primary text-white border-brand-primary"
                : "bg-white dark:bg-dark-bgSecondary text-gray-600 dark:text-gray-300 border-gray-200 dark:border-dark-border hover:border-brand-primary hover:text-brand-primary dark:hover:text-brand-primary"
              }`}
          >
            {preset.name}
          </button>
        ))}

        {/* Custom saved views */}
        {savedViews.map((view) => (
          <div key={view.id} className="relative group/saved flex items-center">
            <button
              onClick={() => handleLoadSavedView(view)}
              className="px-3 py-1.5 rounded-full text-sm font-medium transition-colors border
                bg-white dark:bg-dark-bgSecondary text-gray-600 dark:text-gray-300 border-gray-200 dark:border-dark-border hover:border-brand-primary hover:text-brand-primary dark:hover:text-brand-primary
                flex items-center gap-1.5"
            >
              <Bookmark className="w-3 h-3" />
              {view.name}
            </button>
            <button
              onClick={() => handleDeleteSavedView(view.id)}
              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-gray-400 dark:bg-gray-600 text-white
                flex items-center justify-center opacity-0 group-hover/saved:opacity-100 transition-opacity"
              title="Delete saved view"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}

        {/* Save current view button */}
        {showSaveViewInput ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSaveView(); if (e.key === "Escape") setShowSaveViewInput(false); }}
              placeholder="View name..."
              className="px-2 py-1 text-sm border border-gray-300 dark:border-dark-border rounded-lg
                bg-white dark:bg-dark-bg text-gray-900 dark:text-white w-32
                focus:outline-none focus:ring-1 focus:ring-brand-primary"
              autoFocus
            />
            <button
              onClick={handleSaveView}
              disabled={!newViewName.trim()}
              className="px-2 py-1 text-sm bg-brand-primary text-white rounded-lg disabled:opacity-50"
            >
              Save
            </button>
            <button
              onClick={() => { setShowSaveViewInput(false); setNewViewName(""); }}
              className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowSaveViewInput(true)}
            className="px-3 py-1.5 rounded-full text-sm font-medium transition-colors border border-dashed
              border-gray-300 dark:border-dark-border text-gray-400 dark:text-gray-500
              hover:border-brand-primary hover:text-brand-primary dark:hover:text-brand-primary
              flex items-center gap-1.5"
            title="Save current filters as a view"
          >
            <Save className="w-3 h-3" />
            Save View
          </button>
        )}
      </div>

      {/* Advanced Filters */}
      <AdvancedFilters
        filters={filters}
        sort={sortConfig}
        onFiltersChange={setFilters}
        onSortChange={setSortConfig}
        userId={user?.uid || ""}
        leads={leads}
      />

      {/* Board View */}
      {viewMode === "board" ? (
        <React.Suspense fallback={
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
          </div>
        }>
          <PipelineBoardView />
        </React.Suspense>
      ) : (
      <>
      {/* Leads Table */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="text-center py-12">
            <Search className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-600 dark:text-gray-400">
              {hasActiveFilters ? "No leads match your filters" : "No leads yet"}
            </p>
            {hasActiveFilters ? (
              <button
                onClick={() => setFilters(DEFAULT_FILTER_STATE)}
                className="mt-2 text-brand-primary hover:underline"
              >
                Clear filters
              </button>
            ) : (
              <button
                onClick={() => setShowAddLead(true)}
                className="mt-2 text-brand-primary hover:underline"
              >
                Add your first lead
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border">
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allCurrentPageSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = someCurrentPageSelected && !allCurrentPageSelected;
                      }}
                      onChange={handleSelectAll}
                      className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                      title={allCurrentPageSelected ? "Deselect all on this page" : "Select all on this page"}
                    />
                  </th>
                  <th className="px-4 py-3 text-left">
                    <button
                      onClick={() => handleSort("name")}
                      className="flex items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      Name
                      {getSortIcon("name")}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left">
                    <button
                      onClick={() => handleSort("email")}
                      className="flex items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      Contact
                      {getSortIcon("email")}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Source
                  </th>
                  <th className="px-4 py-3 text-left">
                    <button
                      onClick={() => handleSort("stage")}
                      className="flex items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      Stage
                      {getSortIcon("stage")}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left">
                    <button
                      onClick={() => handleSort("score")}
                      className="flex items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      Score
                      {getSortIcon("score")}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left">
                    <button
                      onClick={() => handleSort("updatedAt")}
                      className="flex items-center gap-1 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider hover:text-gray-700 dark:hover:text-gray-200"
                    >
                      Updated
                      {getSortIcon("updatedAt")}
                    </button>
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                {paginatedLeads.map((lead) => {
                  const tempConfig = getTemperatureConfig(lead.temperature);
                  const isSelected = selectedLeadIds.has(lead.id);
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => handleLeadClick(lead)}
                      className={`hover:bg-gray-50 dark:hover:bg-dark-bg cursor-pointer ${
                        isSelected ? "bg-brand-primary/5" : ""
                      }`}
                    >
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectLead(lead)}
                          className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className={tempConfig.color}>{tempConfig.emoji}</span>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">
                              {formatLeadName(lead)}
                            </p>
                            {lead.programInterest && (
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {lead.programInterest}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-gray-600 dark:text-gray-400">{lead.email}</p>
                        {lead.phone && (
                          <p className="text-xs text-gray-500 dark:text-gray-500 flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {lead.phone}
                            {lead.whatsappOptIn && (
                              <MessageSquare className="w-3 h-3 text-green-500 ml-1" />
                            )}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {getSourceConfig(lead.source).label}{lead.sourceDetail ? ` · ${lead.sourceDetail}` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StageBadge stage={lead.stage} pipeline={lead.pipeline} />
                      </td>
                      <td className="px-4 py-3 w-32">
                        <LeadScoreBar score={lead.score} />
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                        {formatDate(lead.updatedAt)}
                      </td>
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setSelectedLead(lead);
                              setShowEmailModal(true);
                            }}
                            className="p-1.5 text-gray-400 hover:text-brand-primary hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                            title="Send Email"
                          >
                            <Mail className="w-4 h-4" />
                          </button>
                          {lead.phone && (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedLead(lead);
                                  setShowCallModal(true);
                                }}
                                className="p-1.5 text-gray-400 hover:text-brand-primary hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                                title="Log Call"
                              >
                                <Phone className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedLead(lead);
                                  setShowWhatsAppModal(true);
                                }}
                                className="p-1.5 text-gray-400 hover:text-green-500 hover:bg-gray-100 dark:hover:bg-dark-bg rounded"
                                title="Send WhatsApp"
                              >
                                <MessageSquare className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && filteredLeads.length > 0 && (
          <div className="border-t border-gray-200 dark:border-dark-border">
            <Pagination
              state={paginationState}
              visiblePageNumbers={visiblePageNumbers}
              onPageChange={goToPage}
              onPageSizeChange={setPageSize}
              onFirstPage={goToFirstPage}
              onLastPage={goToLastPage}
              onPrevPage={goToPrevPage}
              onNextPage={goToNextPage}
            />
          </div>
        )}
      </div>

      {/* Bulk Actions Toolbar */}
      <BulkActionsToolbar
        selectedLeads={selectedLeads}
        onClearSelection={handleClearSelection}
        onRefresh={loadLeads}
        userId={user?.uid || ""}
        userName={userProfile?.displayName || "Admin"}
      />
      </>
      )}

      {/* Modals */}
      <AddLeadModal
        isOpen={showAddLead}
        onClose={() => setShowAddLead(false)}
        onSuccess={loadLeads}
        userId={user?.uid || ""}
      />

      <LeadCSVImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={loadLeads}
        userId={user?.uid || ""}
        userName={userProfile?.displayName || "Admin"}
      />

      <LeadQuickView
        lead={selectedLead}
        isOpen={showQuickView}
        onClose={() => {
          setShowQuickView(false);
          setSelectedLead(null);
        }}
        onOpenDetail={() => {
          if (selectedLead) {
            navigate(`/admin/crm/leads/${selectedLead.id}`);
          }
        }}
        onSendEmail={() => {
          setShowQuickView(false);
          setShowEmailModal(true);
        }}
        onLogCall={() => {
          setShowQuickView(false);
          setShowCallModal(true);
        }}
        onAddNote={() => {
          setShowQuickView(false);
          setShowNoteModal(true);
        }}
      />

      {selectedLead && (
        <>
          <SendEmailModal
            isOpen={showEmailModal}
            onClose={() => setShowEmailModal(false)}
            onSuccess={loadLeads}
            lead={selectedLead}
            userId={user?.uid || ""}
            userName={userProfile?.displayName || "Admin"}
          />

          <SendWhatsAppModal
            isOpen={showWhatsAppModal}
            onClose={() => setShowWhatsAppModal(false)}
            onSuccess={loadLeads}
            lead={selectedLead}
            userId={user?.uid || ""}
            userName={userProfile?.displayName || "Admin"}
          />

          <LogCallModal
            isOpen={showCallModal}
            onClose={() => setShowCallModal(false)}
            onSuccess={loadLeads}
            lead={selectedLead}
            userId={user?.uid || ""}
            userName={userProfile?.displayName || "Admin"}
          />

          <AddNoteModal
            isOpen={showNoteModal}
            onClose={() => setShowNoteModal(false)}
            onSuccess={() => {
              // Refresh quick view if open
              if (showQuickView) {
                loadLeads();
              }
            }}
            leadId={selectedLead.id}
            userId={user?.uid || ""}
            userName={userProfile?.displayName || "Admin"}
          />
        </>
      )}
    </div>
  );
}
