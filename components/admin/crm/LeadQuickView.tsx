/**
 * LeadQuickView Component
 * Slide-out panel for quick lead preview without leaving current page
 */
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Mail,
  Phone,
  ExternalLink,
  Calendar,
  Tag,
  MessageSquare,
  FileText,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { Lead } from "../../../types/lead";
import { formatLeadName, getStageConfig, getTemperatureConfig, getSourceConfig } from "../../../types/lead";
import ActivityTimeline from "./ActivityTimeline";
import { StageBadge } from "./StageSelector";
import { LeadScoreInline } from "./LeadScoreBadge";
import { TagList } from "./TagInput";

interface LeadQuickViewProps {
  lead: Lead | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenDetail?: () => void;
  onSendEmail?: () => void;
  onLogCall?: () => void;
  onAddNote?: () => void;
}

export default function LeadQuickView({
  lead,
  isOpen,
  onClose,
  onOpenDetail,
  onSendEmail,
  onLogCall,
  onAddNote,
}: LeadQuickViewProps) {
  const navigate = useNavigate();
  const [refreshKey, setRefreshKey] = useState(0);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      return () => document.removeEventListener("keydown", handleEscape);
    }
  }, [isOpen, onClose]);

  if (!lead) return null;

  const tempConfig = getTemperatureConfig(lead.temperature);
  const stageConfig = getStageConfig(lead.stage);
  const sourceConfig = getSourceConfig(lead.source);

  const handleOpenDetail = () => {
    onClose();
    navigate(`/admin/crm/leads/${lead.id}`);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatRelativeTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatDate(dateStr);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/30 z-40"
          />

          {/* Panel */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 h-full w-full max-w-md bg-white dark:bg-dark-bgSecondary
              shadow-xl z-50 overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
              <div className="flex items-center gap-2">
                <span className={tempConfig.color}>{tempConfig.emoji}</span>
                <h2 className="font-semibold text-gray-900 dark:text-white">
                  {formatLeadName(lead)}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenDetail}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                  title="Open full detail"
                >
                  <ExternalLink className="w-4 h-4" />
                </button>
                <button
                  onClick={onClose}
                  className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Contact info */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <a
                    href={`mailto:${lead.email}`}
                    className="text-brand-primary hover:underline"
                  >
                    {lead.email}
                  </a>
                </div>
                {lead.phone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <a
                      href={`tel:${lead.phone}`}
                      className="text-brand-primary hover:underline"
                    >
                      {lead.phone}
                    </a>
                    {lead.whatsappOptIn && (
                      <span className="px-1.5 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 text-xs rounded flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        WhatsApp OK
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Quick actions */}
              <div className="flex gap-2">
                {onSendEmail && (
                  <button
                    onClick={onSendEmail}
                    className="flex-1 py-2 px-3 text-sm bg-gray-100 dark:bg-dark-bg rounded-lg
                      text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                      flex items-center justify-center gap-1.5"
                  >
                    <Mail className="w-4 h-4" />
                    Email
                  </button>
                )}
                {onLogCall && (
                  <button
                    onClick={onLogCall}
                    className="flex-1 py-2 px-3 text-sm bg-gray-100 dark:bg-dark-bg rounded-lg
                      text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                      flex items-center justify-center gap-1.5"
                  >
                    <Phone className="w-4 h-4" />
                    Log Call
                  </button>
                )}
                {onAddNote && (
                  <button
                    onClick={onAddNote}
                    className="flex-1 py-2 px-3 text-sm bg-gray-100 dark:bg-dark-bg rounded-lg
                      text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                      flex items-center justify-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    Note
                  </button>
                )}
              </div>

              {/* Status row */}
              <div className="flex flex-wrap gap-2">
                <StageBadge stage={lead.stage} pipeline={lead.pipeline} />
                <LeadScoreInline score={lead.score} />
                <span className="px-2 py-0.5 rounded text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400">
                  {sourceConfig.label}
                </span>
              </div>

              {/* Tags */}
              {lead.tags.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-2">
                    Tags
                  </h4>
                  <TagList tags={lead.tags} />
                </div>
              )}

              {/* Program interest */}
              {lead.programInterest && (
                <div>
                  <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-1">
                    Program Interest
                  </h4>
                  <p className="text-sm text-gray-900 dark:text-white">
                    {lead.programInterest}
                  </p>
                </div>
              )}

              {/* Timeline info */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-1">
                    Created
                  </h4>
                  <p className="text-gray-900 dark:text-white">
                    {formatRelativeTime(lead.createdAt)}
                  </p>
                </div>
                {lead.lastContactedAt && (
                  <div>
                    <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-1">
                      Last Contact
                    </h4>
                    <p className="text-gray-900 dark:text-white">
                      {formatRelativeTime(lead.lastContactedAt)}
                    </p>
                  </div>
                )}
                {lead.nextFollowUpAt && (
                  <div>
                    <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-1">
                      Next Follow-up
                    </h4>
                    <p className="text-gray-900 dark:text-white flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(lead.nextFollowUpAt)}
                    </p>
                  </div>
                )}
                {lead.assignedToName && (
                  <div>
                    <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-1">
                      Assigned To
                    </h4>
                    <p className="text-gray-900 dark:text-white">
                      {lead.assignedToName}
                    </p>
                  </div>
                )}
              </div>

              {/* Message if present */}
              {lead.message && (
                <div>
                  <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-1">
                    Message
                  </h4>
                  <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {lead.message}
                  </p>
                </div>
              )}

              {/* Activity timeline */}
              <div>
                <h4 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase mb-3">
                  Recent Activity
                </h4>
                <ActivityTimeline leadId={lead.id} maxItems={5} />
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-gray-200 dark:border-dark-border">
              <button
                onClick={handleOpenDetail}
                className="w-full py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
                  transition-colors flex items-center justify-center gap-2"
              >
                View Full Profile
                <ExternalLink className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
