import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save, Loader2, Globe } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getProfileByUserId, getProfileById, createOrUpdateProfile, isUsernameAvailable } from '@/services/firestoreSchedulingProfiles';
import GoogleCalendarConnect from '@/components/admin/scheduling/GoogleCalendarConnect';
import type { SchedulingProfile } from '@/types/scheduling';
import { useTimezone } from '@/hooks/useTimezone';

export default function SchedulingSettingsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cpProfileId = searchParams.get('cpProfileId');
  const { user, userProfile } = useAuth();
  const { commonTimezones } = useTimezone();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [usernameError, setUsernameError] = useState('');
  const [cpProfileName, setCpProfileName] = useState('');

  const [form, setForm] = useState({
    username: '',
    displayName: '',
    bio: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    bookingPageEnabled: true,
    welcomeMessage: '',
    primaryColor: '#3B82F6',
  });

  const [googleConnected, setGoogleConnected] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    loadProfile();
  }, [user?.uid]);

  // Detect OAuth callback redirect
  useEffect(() => {
    if (searchParams.get('google_connected') === 'true') {
      setGoogleConnected(true);
    }
  }, [searchParams]);

  const loadProfile = async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const profile = cpProfileId
        ? await getProfileById(cpProfileId)
        : await getProfileByUserId(user.uid);
      if (profile) {
        if (cpProfileId) setCpProfileName(profile.displayName);
        setForm({
          username: profile.username,
          displayName: profile.displayName,
          bio: profile.bio || '',
          timezone: profile.timezone,
          bookingPageEnabled: profile.bookingPageEnabled,
          welcomeMessage: profile.welcomeMessage || '',
          primaryColor: profile.branding?.primaryColor || '#3B82F6',
        });
        setGoogleConnected(profile.googleCalendar?.connected || false);
      } else {
        // Pre-fill with user data
        setForm(prev => ({
          ...prev,
          displayName: userProfile?.name || user.displayName || '',
          username: (user.email?.split('@')[0] || '').replace(/[^a-z0-9-]/g, ''),
        }));
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setLoading(false);
    }
  };

  const validateUsername = async (value: string) => {
    const cleaned = value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    setForm(prev => ({ ...prev, username: cleaned }));
    if (cleaned.length < 3) {
      setUsernameError('Username must be at least 3 characters');
      return;
    }
    const available = await isUsernameAvailable(cleaned, user?.uid);
    setUsernameError(available ? '' : 'Username is already taken');
  };

  const handleSave = async () => {
    if (!user?.uid || usernameError) return;
    setSaving(true);
    try {
      await createOrUpdateProfile(user.uid, {
        userId: user.uid,
        username: form.username,
        displayName: form.displayName,
        email: user.email || '',
        bio: form.bio || '',
        timezone: form.timezone,
        bookingPageEnabled: form.bookingPageEnabled,
        welcomeMessage: form.welcomeMessage || '',
        branding: { primaryColor: form.primaryColor },
      });
      navigate(cpProfileId ? '/admin/scheduling/care-partners' : '/admin/scheduling');
    } catch (err) {
      console.error('Failed to save profile:', err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(cpProfileId ? '/admin/scheduling/care-partners' : '/admin/scheduling')}
          className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            {cpProfileId ? `Editing: ${cpProfileName}` : 'Scheduling Settings'}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {cpProfileId ? (
              <button onClick={() => navigate('/admin/scheduling/care-partners')} className="text-blue-600 hover:text-blue-700 dark:text-blue-400">
                &larr; Back to Care Partners
              </button>
            ) : (
              'Configure your booking profile and integrations'
            )}
          </p>
        </div>
      </div>

      {/* Profile Settings */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Profile</h2>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Display Name
          </label>
          <input
            type="text"
            value={form.displayName}
            onChange={e => setForm(prev => ({ ...prev, displayName: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            placeholder="Dr. Jane Smith"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Username (URL slug)
          </label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500 dark:text-gray-400">/book/</span>
            <input
              type="text"
              value={form.username}
              onChange={e => validateUsername(e.target.value)}
              className={`flex-1 px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${
                usernameError ? 'border-red-300 dark:border-red-600' : 'border-gray-300 dark:border-gray-600'
              }`}
              placeholder="jane-smith"
            />
          </div>
          {usernameError && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{usernameError}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Bio (optional)
          </label>
          <textarea
            value={form.bio}
            onChange={e => setForm(prev => ({ ...prev, bio: e.target.value }))}
            rows={3}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 resize-none"
            placeholder="A short bio shown on your booking page"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Welcome Message (optional)
          </label>
          <input
            type="text"
            value={form.welcomeMessage}
            onChange={e => setForm(prev => ({ ...prev, welcomeMessage: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            placeholder="Welcome! Select an event type to get started."
          />
        </div>
      </div>

      {/* Timezone */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe size={16} className="text-gray-400" />
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Timezone</h2>
        </div>
        <select
          value={form.timezone}
          onChange={e => setForm(prev => ({ ...prev, timezone: e.target.value }))}
          className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
        >
          {commonTimezones.map(tz => (
            <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
          ))}
        </select>
      </div>

      {/* Google Calendar */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Integrations</h2>
        <GoogleCalendarConnect
          connected={googleConnected}
          onConnectionChange={setGoogleConnected}
        />
      </div>

      {/* Booking Page */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Booking Page</h2>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={form.bookingPageEnabled}
            onChange={e => setForm(prev => ({ ...prev, bookingPageEnabled: e.target.checked }))}
            className="w-4 h-4 rounded border-gray-300 text-blue-600"
          />
          <div>
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Enable booking page</span>
            <p className="text-xs text-gray-500 dark:text-gray-400">Allow invitees to view and book your event types</p>
          </div>
        </label>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Brand Color
          </label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.primaryColor}
              onChange={e => setForm(prev => ({ ...prev, primaryColor: e.target.value }))}
              className="w-8 h-8 rounded border border-gray-300 dark:border-gray-600 cursor-pointer"
            />
            <span className="text-sm text-gray-500 dark:text-gray-400">{form.primaryColor}</span>
          </div>
        </div>
      </div>

      {/* Save */}
      <div className="flex justify-end gap-3 pb-6">
        <button
          onClick={() => navigate(cpProfileId ? '/admin/scheduling/care-partners' : '/admin/scheduling')}
          className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
        >
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={saving || !!usernameError || !form.username || !form.displayName}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Save Settings
        </button>
      </div>
    </div>
  );
}
