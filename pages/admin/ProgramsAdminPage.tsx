import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  Star,
  AlertCircle,
  LayoutGrid,
  Home,
  Monitor,
} from "lucide-react";
import { firestoreProgramsApi } from "../../services/firestorePrograms";
import { Program } from "../../types/program";

type TabFilter = "all" | "residential" | "digital" | "drafts";

export default function ProgramsAdminPage() {
  const navigate = useNavigate();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<TabFilter>("all");
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [duplicating, setDuplicating] = useState<string | null>(null);

  useEffect(() => {
    fetchPrograms();
  }, []);

  const fetchPrograms = async () => {
    try {
      setLoading(true);
      const data = await firestoreProgramsApi.list();
      setPrograms(data?.programs || []);
    } catch (error) {
      console.error("Failed to fetch programs:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (programId: string) => {
    setDeleting(true);
    try {
      await firestoreProgramsApi.delete(programId);
      setPrograms(programs.filter((p) => p.id !== programId));
      setShowDeleteModal(null);
    } catch (error) {
      console.error("Failed to delete program:", error);
    } finally {
      setDeleting(false);
    }
  };

  const handleDuplicate = async (programId: string) => {
    setDuplicating(programId);
    try {
      const newProgram = await firestoreProgramsApi.duplicate(programId);
      setPrograms([newProgram, ...programs]);
    } catch (error) {
      console.error("Failed to duplicate program:", error);
    } finally {
      setDuplicating(null);
    }
  };

  const handleTogglePublished = async (program: Program) => {
    try {
      const updated = await firestoreProgramsApi.togglePublished(
        program.id,
        !program.isPublished
      );
      setPrograms(programs.map((p) => (p.id === updated.id ? updated : p)));
    } catch (error) {
      console.error("Failed to toggle published:", error);
    }
  };

  const handleToggleFeatured = async (program: Program) => {
    try {
      const updated = await firestoreProgramsApi.toggleFeatured(
        program.id,
        !program.isFeatured
      );
      setPrograms(programs.map((p) => (p.id === updated.id ? updated : p)));
    } catch (error) {
      console.error("Failed to toggle featured:", error);
    }
  };

  const filteredPrograms = programs.filter((program) => {
    // Tab filter
    if (activeTab === "residential" && program.type !== "residential") return false;
    if (activeTab === "digital" && program.type !== "digital") return false;
    if (activeTab === "drafts" && program.isPublished) return false;

    // Search filter
    if (search) {
      const searchLower = search.toLowerCase();
      return (
        program.name.toLowerCase().includes(searchLower) ||
        program.slug.toLowerCase().includes(searchLower) ||
        program.tagline.toLowerCase().includes(searchLower)
      );
    }
    return true;
  });

  const tabs: { id: TabFilter; label: string; count: number }[] = [
    { id: "all", label: "All", count: programs.length },
    {
      id: "residential",
      label: "Residential",
      count: programs.filter((p) => p.type === "residential").length,
    },
    {
      id: "digital",
      label: "Digital",
      count: programs.filter((p) => p.type === "digital").length,
    },
    {
      id: "drafts",
      label: "Drafts",
      count: programs.filter((p) => !p.isPublished).length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Programs
          </h1>
          <p className="text-gray-500 dark:text-gray-400">
            Manage your program pages ({programs.length} programs)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/admin/programs-admin/new"
            className="flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white
                     rounded-lg font-medium hover:bg-opacity-90 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Create Program
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-200 dark:border-dark-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-brand-primary text-brand-primary"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
            }`}
          >
            {tab.label}
            <span
              className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                activeTab === tab.id
                  ? "bg-brand-primary/10 text-brand-primary"
                  : "bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Search programs..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-md pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      {/* Programs Table */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredPrograms.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <LayoutGrid className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">
              {search ? "No programs match your search" : "No programs yet"}
            </p>
            {!search && (
              <Link
                to="/admin/programs-admin/new"
                className="mt-4 text-brand-primary hover:underline"
              >
                Create your first program
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-dark-bgTertiary">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Program
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Duration
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                {filteredPrograms.map((program) => (
                  <motion.tr
                    key={program.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-brand-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                          {program.type === "residential" ? (
                            <Home className="w-5 h-5 text-brand-primary" />
                          ) : (
                            <Monitor className="w-5 h-5 text-brand-primary" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-gray-900 dark:text-white truncate">
                              {program.name}
                            </p>
                            {program.isFeatured && (
                              <Star className="w-4 h-4 text-amber-500 fill-amber-500 flex-shrink-0" />
                            )}
                          </div>
                          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                            /{program.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          program.type === "residential"
                            ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                            : "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400"
                        }`}
                      >
                        {program.type === "residential" ? "Residential" : "Digital"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                      {program.duration || "-"}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          program.isPublished
                            ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                            : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400"
                        }`}
                      >
                        {program.isPublished ? "Published" : "Draft"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleTogglePublished(program)}
                          className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                          title={program.isPublished ? "Unpublish" : "Publish"}
                        >
                          {program.isPublished ? (
                            <EyeOff className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                          ) : (
                            <Eye className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                          )}
                        </button>
                        <button
                          onClick={() => handleToggleFeatured(program)}
                          className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                          title={program.isFeatured ? "Remove from featured" : "Add to featured"}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              program.isFeatured
                                ? "text-amber-500 fill-amber-500"
                                : "text-gray-400"
                            }`}
                          />
                        </button>
                        <button
                          onClick={() => handleDuplicate(program.id)}
                          disabled={duplicating === program.id}
                          className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors disabled:opacity-50"
                          title="Duplicate"
                        >
                          {duplicating === program.id ? (
                            <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Copy className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                          )}
                        </button>
                        <button
                          onClick={() => navigate(`/admin/programs-admin/${program.id}`)}
                          className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                        </button>
                        <button
                          onClick={() => setShowDeleteModal(program.id)}
                          className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl max-w-md w-full p-6"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Delete Program?
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    This action cannot be undone.
                  </p>
                </div>
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteModal(null)}
                  className="px-4 py-2 border border-gray-300 dark:border-dark-border text-gray-700
                           dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(showDeleteModal)}
                  disabled={deleting}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700
                           disabled:opacity-50 flex items-center gap-2"
                >
                  {deleting && (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  )}
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
