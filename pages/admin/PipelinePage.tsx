/**
 * Pipeline Page
 * Kanban board view for leads by stage — now uses PipelineKanbanBoard component
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { List, Plus } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { firestoreLeadsApi } from "../../services/firestoreLeads";
import type { Lead, LeadTemperature } from "../../types/lead";
import { LEAD_TEMPERATURES } from "../../types/lead";
import PipelineKanbanBoard from "../../components/admin/crm/PipelineKanbanBoard";
import LeadQuickView from "../../components/admin/crm/LeadQuickView";
import AddLeadModal from "../../components/admin/crm/AddLeadModal";

export default function PipelinePage() {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [temperatureFilter, setTemperatureFilter] = useState<LeadTemperature | "">("");

  // Modal state
  const [showAddLead, setShowAddLead] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showQuickView, setShowQuickView] = useState(false);

  useEffect(() => {
    loadLeads();
  }, []);

  const loadLeads = async () => {
    try {
      setLoading(true);
      const { leads } = await firestoreLeadsApi.list();
      setLeads(leads);
    } catch (error) {
      console.error("Error loading leads:", error);
    } finally {
      setLoading(false);
    }
  };

  // Apply temperature filter
  const filteredLeads = temperatureFilter
    ? leads.filter((l) => l.temperature === temperatureFilter)
    : leads;

  const handleStageChange = async (leadId: string, newStage: string, lostReason?: string) => {
    // Optimistically update UI
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId
          ? { ...l, stage: newStage as Lead["stage"], ...(lostReason ? { lostReason } : {}) }
          : l
      )
    );

    // Update in Firestore
    try {
      await firestoreLeadsApi.changeStage(
        leadId,
        newStage as Lead["stage"],
        user?.uid || "",
        userProfile?.displayName || "Admin",
        lostReason
      );
    } catch (error) {
      console.error("Error updating lead stage:", error);
      // Revert on error
      loadLeads();
    }
  };

  const handleLeadClick = (leadId: string) => {
    const lead = leads.find((l) => l.id === leadId);
    if (lead) {
      setSelectedLead(lead);
      setShowQuickView(true);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pipeline</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Drag and drop to move leads between stages
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Temperature filter */}
          <select
            value={temperatureFilter}
            onChange={(e) => setTemperatureFilter(e.target.value as LeadTemperature | "")}
            className="px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
              bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
          >
            <option value="">All Temperatures</option>
            {LEAD_TEMPERATURES.map((temp) => (
              <option key={temp.id} value={temp.id}>
                {temp.emoji} {temp.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => navigate("/admin/crm/leads")}
            className="px-3 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              rounded-lg transition-colors flex items-center gap-2"
          >
            <List className="w-4 h-4" />
            List View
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

      {/* Kanban Board */}
      <PipelineKanbanBoard
        leads={filteredLeads}
        onStageChange={handleStageChange}
        onLeadClick={handleLeadClick}
        isLoading={loading}
      />

      {/* Modals */}
      <AddLeadModal
        isOpen={showAddLead}
        onClose={() => setShowAddLead(false)}
        onSuccess={loadLeads}
        userId={user?.uid || ""}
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
      />
    </div>
  );
}
