import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, ArrowRight } from 'lucide-react';
import { apiRequest } from '@/services/api';
import BookingLayout from '@/components/booking/BookingLayout';
import type { SchedulingProfile, EventType } from '@/types/scheduling';

export default function BookingProfilePage() {
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<SchedulingProfile | null>(null);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!username) return;
    loadProfile();
  }, [username]);

  const loadProfile = async () => {
    if (!username) return;
    setLoading(true);
    try {
      const p = await apiRequest<SchedulingProfile>(`/scheduling/profiles/${username}`);
      setProfile(p);
      const { eventTypes: ets } = await apiRequest<{ eventTypes: EventType[] }>(`/scheduling/profiles/${username}/event-types`);
      setEventTypes(ets);
    } catch (err: any) {
      setError(err.status === 404 ? 'This booking page does not exist.' : 'Failed to load booking page.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <BookingLayout>
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </BookingLayout>
    );
  }

  if (error || !profile) {
    return (
      <BookingLayout>
        <div className="text-center py-20">
          <p className="text-gray-500 dark:text-gray-400">{error || 'Page not found.'}</p>
        </div>
      </BookingLayout>
    );
  }

  const primaryColor = profile.branding?.primaryColor || '#3B82F6';

  return (
    <BookingLayout profile={profile} maxWidth="md">
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm">
        {/* Profile header */}
        <div className="p-6 text-center border-b border-gray-100 dark:border-gray-700">
          {profile.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" className="w-16 h-16 rounded-full mx-auto mb-3 object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center text-xl font-bold text-white"
              style={{ backgroundColor: primaryColor }}>
              {profile.displayName.charAt(0)}
            </div>
          )}
          <h1 className="text-lg font-bold text-gray-900 dark:text-gray-100">{profile.displayName}</h1>
          {profile.bio && <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{profile.bio}</p>}
          {profile.welcomeMessage && (
            <p className="text-sm text-gray-600 dark:text-gray-300 mt-2">{profile.welcomeMessage}</p>
          )}
        </div>

        {/* Event types list */}
        <div className="p-4 space-y-2">
          {eventTypes.length === 0 ? (
            <p className="text-center text-sm text-gray-500 dark:text-gray-400 py-8">
              No event types available.
            </p>
          ) : (
            eventTypes.map(et => (
              <button
                key={et.id}
                onClick={() => navigate(`/book/${username}/${et.slug}`)}
                className="w-full p-4 text-left border border-gray-200 dark:border-gray-600 rounded-xl hover:border-blue-300 dark:hover:border-blue-500 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-10 rounded-full flex-shrink-0" style={{ backgroundColor: et.color }} />
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                      {et.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                      <Clock size={12} />
                      <span>{et.duration} min</span>
                      {et.requiresPayment && et.price && (
                        <span className="text-green-600 dark:text-green-400 font-medium">
                          ${(et.price / 100).toFixed(2)}
                        </span>
                      )}
                    </div>
                    {et.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">{et.description}</p>
                    )}
                  </div>
                  <ArrowRight size={16} className="text-gray-400 group-hover:text-blue-500 transition-colors" />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </BookingLayout>
  );
}
