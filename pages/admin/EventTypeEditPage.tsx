import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getProfileByUserId, getProfileById } from '@/services/firestoreSchedulingProfiles';
import { getEventTypeById, getEventTypesByProfile, createEventType, updateEventType, isSlugAvailable } from '@/services/firestoreEventTypes';
import AvailabilityEditor from '@/components/admin/scheduling/AvailabilityEditor';
import DateOverrideEditor from '@/components/admin/scheduling/DateOverrideEditor';
import CampDateRangePicker from '@/components/admin/scheduling/CampDateRangePicker';
import IntakeQuestionsEditor from '@/components/admin/scheduling/IntakeQuestionsEditor';
import EventTypePreview from '@/components/admin/scheduling/EventTypePreview';
import RoundRobinSettings from '@/components/admin/scheduling/RoundRobinSettings';
import {
  createDefaultEventType, slugify, DURATION_OPTIONS, SLOT_INCREMENT_OPTIONS, EVENT_COLORS,
  type EventType, type SchedulingProfile, type EventTypeKind, type LocationType, type DateOverride, type TimeSlot,
} from '@/types/scheduling';
import { addCampDates } from '@/utils/campDates';
import { applyKyhCampDefaults } from '@/utils/kyhCampDefaults';
import { loadKyhCampDefaults } from '@/services/kyhCampDefaults';

