/**
 * BulkActionsToolbar Component
 * Toolbar that appears when leads are selected, providing bulk actions
 */
import { useState } from "react";
import {
  X,
  Mail,
  MessageSquare,
  MessageCircle,
  Tag,
  GitBranch,
  Trash2,
  UserPlus,
  ChevronDown,
  AlertTriangle,
} from "lucide-react";
import { firestoreLeadsApi } from "../../../services/firestoreLeads";
import type { Lead, LeadStage } from "../../../types/lead";
import { LEAD_STAGES } from "../../../types/lead";
import BulkEmailModal from "./BulkEmailModal";
import BulkSMSModal from "./BulkSMSModal";
import BulkWhatsAppModal from "./BulkWhatsAppModal";
import BulkTagModal from "./BulkTagModal";

interface BulkActionsToolbarProps {
  selectedLeads: Lead[];
  onClearSelection: () => void;
  onRefresh: () => void;
  userId: string;
  userName: string;
  teamMembers?: Array<{ id: string; name: string }>;
}

export default function BulkActionsToolbar({
  selectedLeads,
  onClearSelection,
  onRefresh,
  userId,
  userName,
  teamMembers = [],
}: BulkActionsToolbarProps) {
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showSMSModal, setShowSMSModal] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [showTagModal, setShowTagModal] = useState(false);
  const [showStageDropdown, setShowStageDropdown] = useState(false);
  const [showAssignDropdown, setShowAssignDropdown] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [processing, setProcessing] = useState(false);

  const count = selectedLeads.length;

  // Handle bulk stage change
  const handleStageChange = async (stage: LeadStage) => {
    if (count > 50) {
      if (!window.confirm(`Are you sure you want to change the stage of ${count} leads?`)) {
        return;
      }
    }

    try {
      setProcessing(true);
      const ids = selectedLeads.map((l) => l.id);
      await firestoreLeadsApi.bulkUpdateStage(ids, stage);
      onRefresh();
      onClearSelection();
    } catch (error) {
      console.error("Error updating stages:", error);
    } finally {
      setProcessing(false);
      setShowStageDropdown(false);
    }
  };

  // Handle bulk assign
  const handleAssign = async (assigneeId: string, assigneeName: string) => {
    if (count > 50) {
      if (!window.confirm(`Are you sure you want to assign ${count} leads to ${assigneeName}?`)) {
        return;
      }
    }

    try {
      setProcessing(true);
      const ids = selectedLeads.map((l) => l.id);
      await firestoreLeadsApi.bulkAssign(ids, assigneeId, assigneeName, userId, userName);
      onRefresh();
      onClearSelection();
    } catch (error) {
      console.error("Error assigning leads:", error);
    } finally {
      setProcessing(false);
      setShowAssignDropdown(false);
    }
  };

  // Handle bulk delete
  const handleDelete = async () => {
    if (count > 10) {
      if (!window.confirm(`Are you absolutely sure you want to DELETE ${count} leads? This cannot be undone.`)) {
        return;
      }
    }

    try {
      setProcessing(true);
      const ids = selectedLeads.map((l) => l.id);
      await firestoreLeadsApi.bulkDelete(ids);
      onRefresh();
      onClearSelection();
    } catch (error) {
      console.error("Error deleting leads:", error);
    } finally {
      setProcessing(false);
      setShowDeleteConfirm(false);
    }
  };

  const handleSuccess = () => {
    onRefresh();
  };

  if (count === 0) return null;

  return (
    <>
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40">
        <div className="bg-gray-900 dark:bg-gray-800 text-white rounded-lg shadow-lg px-4 py-3 flex items-center gap-3">
          {/* Selection count */}
          <div className="flex items-center gap-2 pr-3 border-r border-gray-700">
            <span className="text-sm font-medium">
              {count} selected
            </span>
            <button
              onClick={onClearSelection}
              className="p-1 hover:bg-gray-700 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {/* Email */}
            <button
              onClick={() => setShowEmailModal(true)}
              disabled={processing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-sm disabled:opacity-50"
            >
              <Mail className="w-4 h-4" />
              Email
            </button>

            {/* SMS */}
            <button
              onClick={() => setShowSMSModal(true)}
              disabled={processing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-sm disabled:opacity-50"
            >
              <MessageSquare className="w-4 h-4" />
              SMS
            </button>

            {/* WhatsApp */}
            <button
              onClick={() => setShowWhatsAppModal(true)}
              disabled={processing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 rounded text-sm disabled:opacity-50"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </button>

            {/* Tags */}
            <button
              onClick={() => setShowTagModal(true)}
              disabled={processing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-sm disabled:opacity-50"
            >
              <Tag className="w-4 h-4" />
              Tags
            </button>

            {/* Stage dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowStageDropdown(!showStageDropdown)}
                disabled={processing}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-sm disabled:opacity-50"
              >
                <GitBranch className="w-4 h-4" />
                Stage
                <ChevronDown className="w-3 h-3" />
              </button>
              {showStageDropdown && (
                <div className="absolute bottom-full left-0 mb-2 w-48 bg-white dark:bg-dark-bgSecondary rounded-lg shadow-lg border border-gray-200 dark:border-dark-border overflow-hidden">
                  {LEAD_STAGES.map((stage) => (
                    <button
                      key={stage.id}
                      onClick={() => handleStageChange(stage.id)}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bg text-left"
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: stage.color }}
                      />
                      {stage.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Assign dropdown */}
            {teamMembers.length > 0 && (
              <div className="relative">
                <button
                  onClick={() => setShowAssignDropdown(!showAssignDropdown)}
                  disabled={processing}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-sm disabled:opacity-50"
                >
                  <UserPlus className="w-4 h-4" />
                  Assign
                  <ChevronDown className="w-3 h-3" />
                </button>
                {showAssignDropdown && (
                  <div className="absolute bottom-full left-0 mb-2 w-48 bg-white dark:bg-dark-bgSecondary rounded-lg shadow-lg border border-gray-200 dark:border-dark-border overflow-hidden max-h-48 overflow-y-auto">
                    {teamMembers.map((member) => (
                      <button
                        key={member.id}
                        onClick={() => handleAssign(member.id, member.name)}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bg text-left"
                      >
                        {member.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Delete */}
            <div className="relative">
              <button
                onClick={() => setShowDeleteConfirm(!showDeleteConfirm)}
                disabled={processing}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600 hover:bg-red-700 rounded text-sm disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
              {showDeleteConfirm && (
                <div className="absolute bottom-full right-0 mb-2 w-64 bg-white dark:bg-dark-bgSecondary rounded-lg shadow-lg border border-gray-200 dark:border-dark-border p-4">
                  <div className="flex items-start gap-3 mb-3">
                    <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        Delete {count} lead{count > 1 ? 's' : ''}?
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        This action cannot be undone.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setShowDeleteConfirm(false)}
                      className="flex-1 px-3 py-1.5 text-sm border border-gray-200 dark:border-dark-border rounded text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleDelete}
                      disabled={processing}
                      className="flex-1 px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <BulkEmailModal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        onSuccess={handleSuccess}
        leads={selectedLeads}
        userId={userId}
        userName={userName}
      />

      <BulkSMSModal
        isOpen={showSMSModal}
        onClose={() => setShowSMSModal(false)}
        onSuccess={handleSuccess}
        leads={selectedLeads}
        userId={userId}
        userName={userName}
      />

      <BulkWhatsAppModal
        isOpen={showWhatsAppModal}
        onClose={() => setShowWhatsAppModal(false)}
        onSuccess={handleSuccess}
        leads={selectedLeads}
        userId={userId}
        userName={userName}
      />

      <BulkTagModal
        isOpen={showTagModal}
        onClose={() => setShowTagModal(false)}
        onSuccess={handleSuccess}
        leads={selectedLeads}
        userId={userId}
        userName={userName}
      />

      {/* Click outside to close dropdowns */}
      {(showStageDropdown || showAssignDropdown || showDeleteConfirm) && (
        <div
          className="fixed inset-0 z-30"
          onClick={() => {
            setShowStageDropdown(false);
            setShowAssignDropdown(false);
            setShowDeleteConfirm(false);
          }}
        />
      )}
    </>
  );
}
