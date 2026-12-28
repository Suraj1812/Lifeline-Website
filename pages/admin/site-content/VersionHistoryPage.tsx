/**
 * Version History Page
 *
 * Browse and restore previous content versions.
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  History,
  Loader,
  Search,
  Filter,
  RotateCcw,
  Eye,
  X,
  ChevronDown,
  Calendar,
  User,
  FileEdit,
  Plus,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { versionHistoryApi } from '@/services/firestoreSiteContent';
import { ContentVersion, CONTENT_TYPE_INFO, SiteContentType } from '@/types/siteContent';
import { useToast } from '@/contexts/ToastContext';

const CHANGE_TYPE_STYLES = {
  create: { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-300', icon: Plus },
  update: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300', icon: FileEdit },
  delete: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-300', icon: Trash2 },
  restore: { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-700 dark:text-purple-300', icon: RefreshCw },
};

export default function VersionHistoryPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [versions, setVersions] = useState<ContentVersion[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<ContentVersion | null>(null);
  const [filter, setFilter] = useState({
    contentType: '' as SiteContentType | '',
    search: '',
  });
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    loadVersions();
  }, [filter.contentType]);

  const loadVersions = async () => {
    setLoading(true);
    try {
      const data = await versionHistoryApi.list({
        contentType: filter.contentType || undefined,
        limit: 100,
      });
      setVersions(data);
    } catch (error) {
      console.error('Error loading versions:', error);
      showToast('Failed to load version history', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (version: ContentVersion) => {
    if (!confirm(`Restore this version of "${version.contentName || version.contentId}"? The current content will be replaced.`)) {
      return;
    }
    try {
      await versionHistoryApi.restore(version.id);
      showToast('Content restored successfully', 'success');
      loadVersions();
      setSelectedVersion(null);
    } catch (error) {
      console.error('Error restoring version:', error);
      showToast('Failed to restore version', 'error');
    }
  };

  const filteredVersions = versions.filter((v) => {
    if (filter.search) {
      const searchLower = filter.search.toLowerCase();
      return (
        v.contentName?.toLowerCase().includes(searchLower) ||
        v.contentId.toLowerCase().includes(searchLower) ||
        v.changedByName.toLowerCase().includes(searchLower)
      );
    }
    return true;
  });

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getContentTypeLabel = (type: string) => {
    return CONTENT_TYPE_INFO[type as SiteContentType]?.label || type;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="w-8 h-8 text-brand-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/admin/site-content')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Version History</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              View and restore previous content versions
            </p>
          </div>
        </div>
        <button
          onClick={loadVersions}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-dark-border transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="mb-6 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-4">
        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={filter.search}
              onChange={(e) => setFilter((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Search by content name, ID, or user..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>

          {/* Content Type Filter */}
          <div className="relative">
            <select
              value={filter.contentType}
              onChange={(e) => setFilter((prev) => ({ ...prev, contentType: e.target.value as SiteContentType | '' }))}
              className="px-4 py-2 pr-10 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent appearance-none"
            >
              <option value="">All Content Types</option>
              {Object.entries(CONTENT_TYPE_INFO).map(([key, info]) => (
                <option key={key} value={key}>
                  {info.pluralLabel}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Version List */}
      {filteredVersions.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border">
          <History className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No version history</h3>
          <p className="text-gray-500 dark:text-gray-400">
            {filter.search || filter.contentType
              ? 'No versions match your filters'
              : 'Content changes will appear here'}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border overflow-hidden">
          <div className="divide-y divide-gray-200 dark:divide-dark-border">
            {filteredVersions.map((version) => {
              const changeStyle = CHANGE_TYPE_STYLES[version.changeType];
              const ChangeIcon = changeStyle.icon;
              return (
                <div
                  key={version.id}
                  className="p-4 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors cursor-pointer"
                  onClick={() => setSelectedVersion(version)}
                >
                  <div className="flex items-start gap-4">
                    {/* Change Type Icon */}
                    <div className={`p-2 rounded-lg ${changeStyle.bg}`}>
                      <ChangeIcon className={`w-4 h-4 ${changeStyle.text}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2 py-0.5 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 rounded">
                          {getContentTypeLabel(version.contentType)}
                        </span>
                        <h3 className="font-medium text-gray-900 dark:text-white truncate">
                          {version.contentName || version.contentId}
                        </h3>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(version.changedAt)}
                        </span>
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {version.changedByName}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-xs ${changeStyle.bg} ${changeStyle.text}`}>
                          {version.changeType.charAt(0).toUpperCase() + version.changeType.slice(1)}
                        </span>
                      </div>
                      {version.changeDescription && (
                        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                          {version.changeDescription}
                        </p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => { e.stopPropagation(); setSelectedVersion(version); }}
                        className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {version.changeType !== 'delete' && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleRestore(version); }}
                          className="p-2 text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-colors"
                          title="Restore this version"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Version Detail Modal */}
      <AnimatePresence>
        {selectedVersion && (
          <VersionDetailModal
            version={selectedVersion}
            onRestore={() => handleRestore(selectedVersion)}
            onClose={() => setSelectedVersion(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Version Detail Modal
function VersionDetailModal({
  version,
  onRestore,
  onClose,
}: {
  version: ContentVersion;
  onRestore: () => void;
  onClose: () => void;
}) {
  const changeStyle = CHANGE_TYPE_STYLES[version.changeType];

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getContentTypeLabel = (type: string) => {
    return CONTENT_TYPE_INFO[type as SiteContentType]?.label || type;
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.95 }}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-dark-bgSecondary rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${changeStyle.bg}`}>
              <History className={`w-5 h-5 ${changeStyle.text}`} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Version Details
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Version #{version.version}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Content Type</p>
              <p className="font-medium text-gray-900 dark:text-white">
                {getContentTypeLabel(version.contentType)}
              </p>
            </div>
            <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Change Type</p>
              <span className={`px-2 py-1 rounded text-sm ${changeStyle.bg} ${changeStyle.text}`}>
                {version.changeType.charAt(0).toUpperCase() + version.changeType.slice(1)}
              </span>
            </div>
            <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Changed At</p>
              <p className="font-medium text-gray-900 dark:text-white text-sm">
                {formatDate(version.changedAt)}
              </p>
            </div>
            <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Changed By</p>
              <p className="font-medium text-gray-900 dark:text-white">
                {version.changedByName}
              </p>
            </div>
          </div>

          {/* Content Name */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Content</h3>
            <p className="text-lg font-semibold text-gray-900 dark:text-white">
              {version.contentName || version.contentId}
            </p>
          </div>

          {/* Data Snapshot */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Data Snapshot</h3>
            <div className="p-4 bg-gray-900 dark:bg-dark-bg rounded-lg overflow-x-auto">
              <pre className="text-sm text-green-400 whitespace-pre-wrap">
                {JSON.stringify(version.data, null, 2)}
              </pre>
            </div>
          </div>

          {/* Actions */}
          {version.changeType !== 'delete' && (
            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-dark-border">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
              >
                Close
              </button>
              <button
                onClick={onRestore}
                className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Restore This Version
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