export default function EventTypeEditPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const cpProfileId = searchParams.get('cpProfileId');
  const { user } = useAuth();
  const isNew = !id || id === 'new';

  const [profile, setProfile] = useState<SchedulingProfile | null>(null);
  const [form, setForm] = useState<Partial<EventType>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [slugError, setSlugError] = useState('');
  // The Care Partner's other events, so the camp range can warn about days already taken.
  const [otherEvents, setOtherEvents] = useState<EventType[]>([]);

  const addCampDateRange = (dates: string[], slot: TimeSlot) => {
    updateField('dateOverrides', addCampDates(form.dateOverrides || [], dates, slot) as DateOverride[]);
  };

  useEffect(() => {
    if (!user?.uid) return;
    loadData();
  }, [user?.uid, id]);

  useEffect(() => {
    if (!profile?.id) return;
    let cancelled = false;
    getEventTypesByProfile(profile.id)
      .then(events => { if (!cancelled) setOtherEvents(events.filter(e => e.id !== id)); })
      .catch(() => { if (!cancelled) setOtherEvents([]); });
    return () => { cancelled = true; };
  }, [profile?.id, id]);

  const loadData = async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const p = cpProfileId
        ? await getProfileById(cpProfileId)
        : await getProfileByUserId(user.uid);
      setProfile(p);

      if (!isNew && id) {
        const et = await getEventTypeById(id);
        if (et) setForm(et);
        else navigate(cpProfileId ? '/admin/scheduling/care-partners' : '/admin/scheduling');
      } else if (p) {
        const draft = createDefaultEventType(p.id, user.uid);
        if (cpProfileId) {
          // A Care Partner camp starts from the same shared values as in the Care Partner app.
          const shared = await loadKyhCampDefaults();
          const started = applyKyhCampDefaults(draft, shared?.campDefaults, {
            country: p.country,
            programPriceInCents: shared?.programPriceInCents,
            durations: DURATION_OPTIONS.map(o => o.value),
          });
          // Typing a name fills the link name; a name filled in for them must do the same,
          // and say so if the Care Partner already uses that link (Create stays off until changed).
          if (started.name) {
            started.slug = slugify(started.name);
            setSlugError((await isSlugAvailable(p.id, started.slug)) ? '' : 'Slug already in use');
          }
          setForm(started);
        } else {
          setForm(draft);
        }
      }
    } catch (err) {
      console.error('Failed to load:', err);
    } finally {
      setLoading(false);
    }
  };

  const updateField = <K extends keyof EventType>(key: K, value: EventType[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    if (key === 'name' && isNew) {
      const slug = slugify(value as string);
      setForm(prev => ({ ...prev, slug }));
    }
  };

  const handleSlugChange = async (value: string) => {
    const cleaned = slugify(value);
    setForm(prev => ({ ...prev, slug: cleaned }));
    if (cleaned && profile) {
      const available = await isSlugAvailable(profile.id, cleaned, isNew ? undefined : id);
      setSlugError(available ? '' : 'Slug already in use');
    }
  };

  const handleSave = async () => {
    if (!user?.uid || !profile || !form.name || !form.slug || slugError) return;
    setSaving(true);
    try {
      if (isNew) {
        const eventData: any = {
          ...createDefaultEventType(profile.id, user.uid),
          ...form,
          profileId: profile.id,
          userId: user.uid,
        };
        // Set CP-specific fields when creating for a care partner
        if (cpProfileId && profile) {
          eventData.associateDocId = profile.associateDocId;
          eventData.associateAuthUid = profile.associateAuthUid;
          eventData.programSlug = eventData.programSlug || 'kyh';
        }
        await createEventType(eventData);
      } else if (id) {
        const { id: _id, createdAt, ...updates } = form as any;
        await updateEventType(id, updates);
      }
      navigate(cpProfileId ? '/admin/scheduling/care-partners' : '/admin/scheduling');
    } catch (err) {
      console.error('Failed to save:', err);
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

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto text-center py-20">
        <p className="text-gray-500 dark:text-gray-400 mb-3">Please set up your scheduling profile first.</p>
        <button onClick={() => navigate('/admin/scheduling/settings')} className="text-blue-600 hover:text-blue-700 text-sm">
          Go to Settings
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(cpProfileId ? '/admin/scheduling/care-partners' : '/admin/scheduling')} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
            <ArrowLeft size={18} />
          </button>
          <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">
            {isNew ? 'New Event Type' : 'Edit Event Type'}
          </h1>
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !form.name || !form.slug || !!slugError}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          {isNew ? 'Create' : 'Save'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Basic Info */}
          <Section title="Basic Info">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label>Event Name</Label>
                <input type="text" value={form.name || ''} onChange={e => updateField('name', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  placeholder="30 Minute Meeting" />
              </div>
              <div>
                <Label>URL Slug</Label>
                <input type="text" value={form.slug || ''} onChange={e => handleSlugChange(e.target.value)}
                  className={`w-full px-3 py-2 text-sm border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${slugError ? 'border-red-300' : 'border-gray-300 dark:border-gray-600'}`}
                  placeholder="30-min-meeting" />
                {slugError && <p className="mt-1 text-xs text-red-600">{slugError}</p>}
              </div>
              <div>
                <Label>Duration</Label>
                <select value={form.duration || 30} onChange={e => updateField('duration', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100">
                  {DURATION_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
              <div className="col-span-2">
                <Label>Description (optional)</Label>
                <textarea value={form.description || ''} onChange={e => updateField('description', e.target.value)} rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 resize-none"
                  placeholder="A brief description shown to invitees" />
              </div>
              <div>
                <Label>Color</Label>
                <div className="flex gap-2">
                  {EVENT_COLORS.map(c => (
                    <button key={c} onClick={() => updateField('color', c)}
                      className={`w-6 h-6 rounded-full border-2 ${form.color === c ? 'border-gray-900 dark:border-white scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
              <div>
                <Label>Type</Label>
                <select value={form.type || 'one-on-one'} onChange={e => updateField('type', e.target.value as EventTypeKind)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100">
                  <option value="one-on-one">One-on-One</option>
                  <option value="group">Group</option>
                  <option value="round-robin">Round Robin</option>
                </select>
              </div>
            </div>
            {form.type === 'group' && (
              <div className="mt-3">
                <Label>Max Attendees</Label>
                <input type="number" min={2} max={100} value={form.groupSettings?.maxAttendees || 10}
                  onChange={e => updateField('groupSettings', { maxAttendees: Number(e.target.value) })}
                  className="w-24 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100" />
              </div>
            )}
            {form.type === 'round-robin' && (
              <div className="mt-4">
                <RoundRobinSettings
                  settings={form.roundRobinSettings || { memberIds: [], strategy: 'round-robin', lastAssignedIndex: 0 }}
                  onChange={s => updateField('roundRobinSettings', s)} />
              </div>
            )}
          </Section>

          {/* Location */}
          <Section title="Location">
            <select value={form.locationType || 'google-meet'} onChange={e => updateField('locationType', e.target.value as LocationType)}
              className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100">
              <option value="google-meet">Google Meet (auto-generated)</option>
              <option value="in-person">In Person</option>
              <option value="phone">Phone Call</option>
              <option value="custom">Custom</option>
            </select>
            {(form.locationType === 'in-person' || form.locationType === 'custom') && (
              <input type="text" value={form.locationDetails || ''} onChange={e => updateField('locationDetails', e.target.value)}
                className="w-full mt-2 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                placeholder={form.locationType === 'in-person' ? 'Address' : 'Meeting URL or instructions'} />
            )}
          </Section>

          {/* Availability */}
          <Section title="Availability">
            <AvailabilityEditor
              availability={form.availability || { monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: [] }}
              onChange={a => updateField('availability', a)} />
          </Section>

          {/* Camp Dates + Date Overrides */}
          <Section title="Date Overrides">
            <CampDateRangePicker
              existingDates={(form.dateOverrides || []).map(o => o.date)}
              otherEvents={otherEvents}
              hostName={profile.displayName}
              cpProfileId={cpProfileId}
              onAdd={addCampDateRange} />
            <DateOverrideEditor overrides={form.dateOverrides || []} onChange={o => updateField('dateOverrides', o)} />
          </Section>

          {/* Scheduling Rules */}
          <Section title="Scheduling Rules">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Buffer before (min)</Label>
                <input type="number" min={0} max={120} value={form.bufferBefore || 0}
                  onChange={e => updateField('bufferBefore', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100" />
              </div>
              <div>
                <Label>Buffer after (min)</Label>
                <input type="number" min={0} max={120} value={form.bufferAfter || 0}
                  onChange={e => updateField('bufferAfter', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100" />
              </div>
              <div>
                <Label>Minimum notice (hours)</Label>
                <input type="number" min={0} value={Math.round((form.minNotice || 60) / 60)}
                  onChange={e => updateField('minNotice', Number(e.target.value) * 60)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100" />
              </div>
              <div>
                <Label>Max advance booking (days)</Label>
                <input type="number" min={1} max={365} value={form.maxAdvance || 60}
                  onChange={e => updateField('maxAdvance', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100" />
              </div>
              <div>
                <Label>Slot increment</Label>
                <select value={form.slotIncrement || 30} onChange={e => updateField('slotIncrement', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100">
                  {SLOT_INCREMENT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  {form.slotIncrement && !SLOT_INCREMENT_OPTIONS.some(o => o.value === form.slotIncrement) && (
                    <option value={form.slotIncrement}>{form.slotIncrement} minutes (session length)</option>
                  )}
                </select>
              </div>
            </div>
          </Section>

          {/* Custom Questions */}
          <Section title="Custom Questions">
            <IntakeQuestionsEditor questions={form.customQuestions || []} onChange={q => updateField('customQuestions', q)} />
          </Section>

          {/* Payment */}
          <Section title="Payment">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={form.requiresPayment || false}
                onChange={e => updateField('requiresPayment', e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-blue-600" />
              <span className="text-sm text-gray-700 dark:text-gray-300">Require payment to book</span>
            </label>
            {form.requiresPayment && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Price ({(form.currency || 'usd').toUpperCase()})</Label>
                  <input type="number" min={0} step={0.01} value={((form.price || 0) / 100).toFixed(2)}
                    onChange={e => updateField('price', Math.round(Number(e.target.value) * 100))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100" />
                </div>
              </div>
            )}
          </Section>

          {/* CRM */}
          <Section title="CRM Integration">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={form.autoCreateLead || false}
                onChange={e => updateField('autoCreateLead', e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-blue-600" />
              <span className="text-sm text-gray-700 dark:text-gray-300">Auto-create lead on booking</span>
            </label>
            {form.autoCreateLead && (
              <div className="mt-3 space-y-3">
                <div>
                  <Label>Tags (comma-separated)</Label>
                  <input type="text" value={form.leadTags?.join(', ') || ''}
                    onChange={e => updateField('leadTags', e.target.value.split(',').map(t => t.trim()).filter(Boolean))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    placeholder="booking, consultation" />
                </div>
                <div>
                  <Label>Lead Stage</Label>
                  <input type="text" value={form.leadStage || ''}
                    onChange={e => updateField('leadStage', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    placeholder="new" />
                </div>
              </div>
            )}
          </Section>

          {/* Confirmation */}
          <Section title="After Booking">
            <div className="space-y-3">
              <div>
                <Label>Confirmation message</Label>
                <textarea value={form.confirmationMessage || ''} onChange={e => updateField('confirmationMessage', e.target.value)} rows={2}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 resize-none"
                  placeholder="You're all set! See you then." />
              </div>
              <div>
                <Label>Redirect URL (optional)</Label>
                <input type="url" value={form.redirectUrl || ''} onChange={e => updateField('redirectUrl', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  placeholder="https://..." />
              </div>
            </div>
          </Section>

          {/* Visibility */}
          <Section title="Visibility">
            <div className="space-y-2">
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.isActive ?? true}
                  onChange={e => updateField('isActive', e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-blue-600" />
                <span className="text-sm text-gray-700 dark:text-gray-300">Active (accepting bookings)</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.isHidden || false}
                  onChange={e => updateField('isHidden', e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-blue-600" />
                <span className="text-sm text-gray-700 dark:text-gray-300">Hidden from booking page (direct link only)</span>
              </label>
            </div>
          </Section>
        </div>

        {/* Right: Preview */}
        <div className="hidden lg:block">
          <div className="sticky top-6">
            <h3 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-3">Preview</h3>
            <EventTypePreview eventType={form} profile={profile} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5">
      <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-4">{title}</h2>
      {children}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">{children}</label>;
}
