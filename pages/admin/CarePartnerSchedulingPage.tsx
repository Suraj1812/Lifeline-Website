import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Plus, Settings, Calendar, BookOpen, Copy, ExternalLink,
  Search, Loader2, X, Check,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getCarePartnerProfiles, createCarePartnerProfile, isUsernameAvailable } from '@/services/firestoreSchedulingProfiles';
import { getEventTypesByProfile } from '@/services/firestoreEventTypes';
import { searchAssociatesByName, updateAssociateDoc } from '@/services/firestoreAssociates';
import type { Associate } from '@/services/firestoreAssociates';
import type { SchedulingProfile } from '@/types/scheduling';
import { slugify } from '@/types/scheduling';
import { useTimezone } from '@/hooks/useTimezone';
import { formatCampDateRanges } from '@/utils/campDates';
import BlockedDaysPanel from '@/components/admin/scheduling/BlockedDaysPanel';

/** "Camp: Oct 21–23, 25–26 · Oromo Church of the Twin Cities" — so camps can be told apart at a glance. */
function campSummary(evt: { dateOverrides?: Array<{ date: string; available?: boolean }>; locationType?: string; locationDetails?: string }): string {
  const dates = (evt.dateOverrides || []).filter(o => o.available !== false).map(o => o.date);
  // Online events keep a meeting link in locationDetails; only an in-person venue is worth showing.
  const venue = evt.locationType === 'in-person' ? (evt.locationDetails || '').split('\n')[0].trim() : '';
  const when = formatCampDateRanges(dates) || `${evt.dateOverrides?.length ?? 0} dates`;
  return venue ? `Camp: ${when} · ${venue}` : `Camp: ${when}`;
}

interface CPProfileWithEventCount extends SchedulingProfile {
  eventCount: number;
}

