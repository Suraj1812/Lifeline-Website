/**
 * CampaignProgress Component
 * Real-time campaign progress modal using Firestore onSnapshot
 */
import { useState, useEffect } from 'react';
import { Loader2, Check, AlertCircle, Ban, ExternalLink, PauseCircle } from 'lucide-react';
import { subscribeToCampaign, cancelCampaign, getCampaignErrorSummary } from '../../../services/emailCampaignService';
import { COLLECTIONS } from '../../../services/collectionNames';
import type { EmailCampaign } from '../../../types/emailCampaign';
import CampaignWaves from './CampaignWaves';

interface CampaignProgressProps {
  isOpen: boolean;
  campaignId: string;
  onClose: () => void;
  onViewDetails?: (campaignId: string) => void;
}

export default function CampaignProgress({ isOpen, campaignId, onClose, onViewDetails }: CampaignProgressProps) {
  const [campaign, setCampaign] = useState<EmailCampaign | null>(null);
  const [errorSummary, setErrorSummary] = useState<Record<string, number>>({});
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!isOpen || !campaignId) return;

    const unsub = subscribeToCampaign(
      campaignId,
      COLLECTIONS.emailCampaigns,
      (data) => setCampaign(data)
    );

    return () => unsub();
  }, [isOpen, campaignId]);

  // Fetch error summary when campaign completes with errors
  useEffect(() => {
    if (!campaign) return;
    const isFinished = campaign.status === 'completed' || campaign.status === 'completed_with_errors' || campaign.status === 'failed';
    if (isFinished && campaign.failed > 0) {
      getCampaignErrorSummary(campaignId)
        .then(data => setErrorSummary(data.errors))
        .catch(() => {});
    }
  }, [campaign?.status, campaign?.failed, campaignId]);

  if (!isOpen) return null;

  const processed = campaign ? (campaign.sent + campaign.failed + campaign.skipped) : 0;
  const total = campaign?.totalLeads || 0;
  const percent = total > 0 ? Math.round((processed / total) * 100) : 0;
  const isFinished = campaign?.status === 'completed' || campaign?.status === 'completed_with_errors' || campaign?.status === 'cancelled' || campaign?.status === 'failed';
  const isProcessing = campaign?.status === 'processing' || campaign?.status === 'queued';
  const isPaused = campaign?.status === 'paused';

  const handleCancel = async () => {
    if (!window.confirm('Are you sure you want to cancel this campaign? Emails already sent cannot be undone.')) return;
    setCancelling(true);
    try {
      await cancelCampaign(campaignId);
    } catch (err) {
      console.error('Failed to cancel:', err);
    }
    setCancelling(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-lg w-full shadow-xl">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-3">
            {isProcessing && <Loader2 className="w-5 h-5 text-brand-primary animate-spin" />}
            {campaign?.status === 'completed' && (
              <div className="w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <Check className="w-3 h-3 text-green-600 dark:text-green-400" />
              </div>
            )}
            {(campaign?.status === 'completed_with_errors' || campaign?.status === 'failed') && (
              <div className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <AlertCircle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              </div>
            )}
            {campaign?.status === 'cancelled' && (
              <div className="w-5 h-5 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                <Ban className="w-3 h-3 text-gray-500" />
              </div>
            )}
            {isPaused && (
              <div className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <PauseCircle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
              </div>
            )}
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Email Campaign
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 truncate max-w-sm">
                {campaign?.subject || 'Loading...'}
              </p>
            </div>
          </div>
        </div>

        {/* Progress */}
        <div className="p-4 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1 text-sm">
              <span className="text-gray-600 dark:text-gray-400">
                {isProcessing ? 'Sending...' : isPaused ? 'Paused — not sent' : campaign?.status === 'cancelled' ? 'Cancelled' : 'Complete'}
              </span>
              <span className="text-gray-900 dark:text-white font-medium">
                {processed} / {total}
              </span>
            </div>
            <div className="h-2 bg-gray-200 dark:bg-dark-border rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  campaign?.status === 'cancelled' ? 'bg-gray-400' :
                  isPaused ? 'bg-amber-500' :
                  (campaign?.failed || 0) > 0 ? 'bg-amber-500' : 'bg-brand-primary'
                }`}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          {/* Paused — system safety hold, not a user error */}
          {isPaused && (
            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
              <div className="flex items-start gap-2">
                <PauseCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-amber-800 dark:text-amber-300">
                  {campaign?.pausedBy === 'wave-check' ? (
                    <>
                      <p className="font-medium">Paused between waves — early results crossed a safety limit.</p>
                      <p className="mt-1 text-amber-700 dark:text-amber-400">
                        The waves already sent went out. The rest were held to protect delivery for all Lifeline email.
                        Resume only if you are sure the list is good.
                      </p>
                    </>
                  ) : campaign?.pausedBy === 'hold' ? (
                    <>
                      <p className="font-medium">Paused by an email hold while sending.</p>
                      <p className="mt-1 text-amber-700 dark:text-amber-400">
                        Emails already sent went out. The rest will send when an administrator clears the hold and resumes this campaign.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium">Sending is paused at the account level — nothing was sent.</p>
                      <p className="mt-1 text-amber-700 dark:text-amber-400">
                        This is an automatic deliverability safeguard, not a problem with your campaign or your account.
                        A site administrator needs to clear the hold, after which this campaign can be resent.
                      </p>
                    </>
                  )}
                  {campaign?.pausedReason && (
                    <p className="mt-2 text-xs text-amber-600 dark:text-amber-500">
                      Reason: {campaign.pausedReason}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {campaign && <CampaignWaves campaign={campaign} />}

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-center">
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">{campaign?.sent || 0}</p>
              <p className="text-xs text-green-700 dark:text-green-500">Sent</p>
            </div>
            <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-center">
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{campaign?.failed || 0}</p>
              <p className="text-xs text-red-700 dark:text-red-500">Failed</p>
            </div>
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-center">
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{campaign?.skipped || 0}</p>
              <p className="text-xs text-amber-700 dark:text-amber-500">Skipped</p>
            </div>
          </div>

          {/* Error summary */}
          {Object.keys(errorSummary).length > 0 && (
            <div className="max-h-40 overflow-y-auto">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Error Summary:</p>
              <div className="space-y-1">
                {Object.entries(errorSummary).map(([error, count]) => (
                  <div key={error} className="flex items-start justify-between gap-2 text-sm">
                    <span className="text-red-600 dark:text-red-400 truncate">{error}</span>
                    <span className="text-gray-500 dark:text-gray-400 font-medium flex-shrink-0">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-dark-border flex gap-3">
          {isProcessing && (
            <button
              onClick={handleCancel}
              disabled={cancelling}
              className="flex-1 px-4 py-2 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400
                rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-50 transition-colors"
            >
              {cancelling ? 'Cancelling...' : 'Cancel Campaign'}
            </button>
          )}
          {onViewDetails && isFinished && (
            <button
              onClick={() => onViewDetails(campaignId)}
              className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
                text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors
                flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              View Details
            </button>
          )}
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 transition-colors"
          >
            {isFinished || isPaused ? 'Close' : 'Run in Background'}
          </button>
        </div>
      </div>
    </div>
  );
}
