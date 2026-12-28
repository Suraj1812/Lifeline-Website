import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Calendar,
  List,
  Search,
  Filter,
  Home,
  Laptop,
  Users,
  MapPin,
  MoreVertical,
  Edit,
  Copy,
  XCircle,
  Trash2,
  RefreshCw,
  Eye,
  EyeOff,
  Star,
} from "lucide-react";
import { firestoreSchedulesApi } from "../../services/firestoreSchedules";
import {
  ProgramSchedule,
  ProgramScheduleFilters,
  STATUS_COLORS,
  PROGRAM_TYPE_COLORS,
} from "../../types/programSchedule";
import ScheduleCalendar from "../../components/admin/schedules/ScheduleCalendar";

type ViewMode = "list" | "calendar";

// Firestore docs can carry status values outside the known set — neutral fallback instead of crashing.
const getStatusStyle = (status: ProgramSchedule["status"]) =>
  STATUS_COLORS[status] ?? {
    bg: "bg-gray-100 dark:bg-gray-800",
    text: "text-gray-600 dark:text-gray-400",
    label: String(status || "Unknown"),
  };

export default function SchedulesPage() {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [schedules, setSchedules] = useState<ProgramSchedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState<ProgramScheduleFilters>({});
  const [showFilters, setShowFilters] = useState(false);
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);

  // Fetch schedules
  const fetchSchedules = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const data = await firestoreSchedulesApi.list(filters);
      setSchedules(data);
    } catch (error) {
      console.error("Failed to fetch schedules:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchSchedules();
  }, [filters]);

  // Filter schedules by search term
  const filteredSchedules = useMemo(() => {
    if (!searchTerm) return schedules;
    const term = searchTerm.toLowerCase();
    return schedules.filter(
      (s) =>
        s.programName.toLowerCase().includes(term) ||
        s.programId.toLowerCase().includes(term) ||
        s.location?.toLowerCase().includes(term)
    );
  }, [schedules, searchTerm]);

  // Parse ISO date string to Date object in local timezone
  const parseISODate = (dateStr: string): Date => {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  // Format date range
  const formatDateRange = (startDate: string, endDate: string) => {
    const start = parseISODate(startDate);
    const end = parseISODate(endDate);
    const options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
    const yearOptions: Intl.DateTimeFormatOptions = { ...options, year: "numeric" };

    if (start.getFullYear() === end.getFullYear()) {
      return `${start.toLocaleDateString("en-US", options)} - ${end.toLocaleDateString(
        "en-US",
        yearOptions
      )}`;
    }
    return `${start.toLocaleDateString("en-US", yearOptions)} - ${end.toLocaleDateString(
      "en-US",
      yearOptions
    )}`;
  };

  // Handle actions
  const handleEdit = (id: string) => {
    navigate(`/admin/schedules/${id}`);
    setActionMenuId(null);
  };

  const handleDuplicate = async (id: string) => {
    try {
      await firestoreSchedulesApi.duplicate(id);
      fetchSchedules(true);
    } catch (error) {
      console.error("Failed to duplicate schedule:", error);
    }
    setActionMenuId(null);
  };

  const handleCancel = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this schedule?")) return;
    try {
      await firestoreSchedulesApi.update(id, { status: "cancelled" });
      fetchSchedules(true);
    } catch (error) {
      console.error("Failed to cancel schedule:", error);
    }
    setActionMenuId(null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this schedule? This cannot be undone.")) return;
    try {
      await firestoreSchedulesApi.delete(id);
      fetchSchedules(true);
    } catch (error) {
      console.error("Failed to delete schedule:", error);
    }
    setActionMenuId(null);
  };

  const handleToggleVisibility = async (schedule: ProgramSchedule) => {
    try {
      await firestoreSchedulesApi.update(schedule.id, { isVisible: !schedule.isVisible });
      fetchSchedules(true);
    } catch (error) {
      console.error("Failed to toggle visibility:", error);
    }
    setActionMenuId(null);
  };

  const handleToggleFeatured = async (schedule: ProgramSchedule) => {
    try {
      await firestoreSchedulesApi.update(schedule.id, { isFeatured: !schedule.isFeatured });
      fetchSchedules(true);
    } catch (error) {
      console.error("Failed to toggle featured:", error);
    }
    setActionMenuId(null);
  };

  // Capacity percentage
  const getCapacityPercentage = (schedule: ProgramSchedule) => {
    return Math.round((schedule.enrolledCount / schedule.capacity) * 100);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Program Schedules</h1>
          <p className="text-gray-500 dark:text-gray-400">
            Manage upcoming program dates and registrations
          </p>
        </div>
        <Link
          to="/admin/schedules/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg
                   font-medium hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-5 h-5" />
          Add Schedule
        </Link>
      </div>

      {/* View Toggle & Search */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* View Mode Tabs */}
        <div className="flex gap-1 p-1 bg-gray-100 dark:bg-dark-bgTertiary rounded-xl w-fit">
          <button
            onClick={() => setViewMode("list")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
              viewMode === "list"
                ? "bg-white dark:bg-dark-bgSecondary text-brand-primary shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <List className="w-4 h-4" />
            List
          </button>
          <button
            onClick={() => setViewMode("calendar")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
              viewMode === "calendar"
                ? "bg-white dark:bg-dark-bgSecondary text-brand-primary shadow-sm"
                : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <Calendar className="w-4 h-4" />
            Calendar
          </button>
        </div>

        {/* Search */}
        <div className="flex-1 max-w-md relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search schedules..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-dark-border rounded-xl
                     bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white
                     focus:outline-none focus:ring-2 focus:ring-brand-primary/50 focus:border-brand-primary"
          />
        </div>

        {/* Filter & Refresh Buttons */}
        <div className="flex gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-2 px-4 py-2 border rounded-xl transition-colors ${
              showFilters || Object.keys(filters).length > 0
                ? "border-brand-primary bg-brand-primary/5 text-brand-primary"
                : "border-gray-200 dark:border-dark-border text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
            }`}
          >
            <Filter className="w-4 h-4" />
            Filters
            {Object.keys(filters).length > 0 && (
              <span className="w-5 h-5 rounded-full bg-brand-primary text-white text-xs flex items-center justify-center">
                {Object.keys(filters).length}
              </span>
            )}
          </button>
          <button
            onClick={() => fetchSchedules(true)}
            disabled={refreshing}
            className="p-2 border border-gray-200 dark:border-dark-border rounded-xl text-gray-600
                     dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary disabled:opacity-50"
          >
            <RefreshCw className={`w-5 h-5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 border border-gray-100 dark:border-dark-border">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Program Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Program Type
                  </label>
                  <select
                    value={filters.programType || ""}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        programType: (e.target.value as any) || undefined,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                  >
                    <option value="">All Types</option>
                    <option value="residential">Residential</option>
                    <option value="digital">Digital</option>
                  </select>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Status
                  </label>
                  <select
                    value={filters.status || ""}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        status: (e.target.value as any) || undefined,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="in-progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                {/* Visibility */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Visibility
                  </label>
                  <select
                    value={filters.isVisible === undefined ? "" : filters.isVisible.toString()}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        isVisible: e.target.value === "" ? undefined : e.target.value === "true",
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                  >
                    <option value="">All</option>
                    <option value="true">Visible Only</option>
                    <option value="false">Hidden Only</option>
                  </select>
                </div>

                {/* Clear Filters */}
                <div className="flex items-end">
                  <button
                    onClick={() => setFilters({})}
                    className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : viewMode === "calendar" ? (
        <ScheduleCalendar
          schedules={filteredSchedules}
          onScheduleClick={(schedule) => handleEdit(schedule.id)}
        />
      ) : (
        <>
          {/* List View */}
          {filteredSchedules.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                No schedules found
              </h3>
              <p className="text-gray-500 dark:text-gray-400 mb-6">
                {searchTerm || Object.keys(filters).length > 0
                  ? "Try adjusting your filters or search term"
                  : "Get started by creating your first schedule"}
              </p>
              {!searchTerm && Object.keys(filters).length === 0 && (
                <Link
                  to="/admin/schedules/new"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg font-medium"
                >
                  <Plus className="w-5 h-5" />
                  Add Schedule
                </Link>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm border border-gray-100 dark:border-dark-border overflow-hidden">
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-dark-bgTertiary border-b border-gray-100 dark:border-dark-border">
                      <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                        Program
                      </th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                        Dates
                      </th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                        Capacity
                      </th>
                      <th className="text-left px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                        Status
                      </th>
                      <th className="text-right px-6 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
                    {filteredSchedules.map((schedule) => (
                      <motion.tr
                        key={schedule.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                                schedule.programType === "residential"
                                  ? "bg-brand-primary/10 text-brand-primary"
                                  : "bg-brand-accent/20 text-brand-accent"
                              }`}
                            >
                              {schedule.programType === "residential" ? (
                                <Home className="w-5 h-5" />
                              ) : (
                                <Laptop className="w-5 h-5" />
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
                                {schedule.programName}
                                {schedule.isFeatured && (
                                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                                )}
                                {!schedule.isVisible && (
                                  <EyeOff className="w-4 h-4 text-gray-400" />
                                )}
                              </p>
                              {schedule.location && (
                                <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1 mt-0.5">
                                  <MapPin className="w-3 h-3" />
                                  {schedule.location}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-gray-900 dark:text-white">
                            {formatDateRange(schedule.startDate, schedule.endDate)}
                          </p>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <Users className="w-4 h-4 text-gray-400" />
                            <div className="flex-1 max-w-[100px]">
                              <div className="flex items-center justify-between text-sm mb-1">
                                <span className="text-gray-600 dark:text-gray-400">
                                  {schedule.enrolledCount}/{schedule.capacity}
                                </span>
                                {schedule.enrolledCount >= schedule.capacity && (
                                  <span className="text-xs font-semibold text-red-500">FULL</span>
                                )}
                              </div>
                              <div className="w-full bg-gray-200 dark:bg-dark-border rounded-full h-1.5">
                                <div
                                  className={`h-1.5 rounded-full transition-all ${
                                    getCapacityPercentage(schedule) >= 100
                                      ? "bg-red-500"
                                      : getCapacityPercentage(schedule) >= 80
                                      ? "bg-amber-500"
                                      : "bg-brand-primary"
                                  }`}
                                  style={{
                                    width: `${Math.min(getCapacityPercentage(schedule), 100)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex px-2.5 py-1 text-xs font-medium rounded-full ${
                              getStatusStyle(schedule.status).bg
                            } ${getStatusStyle(schedule.status).text}`}
                          >
                            {getStatusStyle(schedule.status).label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="relative inline-block">
                            <button
                              onClick={() =>
                                setActionMenuId(actionMenuId === schedule.id ? null : schedule.id)
                              }
                              className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
                            >
                              <MoreVertical className="w-5 h-5 text-gray-500" />
                            </button>
                            <AnimatePresence>
                              {actionMenuId === schedule.id && (
                                <motion.div
                                  initial={{ opacity: 0, scale: 0.95 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.95 }}
                                  className="absolute right-0 mt-1 w-48 bg-white dark:bg-dark-bgSecondary rounded-xl shadow-lg border border-gray-100 dark:border-dark-border z-10 overflow-hidden"
                                >
                                  <button
                                    onClick={() => handleEdit(schedule.id)}
                                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                                  >
                                    <Edit className="w-4 h-4" />
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => handleDuplicate(schedule.id)}
                                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                                  >
                                    <Copy className="w-4 h-4" />
                                    Duplicate
                                  </button>
                                  <button
                                    onClick={() => handleToggleVisibility(schedule)}
                                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                                  >
                                    {schedule.isVisible ? (
                                      <>
                                        <EyeOff className="w-4 h-4" />
                                        Hide
                                      </>
                                    ) : (
                                      <>
                                        <Eye className="w-4 h-4" />
                                        Show
                                      </>
                                    )}
                                  </button>
                                  <button
                                    onClick={() => handleToggleFeatured(schedule)}
                                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                                  >
                                    <Star
                                      className={`w-4 h-4 ${
                                        schedule.isFeatured ? "fill-amber-500 text-amber-500" : ""
                                      }`}
                                    />
                                    {schedule.isFeatured ? "Unfeature" : "Feature"}
                                  </button>
                                  {schedule.status !== "cancelled" && (
                                    <button
                                      onClick={() => handleCancel(schedule.id)}
                                      className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20"
                                    >
                                      <XCircle className="w-4 h-4" />
                                      Cancel
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleDelete(schedule.id)}
                                    className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    Delete
                                  </button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-gray-100 dark:divide-dark-border">
                {filteredSchedules.map((schedule) => (
                  <motion.div
                    key={schedule.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-4"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                            schedule.programType === "residential"
                              ? "bg-brand-primary/10 text-brand-primary"
                              : "bg-brand-accent/20 text-brand-accent"
                          }`}
                        >
                          {schedule.programType === "residential" ? (
                            <Home className="w-5 h-5" />
                          ) : (
                            <Laptop className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white flex items-center gap-2">
                            {schedule.programName}
                            {schedule.isFeatured && (
                              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                            )}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            {formatDateRange(schedule.startDate, schedule.endDate)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                          getStatusStyle(schedule.status).bg
                        } ${getStatusStyle(schedule.status).text}`}
                      >
                        {getStatusStyle(schedule.status).label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <Users className="w-4 h-4" />
                        {schedule.enrolledCount}/{schedule.capacity} enrolled
                      </div>
                      <button
                        onClick={() => handleEdit(schedule.id)}
                        className="px-3 py-1.5 text-sm font-medium text-brand-primary hover:bg-brand-primary/10 rounded-lg"
                      >
                        Edit
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Click outside to close action menu */}
      {actionMenuId && (
        <div className="fixed inset-0 z-0" onClick={() => setActionMenuId(null)} />
      )}
    </div>
  );
}
