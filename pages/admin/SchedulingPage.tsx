// Original imports commented out for future use
// import React, { useState, useEffect } from 'react';
// import { useNavigate } from 'react-router-dom';
// import { Plus, CalendarClock, Calendar, Users, ExternalLink } from 'lucide-react';
// import { useAuth } from '@/contexts/AuthContext';
// import { getProfileByUserId } from '@/services/firestoreSchedulingProfiles';
// import { getEventTypesByUser } from '@/services/firestoreEventTypes';
// import { getBookingStats, getUpcomingBookings } from '@/services/firestoreBookings';
// import EventTypeCard from '@/components/admin/scheduling/EventTypeCard';
// import BookingCard from '@/components/admin/scheduling/BookingCard';
// import { updateEventType, deleteEventType } from '@/services/firestoreEventTypes';
// import type { EventType, SchedulingProfile, Booking } from '@/types/scheduling';

import ComingSoon from '@/components/admin/ComingSoon';

export default function SchedulingPage() {
  return (
    <ComingSoon
      title="Scheduling"
      message="The scheduling feature is under development and will be available soon."
      showBackButton={false}
    />
  );
}

/* Original implementation preserved for future re-enablement:

export default function SchedulingPageOriginal() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [profile, setProfile] = useState<SchedulingProfile | null>(null);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [upcomingBookings, setUpcomingBookings] = useState<Booking[]>([]);
  const [stats, setStats] = useState({ total: 0, upcoming: 0, completed: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) return;
    loadData();
  }, [user?.uid]);

  const loadData = async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const [p, et, ub, s] = await Promise.all([
        getProfileByUserId(user.uid),
        getEventTypesByUser(user.uid),
        getUpcomingBookings(user.uid, 5),
        getBookingStats(user.uid),
      ]);
      setProfile(p);
      setEventTypes(et);
      setUpcomingBookings(ub);
      setStats(s);
    } catch (err) {
      console.error('Failed to load scheduling data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActive = async (id: string, active: boolean) => {
    try {
      await updateEventType(id, { isActive: active });
      setEventTypes(prev => prev.map(e => e.id === id ? { ...e, isActive: active } : e));
    } catch (err) {
      console.error('Failed to toggle event type:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this event type? This cannot be undone.')) return;
    try {
      await deleteEventType(id);
      setEventTypes(prev => prev.filter(e => e.id !== id));
    } catch (err) {
      console.error('Failed to delete event type:', err);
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
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Scheduling</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage event types and bookings
          </p>
        </div>
        <div className="flex items-center gap-2">
          {profile && (
            <button
              onClick={() => window.open(`/book/${profile.username}`, '_blank')}
              className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 flex items-center gap-1.5"
            >
              <ExternalLink size={14} />
              View Booking Page
            </button>
          )}
          <button
            onClick={() => navigate('/admin/scheduling/event-types/new')}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-1.5"
          >
            <Plus size={14} />
            New Event Type
          </button>
        </div>
      </div>

      {!profile && (
        <div className="p-6 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
          <div className="flex items-center gap-3">
            <CalendarClock size={24} className="text-blue-600 dark:text-blue-400" />
            <div>
              <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-200">
                Set up your scheduling profile
              </h3>
              <p className="text-sm text-blue-700 dark:text-blue-300 mt-0.5">
                Configure your availability, timezone, and booking page before creating event types.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/admin/scheduling/settings')}
            className="mt-3 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Set Up Profile
          </button>
        </div>
      )}

      {profile && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Bookings', value: stats.total, icon: Calendar },
            { label: 'Upcoming', value: stats.upcoming, icon: CalendarClock },
            { label: 'Completed', value: stats.completed, icon: Users },
            { label: 'Event Types', value: eventTypes.length, icon: CalendarClock },
          ].map(stat => (
            <div key={stat.label} className="p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl">
              <div className="flex items-center gap-2 mb-1">
                <stat.icon size={14} className="text-gray-400" />
                <span className="text-xs text-gray-500 dark:text-gray-400">{stat.label}</span>
              </div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Event Types</h2>
        </div>
        {eventTypes.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl">
            <CalendarClock size={32} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">No event types yet.</p>
            <button
              onClick={() => navigate('/admin/scheduling/event-types/new')}
              className="mt-3 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              Create your first event type
            </button>
          </div>
        ) : (
          <div className="grid gap-3">
            {eventTypes.map(et => (
              <EventTypeCard
                key={et.id}
                eventType={et}
                username={profile?.username || ''}
                onEdit={id => navigate(`/admin/scheduling/event-types/${id}`)}
                onToggleActive={handleToggleActive}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>

      {upcomingBookings.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Upcoming Bookings</h2>
            <button
              onClick={() => navigate('/admin/scheduling/bookings')}
              className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              View all
            </button>
          </div>
          <div className="grid gap-3">
            {upcomingBookings.map(b => (
              <BookingCard
                key={b.id}
                booking={b}
                onView={id => navigate(`/admin/scheduling/bookings/${id}`)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
*/
