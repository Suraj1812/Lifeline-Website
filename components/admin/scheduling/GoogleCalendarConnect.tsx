import React, { useState } from 'react';
import { Calendar, Check, Loader2, Unlink } from 'lucide-react';
import { apiRequest } from '@/services/api';

interface GoogleCalendarConnectProps {
  connected: boolean;
  calendarId?: string;
  onConnectionChange: (connected: boolean) => void;
}

export default function GoogleCalendarConnect({ connected, calendarId, onConnectionChange }: GoogleCalendarConnectProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const { url } = await apiRequest<{ url: string }>('/scheduling/google/auth-url', {
        requireAuth: true,
      });
      window.location.href = url;
    } catch (err: any) {
      setError(err.message || 'Failed to initiate Google Calendar connection');
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Disconnect Google Calendar? Existing calendar events will not be removed.')) return;
    setLoading(true);
    setError(null);
    try {
      await apiRequest('/scheduling/google/disconnect', {
        method: 'POST',
        requireAuth: true,
      });
      onConnectionChange(false);
    } catch (err: any) {
      setError(err.message || 'Failed to disconnect');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${connected ? 'bg-green-50 dark:bg-green-900/20' : 'bg-gray-50 dark:bg-gray-700'}`}>
            <Calendar size={20} className={connected ? 'text-green-600 dark:text-green-400' : 'text-gray-400'} />
          </div>
          <div>
            <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
              Google Calendar
            </h4>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {connected
                ? `Connected${calendarId ? ` (${calendarId})` : ''}`
                : 'Check for conflicts and create events automatically'}
            </p>
          </div>
        </div>

        {connected ? (
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
              <Check size={12} />
              Connected
            </span>
            <button
              onClick={handleDisconnect}
              disabled={loading}
              className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
              title="Disconnect"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Unlink size={14} />}
            </button>
          </div>
        ) : (
          <button
            onClick={handleConnect}
            disabled={loading}
            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
          >
            {loading && <Loader2 size={14} className="animate-spin" />}
            Connect
          </button>
        )}
      </div>

      {error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  );
}
