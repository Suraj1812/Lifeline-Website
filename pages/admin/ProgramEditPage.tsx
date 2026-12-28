import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Save,
  Eye,
  Plus,
  Settings,
  Loader2,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import { firestoreProgramsApi } from "../../services/firestorePrograms";
import {
  Program,
  ProgramSection,
  SectionType,
  createDefaultSection,
  createEmptyProgram,
} from "../../types/program";
import ProgramBasicInfo from "../../components/admin/programs/ProgramBasicInfo";
import SectionList from "../../components/admin/programs/SectionList";
import SectionTypeSelector from "../../components/admin/programs/SectionTypeSelector";
import SectionEditor from "../../components/admin/programs/SectionEditor";

type EditorView = "basic" | "section";

export default function ProgramEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isNew = !id || id === "new";

  const [program, setProgram] = useState<Partial<Program>>(createEmptyProgram());
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editorView, setEditorView] = useState<EditorView>("basic");
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [showSectionSelector, setShowSectionSelector] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);

  // Load program data
  useEffect(() => {
    if (!isNew && id) {
      loadProgram(id);
    }
  }, [id, isNew]);

  const loadProgram = async (programId: string) => {
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreProgramsApi.get(programId);
      setProgram(data);
    } catch (err) {
      console.error("Failed to load program:", err);
      setError("Failed to load program. It may have been deleted.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!program.name || !program.slug || !program.tagline || !program.duration) {
      setError("Please fill in all required fields (name, slug, tagline, duration)");
      setEditorView("basic");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (isNew) {
        const created = await firestoreProgramsApi.create(program as any);
        navigate(`/admin/programs-admin/${created.id}`, { replace: true });
      } else {
        await firestoreProgramsApi.update(id!, program);
      }
    } catch (err: any) {
      console.error("Failed to save program:", err);
      setError(err.message || "Failed to save program");
    } finally {
      setSaving(false);
    }
  };

  const handleProgramChange = (updates: Partial<Program>) => {
    setProgram((prev) => ({ ...prev, ...updates }));
  };

  const handleAddSection = (type: SectionType) => {
    const sections = program.sections || [];
    const newSection = createDefaultSection(type, sections.length);
    setProgram((prev) => ({
      ...prev,
      sections: [...sections, newSection],
    }));
    setSelectedSectionId(newSection.id);
    setEditorView("section");
  };

  const handleSectionReorder = (newSections: ProgramSection[]) => {
    setProgram((prev) => ({ ...prev, sections: newSections }));
  };

  const handleSectionToggleVisibility = (sectionId: string) => {
    const sections = program.sections || [];
    const newSections = sections.map((s) =>
      s.id === sectionId ? { ...s, isVisible: !s.isVisible } : s
    );
    setProgram((prev) => ({ ...prev, sections: newSections }));
  };

  const handleSectionDelete = (sectionId: string) => {
    setShowDeleteModal(sectionId);
  };

  const confirmSectionDelete = () => {
    if (showDeleteModal) {
      const sections = program.sections || [];
      const newSections = sections.filter((s) => s.id !== showDeleteModal);
      setProgram((prev) => ({ ...prev, sections: newSections }));
      if (selectedSectionId === showDeleteModal) {
        setSelectedSectionId(null);
        setEditorView("basic");
      }
      setShowDeleteModal(null);
    }
  };

  const handleSectionSelect = (sectionId: string) => {
    setSelectedSectionId(sectionId);
    setEditorView("section");
  };

  const handleSectionChange = (updates: Partial<ProgramSection>) => {
    if (!selectedSectionId) return;
    const sections = program.sections || [];
    const newSections = sections.map((s) =>
      s.id === selectedSectionId ? { ...s, ...updates } : s
    );
    setProgram((prev) => ({ ...prev, sections: newSections }));
  };

  const selectedSection = (program.sections || []).find(
    (s) => s.id === selectedSectionId
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
      </div>
    );
  }

  if (error && !program.name) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
          Error Loading Program
        </h2>
        <p className="text-gray-500 dark:text-gray-400 mb-4">{error}</p>
        <Link
          to="/admin/programs-admin"
          className="text-brand-primary hover:underline"
        >
          Back to Programs
        </Link>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col -m-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-6 py-4 bg-white dark:bg-dark-bgSecondary border-b border-gray-200 dark:border-dark-border">
        <div className="flex items-center gap-4">
          <Link
            to="/admin/programs-admin"
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
              {isNew ? "Create Program" : program.name || "Edit Program"}
            </h1>
            {program.slug && (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                /programs/{program.slug}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {error && (
            <span className="text-sm text-red-600">{error}</span>
          )}
          {program.slug && program.isPublished && (
            <a
              href={`/programs/${program.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border
                       text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
            >
              <Eye className="w-4 h-4" />
              Preview
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg
                     font-medium hover:bg-opacity-90 transition-colors disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {isNew ? "Create" : "Save"}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Section List */}
        <div className="w-80 flex-shrink-0 border-r border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg overflow-y-auto">
          <div className="p-4 space-y-4">
            {/* Basic Info Card */}
            <button
              onClick={() => {
                setSelectedSectionId(null);
                setEditorView("basic");
              }}
              className={`w-full p-4 rounded-lg border text-left transition-all ${
                editorView === "basic"
                  ? "border-brand-primary ring-2 ring-brand-primary/20 bg-white dark:bg-dark-bgSecondary"
                  : "border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary hover:border-gray-300"
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    editorView === "basic"
                      ? "bg-brand-primary text-white"
                      : "bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400"
                  }`}
                >
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">
                    Basic Info
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Name, type, pricing, SEO
                  </p>
                </div>
              </div>
            </button>

            {/* Sections Header */}
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                Page Sections
              </h3>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {(program.sections || []).length} sections
              </span>
            </div>

            {/* Section List */}
            <SectionList
              sections={program.sections || []}
              selectedId={selectedSectionId}
              onSelect={handleSectionSelect}
              onReorder={handleSectionReorder}
              onToggleVisibility={handleSectionToggleVisibility}
              onDelete={handleSectionDelete}
            />

            {/* Add Section Button */}
            <button
              onClick={() => setShowSectionSelector(true)}
              className="w-full flex items-center justify-center gap-2 p-3 border-2 border-dashed
                       border-gray-300 dark:border-dark-border rounded-lg text-gray-600 dark:text-gray-400
                       hover:border-brand-primary hover:text-brand-primary transition-colors"
            >
              <Plus className="w-5 h-5" />
              Add Section
            </button>
          </div>
        </div>

        {/* Right Panel - Editor */}
        <div className="flex-1 overflow-y-auto bg-white dark:bg-dark-bgSecondary">
          <div className="max-w-3xl mx-auto p-6">
            <AnimatePresence mode="wait">
              {editorView === "basic" ? (
                <motion.div
                  key="basic"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  <ProgramBasicInfo
                    program={program}
                    onChange={handleProgramChange}
                    programId={id || program.slug || 'new'}
                  />
                </motion.div>
              ) : selectedSection ? (
                <motion.div
                  key={selectedSection.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  <SectionEditor
                    section={selectedSection}
                    onChange={handleSectionChange}
                    programId={id || program.slug || 'new'}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-12"
                >
                  <p className="text-gray-500 dark:text-gray-400">
                    Select a section to edit
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Section Type Selector Modal */}
      <SectionTypeSelector
        isOpen={showSectionSelector}
        onClose={() => setShowSectionSelector(false)}
        onSelect={handleAddSection}
      />

      {/* Delete Section Confirmation Modal */}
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
                    Delete Section?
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
                  onClick={confirmSectionDelete}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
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
