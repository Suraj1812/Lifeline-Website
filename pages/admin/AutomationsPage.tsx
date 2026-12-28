/**
 * Automations Page
 * Complete automation management with builder, logs, and test mode
 */
import { useState, useEffect } from "react";
import {
  Plus,
  Edit,
  Trash2,
  Zap,
  Clock,
  ChevronDown,
  ChevronUp,
  Activity,
  FileText,
  CircleDot,
  CircleCheck,
  CirclePause,
  Rocket,
  Copy,
  MoreVertical,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { firestoreCRMAutomationsApi } from "../../services/firestoreCRMAutomations";
import type { CRMAutomation, AutomationStatus } from "../../types/automation";
import { AUTOMATION_TEMPLATES, getTriggerConfig, createEmptyAutomation } from "../../types/automation";
import AutomationBuilder from "../../components/admin/crm/AutomationBuilder";
import AutomationLogs from "../../components/admin/crm/AutomationLogs";
import AutomationTestPanel from "../../components/admin/crm/AutomationTestPanel";

type TabType = 'automations' | 'runs';
type StatusFilter = 'all' | AutomationStatus;

const STATUS_BADGE: Record<AutomationStatus, { label: string; bg: string; text: string }> = {
  draft: { label: 'Draft', bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-600 dark:text-gray-400' },
  published: { label: 'Published', bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-400' },
  paused: { label: 'Paused', bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-700 dark:text-yellow-400' },
};

const TEMPLATE_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'welcome', label: 'Welcome' },
  { id: 'recovery', label: 'Recovery' },
  { id: 'payment', label: 'Payment' },
  { id: 'nurture', label: 'Nurture' },
  { id: 're-engagement', label: 'Re-engage' },
];

export default function AutomationsPage() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<TabType>('automations');
  const [automations, setAutomations] = useState<CRMAutomation[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [stats, setStats] = useState({
    total: 0,
    published: 0,
    draft: 0,
    paused: 0,
    totalRuns: 0,
    runsThisWeek: 0,
    activeRuns: 0,
  });

  // Builder state
  const [editingAutomation, setEditingAutomation] = useState<Partial<CRMAutomation> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showTestPanel, setShowTestPanel] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  // Template picker
  const [showTemplates, setShowTemplates] = useState(false);
  const [templateCategory, setTemplateCategory] = useState('all');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [automationsData, statsData] = await Promise.all([
        firestoreCRMAutomationsApi.list(),
        firestoreCRMAutomationsApi.getStats(),
      ]);
      setAutomations(automationsData);
      setStats(statsData);
    } catch (error) {
      console.error("Error loading automations:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (publishAfter = false) => {
    if (!editingAutomation?.name?.trim()) return;
    try {
      setSaving(true);
      const payload = {
        name: editingAutomation.name,
        description: editingAutomation.description,
        status: (publishAfter ? 'published' : editingAutomation.status || 'draft') as AutomationStatus,
        trigger: editingAutomation.trigger || { type: 'lead-created' as const, conditions: [] },
        actions: editingAutomation.actions || [],
        version: editingAutomation.version || 1,
        createdBy: user?.email || '',
      };

      if (isCreating) {
        await firestoreCRMAutomationsApi.create(payload);
      } else if (editingAutomation.id) {
        if (publishAfter) {
          // Save then publish (increments version)
          await firestoreCRMAutomationsApi.update(editingAutomation.id, payload);
          await firestoreCRMAutomationsApi.publish(editingAutomation.id);
        } else {
          await firestoreCRMAutomationsApi.update(editingAutomation.id, payload);
        }
      }

      setEditingAutomation(null);
      setIsCreating(false);
      setShowTestPanel(false);
      loadData();
    } catch (error) {
      console.error("Error saving automation:", error);
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (automation: CRMAutomation) => {
    try {
      await firestoreCRMAutomationsApi.publish(automation.id);
      loadData();
    } catch (error) {
      console.error("Error publishing:", error);
    }
  };

  const handlePause = async (automation: CRMAutomation) => {
    try {
      await firestoreCRMAutomationsApi.pause(automation.id);
      loadData();
    } catch (error) {
      console.error("Error pausing:", error);
    }
  };

  const handleUnpause = async (automation: CRMAutomation) => {
    try {
      await firestoreCRMAutomationsApi.unpause(automation.id);
      loadData();
    } catch (error) {
      console.error("Error unpausing:", error);
    }
  };

  const handleDelete = async (automation: CRMAutomation) => {
    if (!confirm(`Delete automation "${automation.name}"? This cannot be undone.`)) return;
    try {
      await firestoreCRMAutomationsApi.delete(automation.id);
      loadData();
    } catch (error) {
      console.error("Error deleting:", error);
    }
  };

  const handleDuplicate = (automation: CRMAutomation) => {
    setIsCreating(true);
    setEditingAutomation({
      name: `${automation.name} (Copy)`,
      description: automation.description,
      status: 'draft',
      trigger: automation.trigger,
      actions: automation.actions.map((a, i) => ({
        ...a,
        id: `action_${Date.now()}_${i}`,
      })),
      version: 1,
    });
    setMenuOpenId(null);
  };

  const startCreate = () => {
    setIsCreating(true);
    setEditingAutomation(createEmptyAutomation());
    setShowTestPanel(false);
  };

  const startFromTemplate = (templateId: string) => {
    const template = AUTOMATION_TEMPLATES.find(t => t.id === templateId);
    if (!template) return;
    setIsCreating(true);
    setEditingAutomation({
      name: template.name,
      description: template.description,
      status: 'draft',
      trigger: template.trigger,
      actions: template.actions.map((a, i) => ({
        ...a,
        id: `action_${Date.now()}_${i}`,
      })),
      version: 1,
    });
    setShowTemplates(false);
    setShowTestPanel(false);
  };

  const startEdit = (automation: CRMAutomation) => {
    setIsCreating(false);
    setEditingAutomation({ ...automation });
    setShowTestPanel(false);
    setExpandedId(null);
  };

  const cancelEdit = () => {
    setEditingAutomation(null);
    setIsCreating(false);
    setShowTestPanel(false);
  };

  const filteredAutomations = statusFilter === 'all'
    ? automations
    : automations.filter(a => a.status === statusFilter);

  const filteredTemplates = templateCategory === 'all'
    ? AUTOMATION_TEMPLATES
    : AUTOMATION_TEMPLATES.filter(t => t.category === templateCategory);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Automations</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Build automated workflows for leads and payments
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTemplates(!showTemplates)}
            className="px-3 py-2 text-sm border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300
              rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors flex items-center gap-2"
          >
            <FileText className="w-4 h-4" />
            Templates
          </button>
          <button
            onClick={startCreate}
            className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
              transition-colors flex items-center gap-2 text-sm"
          >
            <Plus className="w-4 h-4" />
            New Automation
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 border border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-2 mb-1">
            <Zap className="w-4 h-4 text-gray-400" />
            <p className="text-sm text-gray-600 dark:text-gray-400">Total</p>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 border border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-2 mb-1">
            <CircleCheck className="w-4 h-4 text-green-500" />
            <p className="text-sm text-gray-600 dark:text-gray-400">Published</p>
          </div>
          <p className="text-2xl font-bold text-green-600">{stats.published}</p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 border border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-2 mb-1">
            <Activity className="w-4 h-4 text-blue-500" />
            <p className="text-sm text-gray-600 dark:text-gray-400">Active Runs</p>
          </div>
          <p className="text-2xl font-bold text-blue-600">{stats.activeRuns}</p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 border border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-2 mb-1">
            <Clock className="w-4 h-4 text-gray-400" />
            <p className="text-sm text-gray-600 dark:text-gray-400">Runs This Week</p>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.runsThisWeek}</p>
        </div>
      </div>

      {/* Template Picker */}
      {showTemplates && !editingAutomation && (
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Start from Template</h2>
            <button
              onClick={() => setShowTemplates(false)}
              className="text-sm text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            >
              Close
            </button>
          </div>

          {/* Category filter */}
          <div className="flex gap-2 mb-4 flex-wrap">
            {TEMPLATE_CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => setTemplateCategory(cat.id)}
                className={`px-3 py-1.5 text-xs rounded-full transition-colors ${
                  templateCategory === cat.id
                    ? 'bg-brand-primary text-white'
                    : 'bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredTemplates.map(template => (
              <button
                key={template.id}
                onClick={() => startFromTemplate(template.id)}
                className="p-4 text-left rounded-lg border border-gray-200 dark:border-dark-border
                  hover:border-brand-primary hover:shadow-sm transition-all group"
              >
                <div className="flex items-start justify-between">
                  <p className="font-medium text-sm text-gray-900 dark:text-white group-hover:text-brand-primary">
                    {template.name}
                  </p>
                  <span className={`text-xs px-2 py-0.5 rounded ${
                    template.category === 'recovery' ? 'bg-orange-100 dark:bg-orange-900/20 text-orange-600' :
                    template.category === 'payment' ? 'bg-green-100 dark:bg-green-900/20 text-green-600' :
                    template.category === 'welcome' ? 'bg-blue-100 dark:bg-blue-900/20 text-blue-600' :
                    template.category === 'nurture' ? 'bg-purple-100 dark:bg-purple-900/20 text-purple-600' :
                    'bg-gray-100 dark:bg-gray-800 text-gray-600'
                  }`}>
                    {template.category}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 line-clamp-2">
                  {template.description}
                </p>
                <p className="text-xs text-gray-400 mt-2">
                  {template.actions.length} actions
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-dark-border">
        <button
          onClick={() => setActiveTab('automations')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'automations'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          Automations
          <span className="ml-2 px-1.5 py-0.5 text-xs rounded bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
            {automations.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab('runs')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'runs'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          Runs & Logs
          {stats.activeRuns > 0 && (
            <span className="ml-2 px-1.5 py-0.5 text-xs rounded bg-blue-100 dark:bg-blue-900/30 text-blue-600">
              {stats.activeRuns} active
            </span>
          )}
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'runs' ? (
        <AutomationLogs />
      ) : (
        <>
          {/* Create/Edit Form */}
          {(isCreating || editingAutomation) && (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-semibold text-gray-900 dark:text-white">
                  {isCreating ? "Create New Automation" : `Edit: ${editingAutomation?.name || ''}`}
                </h2>
                {editingAutomation?.status && !isCreating && (
                  <span className={`px-2.5 py-1 text-xs rounded-full ${STATUS_BADGE[editingAutomation.status as AutomationStatus]?.bg} ${STATUS_BADGE[editingAutomation.status as AutomationStatus]?.text}`}>
                    {STATUS_BADGE[editingAutomation.status as AutomationStatus]?.label}
                    {editingAutomation.version && editingAutomation.version > 1 && ` v${editingAutomation.version}`}
                  </span>
                )}
              </div>

              <div className="space-y-4">
                {/* Basic info */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Name *
                    </label>
                    <input
                      type="text"
                      value={editingAutomation?.name || ""}
                      onChange={(e) =>
                        setEditingAutomation({ ...editingAutomation, name: e.target.value })
                      }
                      placeholder="e.g., Payment Dropped Recovery"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                        focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={editingAutomation?.description || ""}
                      onChange={(e) =>
                        setEditingAutomation({ ...editingAutomation, description: e.target.value })
                      }
                      placeholder="Brief description of what this automation does"
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                        focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                    />
                  </div>
                </div>

                {/* Automation Builder */}
                <AutomationBuilder
                  automation={editingAutomation || {}}
                  onChange={(updated) => setEditingAutomation(updated)}
                />

                {/* Test Panel Toggle */}
                <div className="border-t border-gray-200 dark:border-dark-border pt-4">
                  <button
                    onClick={() => setShowTestPanel(!showTestPanel)}
                    className="text-sm text-brand-primary hover:underline flex items-center gap-1"
                  >
                    {showTestPanel ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {showTestPanel ? 'Hide Test Panel' : 'Test This Automation (Dry Run)'}
                  </button>
                </div>

                {/* Test Panel */}
                {showTestPanel && editingAutomation && (
                  <AutomationTestPanel automation={editingAutomation} />
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 dark:border-dark-border">
                  <button
                    onClick={cancelEdit}
                    className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
                      rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleSave(false)}
                    disabled={saving || !editingAutomation?.name?.trim()}
                    className="px-4 py-2 text-sm border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300
                      rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg disabled:opacity-50 transition-colors flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4" />
                    {saving ? "Saving..." : "Save as Draft"}
                  </button>
                  <button
                    onClick={() => handleSave(true)}
                    disabled={saving || !editingAutomation?.name?.trim() || !editingAutomation?.actions?.length}
                    className="px-4 py-2 text-sm bg-brand-primary text-white rounded-lg hover:bg-opacity-90
                      disabled:opacity-50 transition-colors flex items-center gap-2"
                  >
                    <Rocket className="w-4 h-4" />
                    {saving ? "Publishing..." : "Save & Publish"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Status Filter */}
          {!editingAutomation && automations.length > 0 && (
            <div className="flex gap-2">
              {(['all', 'published', 'draft', 'paused'] as StatusFilter[]).map(filter => (
                <button
                  key={filter}
                  onClick={() => setStatusFilter(filter)}
                  className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${
                    statusFilter === filter
                      ? 'bg-brand-primary text-white'
                      : 'bg-gray-100 dark:bg-dark-bg text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                >
                  {filter === 'all' ? `All (${automations.length})` :
                   filter === 'published' ? `Published (${stats.published})` :
                   filter === 'draft' ? `Draft (${stats.draft})` :
                   `Paused (${stats.paused})`}
                </button>
              ))}
            </div>
          )}

          {/* Automations List */}
          {filteredAutomations.length === 0 && !editingAutomation ? (
            <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
              <Zap className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
              <p className="text-gray-600 dark:text-gray-400 mb-2">
                {statusFilter !== 'all' ? `No ${statusFilter} automations` : 'No automations created yet'}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-500 mb-4">
                Create automated workflows for lead management and payment recovery
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={startCreate}
                  className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 text-sm"
                >
                  Create Automation
                </button>
                <button
                  onClick={() => { setShowTemplates(true); setStatusFilter('all'); }}
                  className="px-4 py-2 border border-gray-200 dark:border-dark-border text-gray-700 dark:text-gray-300
                    rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg text-sm"
                >
                  Use Template
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAutomations.map((automation) => {
                const triggerConfig = getTriggerConfig(automation.trigger.type);
                const isExpanded = expandedId === automation.id;
                const badge = STATUS_BADGE[automation.status] || STATUS_BADGE.draft;

                return (
                  <div
                    key={automation.id}
                    className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden"
                  >
                    {/* Header */}
                    <div className="p-4 flex items-center gap-3">
                      {/* Status icon */}
                      <div className={`p-2 rounded-full ${badge.bg}`}>
                        {automation.status === 'published' ? (
                          <CircleCheck className={`w-4 h-4 ${badge.text}`} />
                        ) : automation.status === 'paused' ? (
                          <CirclePause className={`w-4 h-4 ${badge.text}`} />
                        ) : (
                          <CircleDot className={`w-4 h-4 ${badge.text}`} />
                        )}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium text-sm text-gray-900 dark:text-white truncate">
                            {automation.name}
                          </h3>
                          <span className={`px-2 py-0.5 text-xs rounded ${badge.bg} ${badge.text}`}>
                            {badge.label}
                          </span>
                          {automation.version > 1 && (
                            <span className="text-xs text-gray-400">v{automation.version}</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                          {automation.description || `Trigger: ${triggerConfig.label}`}
                        </p>
                      </div>

                      {/* Stats (desktop) */}
                      <div className="hidden sm:flex items-center gap-5 text-sm">
                        <div className="text-center">
                          <p className="font-medium text-gray-900 dark:text-white">
                            {automation.timesTriggered}
                          </p>
                          <p className="text-xs text-gray-500">Runs</p>
                        </div>
                        <div className="text-center">
                          <p className="font-medium text-gray-900 dark:text-white">
                            {automation.actions.length}
                          </p>
                          <p className="text-xs text-gray-500">Steps</p>
                        </div>
                      </div>

                      {/* Quick actions */}
                      <div className="flex items-center gap-1">
                        {automation.status === 'draft' && (
                          <button
                            onClick={() => handlePublish(automation)}
                            className="px-2.5 py-1.5 text-xs bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400
                              rounded-lg hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors"
                            title="Publish"
                          >
                            Publish
                          </button>
                        )}
                        {automation.status === 'published' && (
                          <button
                            onClick={() => handlePause(automation)}
                            className="px-2.5 py-1.5 text-xs bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400
                              rounded-lg hover:bg-yellow-100 dark:hover:bg-yellow-900/40 transition-colors"
                            title="Pause"
                          >
                            Pause
                          </button>
                        )}
                        {automation.status === 'paused' && (
                          <button
                            onClick={() => handleUnpause(automation)}
                            className="px-2.5 py-1.5 text-xs bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400
                              rounded-lg hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors"
                            title="Resume"
                          >
                            Resume
                          </button>
                        )}
                        <button
                          onClick={() => startEdit(automation)}
                          className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300
                            hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
                          title="Edit"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        {/* More menu */}
                        <div className="relative">
                          <button
                            onClick={() => setMenuOpenId(menuOpenId === automation.id ? null : automation.id)}
                            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300
                              hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {menuOpenId === automation.id && (
                            <div className="absolute right-0 top-full mt-1 w-40 bg-white dark:bg-dark-bgSecondary
                              rounded-lg shadow-lg border border-gray-200 dark:border-dark-border z-10 py-1">
                              <button
                                onClick={() => handleDuplicate(automation)}
                                className="w-full px-3 py-2 text-sm text-left text-gray-700 dark:text-gray-300
                                  hover:bg-gray-50 dark:hover:bg-dark-bg flex items-center gap-2"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                Duplicate
                              </button>
                              <button
                                onClick={() => { setExpandedId(automation.id); setMenuOpenId(null); }}
                                className="w-full px-3 py-2 text-sm text-left text-gray-700 dark:text-gray-300
                                  hover:bg-gray-50 dark:hover:bg-dark-bg flex items-center gap-2"
                              >
                                <Activity className="w-3.5 h-3.5" />
                                View Details
                              </button>
                              <button
                                onClick={() => { handleDelete(automation); setMenuOpenId(null); }}
                                className="w-full px-3 py-2 text-sm text-left text-red-600 dark:text-red-400
                                  hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Delete
                              </button>
                            </div>
                          )}
                        </div>

                        <button
                          onClick={() => setExpandedId(isExpanded ? null : automation.id)}
                          className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300
                            hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expanded details */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-2 border-t border-gray-100 dark:border-dark-border">
                        <div className="grid sm:grid-cols-2 gap-4 text-sm">
                          <div>
                            <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2">Trigger</h4>
                            <p className="text-gray-600 dark:text-gray-400">
                              {triggerConfig.label}
                              {automation.trigger.conditions.length > 0 && (
                                <span className="text-gray-500">
                                  {" "}with {automation.trigger.conditions.length} condition(s)
                                </span>
                              )}
                            </p>
                            {automation.trigger.conditions.map((cond, i) => (
                              <p key={i} className="text-xs text-gray-400 mt-1 ml-2">
                                {cond.field} {cond.operator} "{String(cond.value)}"
                              </p>
                            ))}
                          </div>
                          <div>
                            <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2">
                              Actions ({automation.actions.length} steps)
                            </h4>
                            <ul className="text-gray-600 dark:text-gray-400 space-y-1">
                              {automation.actions.slice(0, 5).map((action, i) => (
                                <li key={action.id} className="flex items-center gap-2 text-xs">
                                  <span className="w-4 h-4 rounded-full bg-gray-100 dark:bg-gray-800 text-xs flex items-center justify-center flex-shrink-0">
                                    {i + 1}
                                  </span>
                                  <span className="truncate">{action.type.replace(/-/g, " ")}</span>
                                </li>
                              ))}
                              {automation.actions.length > 5 && (
                                <li className="text-xs text-gray-400 ml-6">
                                  +{automation.actions.length - 5} more...
                                </li>
                              )}
                            </ul>
                          </div>
                        </div>

                        {/* Run history for this automation */}
                        <div className="mt-4 pt-4 border-t border-gray-100 dark:border-dark-border">
                          <h4 className="font-medium text-sm text-gray-700 dark:text-gray-300 mb-2">Recent Runs</h4>
                          <AutomationLogs automationId={automation.id} />
                        </div>

                        <div className="mt-3 flex items-center gap-4 text-xs text-gray-400">
                          {automation.lastTriggeredAt && (
                            <span>Last triggered: {new Date(automation.lastTriggeredAt).toLocaleDateString()}</span>
                          )}
                          <span>Created: {new Date(automation.createdAt).toLocaleDateString()}</span>
                          {automation.createdBy && <span>By: {automation.createdBy}</span>}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Click outside to close menu */}
      {menuOpenId && (
        <div className="fixed inset-0 z-0" onClick={() => setMenuOpenId(null)} />
      )}
    </div>
  );
}