export default function CarePartnerSchedulingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { commonTimezones } = useTimezone();

  const [profiles, setProfiles] = useState<CPProfileWithEventCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [expandedCp, setExpandedCp] = useState<string | null>(null);
  const [cpEvents, setCpEvents] = useState<any[]>([]);
  const [blockedCp, setBlockedCp] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    loadProfiles();
  }, [user?.uid]);

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const cpProfiles = await getCarePartnerProfiles();
      // Fetch event counts in parallel
      const withCounts = await Promise.all(
        cpProfiles.map(async (p) => {
          const events = await getEventTypesByProfile(p.id);
          return { ...p, eventCount: events.length };
        })
      );
      setProfiles(withCounts);
    } catch (err) {
      console.error('Failed to load CP profiles:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!expandedCp) { setCpEvents([]); return; }
    getEventTypesByProfile(expandedCp).then(setCpEvents).catch(() => setCpEvents([]));
  }, [expandedCp]);

  const handleCopyLink = (slug: string) => {
    const url = `https://www.atlifeline.org/cp/${slug}`;
    navigator.clipboard.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Care Partner Scheduling</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {profiles.length} care partner{profiles.length !== 1 ? 's' : ''} configured
          </p>
        </div>
        <button
          onClick={() => setShowCreateDialog(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus size={16} />
          Create CP Profile
        </button>
      </div>

      {/* Profiles List */}
      {profiles.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl">
          <Users size={32} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-sm text-gray-500 dark:text-gray-400">No Care Partners have been set up yet</p>
          <button
            onClick={() => setShowCreateDialog(true)}
            className="mt-3 text-sm text-blue-600 hover:text-blue-700"
          >
            Create your first CP profile
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-700">
                <th className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider px-6 py-3">Care Partner</th>
                <th className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider px-6 py-3">Booking Page</th>
                <th className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider px-6 py-3">Country</th>
                <th className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider px-6 py-3">Specializations</th>
                <th className="text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider px-6 py-3">Status</th>
                <th className="text-center text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider px-6 py-3">Events</th>
                <th className="text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider px-6 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {profiles.map((profile) => (
                <React.Fragment key={profile.id}>
                <tr className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                  {/* Avatar + Name */}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                        <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">
                          {profile.displayName?.charAt(0)?.toUpperCase() || '?'}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{profile.displayName}</p>
                        <a
                          href={`https://www.atlifeline.org/cp/${profile.username}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                        >
                          atlifeline.org/cp/{profile.username}
                          <ExternalLink size={10} />
                        </a>
                      </div>
                    </div>
                  </td>

                  {/* Booking Page URL (clickable) */}
                  <td className="px-6 py-4">
                    <button
                      onClick={() => handleCopyLink(profile.username)}
                      className="inline-flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                      {copiedSlug === profile.username ? (
                        <>
                          <Check size={12} className="text-green-500" />
                          <span className="text-green-600 dark:text-green-400">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          Copy Link
                        </>
                      )}
                    </button>
                  </td>

                  {/* Country */}
                  <td className="px-6 py-4">
                    {profile.country ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                        {profile.country}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">--</span>
                    )}
                  </td>

                  {/* Specializations */}
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {(profile.specializations || []).slice(0, 3).map((s) => (
                        <span key={s} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300">
                          {s}
                        </span>
                      ))}
                      {(profile.specializations || []).length > 3 && (
                        <span className="text-xs text-gray-400">+{(profile.specializations || []).length - 3}</span>
                      )}
                      {(!profile.specializations || profile.specializations.length === 0) && (
                        <span className="text-xs text-gray-400">--</span>
                      )}
                    </div>
                  </td>

                  {/* Booking Page Status */}
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                      profile.bookingPageEnabled
                        ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                        : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                    }`}>
                      {profile.bookingPageEnabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </td>

                  {/* Event Count */}
                  <td className="px-6 py-4 text-center">
                    <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{profile.eventCount}</span>
                  </td>

                  {/* Actions */}
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => navigate(`/admin/scheduling/settings?cpProfileId=${profile.id}`)}
                        className="px-2.5 py-1.5 text-xs text-gray-400 hover:text-gray-200 rounded hover:bg-gray-700 transition-colors"
                        title="Profile Settings"
                      >
                        Settings
                      </button>
                      <button
                        onClick={() => setExpandedCp(expandedCp === profile.id ? null : profile.id)}
                        className="px-2.5 py-1.5 text-xs text-blue-400 hover:text-blue-300 rounded hover:bg-gray-700 transition-colors"
                        title="View Events"
                      >
                        Events ({profile.eventCount})
                      </button>
                      <button
                        onClick={() => setBlockedCp(blockedCp === profile.id ? null : profile.id)}
                        className="px-2.5 py-1.5 text-xs text-amber-500 hover:text-amber-400 rounded hover:bg-gray-700 transition-colors"
                        title="Blocked days"
                      >
                        Blocked days{profile.blockedDays?.length ? ` (${profile.blockedDays.length})` : ''}
                      </button>
                      <button
                        onClick={() => navigate(`/admin/scheduling/event-types/new?cpProfileId=${profile.id}`)}
                        className="px-2.5 py-1.5 text-xs text-green-400 hover:text-green-300 rounded hover:bg-gray-700 transition-colors"
                        title="Create New Event"
                      >
                        + New
                      </button>
                      <button
                        onClick={() => navigate(`/admin/scheduling/bookings?cpProfileId=${profile.id}`)}
                        className="px-2.5 py-1.5 text-xs text-gray-400 hover:text-gray-200 rounded hover:bg-gray-700 transition-colors"
                        title="View Bookings"
                      >
                        Bookings
                      </button>
                    </div>
                  </td>
                </tr>
                {blockedCp === profile.id && (
                  <tr>
                    <td colSpan={7} className="px-6 py-4 bg-gray-50 dark:bg-gray-900/50">
                      <BlockedDaysPanel
                        profileId={profile.id}
                        timezone={profile.timezone || 'America/Chicago'}
                        initial={profile.blockedDays || []}
                        onSaved={(ranges) => setProfiles(prev => prev.map(p => p.id === profile.id ? { ...p, blockedDays: ranges } : p))}
                      />
                    </td>
                  </tr>
                )}
                {expandedCp === profile.id && (
                  <tr>
                    <td colSpan={7} className="px-6 py-4 bg-gray-900/50">
                      {cpEvents.length === 0 ? (
                        <p className="text-sm text-gray-500 text-center py-4">No events configured for this care partner</p>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">Events for {profile.displayName}</p>
                          {cpEvents.map((evt: any) => (
                            <div key={evt.id} className="flex items-center justify-between p-3 bg-gray-800 rounded-lg border border-gray-700">
                              <div className="flex-1">
                                <p className="text-sm font-medium text-gray-200">{evt.name}</p>
                                <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                                  <span>{evt.duration} min</span>
                                  <span>{evt.requiresPayment ? `$${(evt.price / 100).toFixed(2)}` : 'Free'}</span>
                                  <span>{evt.locationType === 'custom' ? 'Online' : 'In-Person'}</span>
                                  {evt.dateOverrides?.length > 0 && (
                                    <span className="text-blue-400">{campSummary(evt)}</span>
                                  )}
                                  {!evt.dateOverrides?.length && (
                                    <span className="text-green-400">General Session</span>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`px-2 py-0.5 rounded text-xs ${evt.isActive ? 'bg-green-900/30 text-green-300' : 'bg-red-900/30 text-red-300'}`}>
                                  {evt.isActive ? 'Active' : 'Inactive'}
                                </span>
                                <button
                                  onClick={() => navigate(`/admin/scheduling/event-types/${evt.id}?cpProfileId=${profile.id}`)}
                                  className="px-2.5 py-1 text-xs text-blue-400 hover:text-blue-300 border border-gray-600 rounded hover:bg-gray-700"
                                >
                                  Edit
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create CP Profile Dialog */}
      {showCreateDialog && (
        <CreateCPDialog
          commonTimezones={commonTimezones}
          onClose={() => setShowCreateDialog(false)}
          onCreated={() => {
            setShowCreateDialog(false);
            loadProfiles();
          }}
        />
      )}
    </div>
  );
}

// ===== Create CP Profile Dialog =====

interface CreateCPDialogProps {
  commonTimezones: string[];
  onClose: () => void;
  onCreated: () => void;
}

function CreateCPDialog({ commonTimezones, onClose, onCreated }: CreateCPDialogProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<Associate[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedAssociate, setSelectedAssociate] = useState<Associate | null>(null);

  const [form, setForm] = useState({
    displayName: '',
    email: '',
    bio: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    specializations: [] as string[],
    country: '',
  });
  const [newSpec, setNewSpec] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Debounced search
  useEffect(() => {
    if (searchTerm.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchAssociatesByName(searchTerm);
        setSearchResults(results);
      } catch (err) {
        console.error('Search failed:', err);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleSelectAssociate = (associate: Associate) => {
    setSelectedAssociate(associate);
    setForm((prev) => ({
      ...prev,
      displayName: associate.displayName || '',
      email: associate.email || '',
      country: associate.country || '',
    }));
    setSearchTerm('');
    setSearchResults([]);
  };

  const handleAddSpecialization = () => {
    const trimmed = newSpec.trim();
    if (trimmed && !form.specializations.includes(trimmed)) {
      setForm((prev) => ({ ...prev, specializations: [...prev.specializations, trimmed] }));
      setNewSpec('');
    }
  };

  const handleRemoveSpecialization = (spec: string) => {
    setForm((prev) => ({
      ...prev,
      specializations: prev.specializations.filter((s) => s !== spec),
    }));
  };

  const handleSubmit = async () => {
    if (!selectedAssociate) {
      setError('Please select an associate');
      return;
    }
    if (!form.displayName) {
      setError('Display name is required');
      return;
    }

    setSaving(true);
    setError('');
    try {
      // Generate a unique slug from display name
      let slug = slugify(form.displayName);
      let attempt = 0;
      while (!(await isUsernameAvailable(slug))) {
        attempt++;
        slug = `${slugify(form.displayName)}-${attempt}`;
      }

      // Create the scheduling profile
      const profile = await createCarePartnerProfile({
        userId: selectedAssociate.authUid || '',
        username: slug,
        displayName: form.displayName,
        email: form.email,
        bio: form.bio,
        timezone: form.timezone,
        bookingPageEnabled: true,
        profileType: 'care_partner',
        associateDocId: selectedAssociate.id,
        associateAuthUid: selectedAssociate.authUid || '',
        specializations: form.specializations,
        country: form.country,
      } as any);

      // Update associate doc with schedulingProfileId
      await updateAssociateDoc(selectedAssociate.id, {
        schedulingProfileId: profile.id,
      });

      onCreated();
    } catch (err: any) {
      console.error('Failed to create CP profile:', err);
      setError(err.message || 'Failed to create profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Create CP Profile</h2>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Associate Search */}
          {!selectedAssociate ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Search Associate
              </label>
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  autoFocus
                />
                {searching && (
                  <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin" />
                )}
              </div>
              {searchResults.length > 0 && (
                <div className="mt-1 border border-gray-200 dark:border-gray-600 rounded-lg max-h-48 overflow-y-auto">
                  {searchResults.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => handleSelectAssociate(a)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-900 dark:text-gray-100 flex items-center justify-between"
                    >
                      <span>{a.displayName}</span>
                      {a.country && (
                        <span className="text-xs text-gray-400">{a.country}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {searchTerm.length >= 2 && searchResults.length === 0 && !searching && (
                <p className="mt-1 text-xs text-gray-400">No associates found</p>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 rounded-lg px-3 py-2">
              <div>
                <p className="text-sm font-medium text-blue-900 dark:text-blue-200">{selectedAssociate.displayName}</p>
                <p className="text-xs text-blue-600 dark:text-blue-400">{selectedAssociate.email || 'No email'}</p>
              </div>
              <button
                onClick={() => {
                  setSelectedAssociate(null);
                  setForm({ displayName: '', email: '', bio: '', timezone: form.timezone, specializations: [], country: '' });
                }}
                className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Form Fields (shown after selecting associate) */}
          {selectedAssociate && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Display Name</label>
                <input
                  type="text"
                  value={form.displayName}
                  onChange={(e) => setForm((prev) => ({ ...prev, displayName: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Bio (optional)</label>
                <textarea
                  value={form.bio}
                  onChange={(e) => setForm((prev) => ({ ...prev, bio: e.target.value }))}
                  rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 resize-none"
                  placeholder="A short bio for the booking page"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Timezone</label>
                <select
                  value={form.timezone}
                  onChange={(e) => setForm((prev) => ({ ...prev, timezone: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                >
                  {commonTimezones.map((tz) => (
                    <option key={tz} value={tz}>{tz.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Specializations</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {form.specializations.map((s) => (
                    <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300">
                      {s}
                      <button onClick={() => handleRemoveSpecialization(s)} className="hover:text-blue-900 dark:hover:text-blue-100">
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSpec}
                    onChange={(e) => setNewSpec(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddSpecialization(); } }}
                    placeholder="e.g. Vital Signs"
                    className="flex-1 px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  />
                  <button
                    onClick={handleAddSpecialization}
                    disabled={!newSpec.trim()}
                    className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-5 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !selectedAssociate || !form.displayName}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Create Profile
          </button>
        </div>
      </div>
    </div>
  );
}
