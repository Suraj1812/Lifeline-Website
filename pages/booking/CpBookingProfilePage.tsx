import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, MapPin, ArrowRight, Building2, Calendar, Video } from 'lucide-react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/services/firebase';
import GoogleTranslate from '@/components/GoogleTranslate';
import type { SchedulingProfile, EventType } from '@/types/scheduling';
import { KYH_PREVIEW_LINE, isKyhInPerson } from '@/functions/src/shared/kyhPrep';

const KYH_DESCRIPTION =
  'Know Your Health (KYH) is your first step toward understanding your complete wellness picture. ' +
  'Through personalized health assessments covering vital signs, fitness, mental wellness, and ' +
  'blood health, you\'ll receive a comprehensive wellness report with actionable insights.';

export default function CpBookingProfilePage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<SchedulingProfile | null>(null);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    loadProfile();
  }, [slug]);

  const loadProfile = async () => {
    if (!slug || !db) {
      setError('Service unavailable.');
      setLoading(false);
      return;
    }
    setLoading(true);
    let isForwarding = false;
    try {
      // Query Firestore for the scheduling profile by username
      const profilesRef = collection(db, 'lifeline_scheduling_profiles');
      const profileQuery = query(
        profilesRef,
        where('username', '==', slug),
        where('profileType', '==', 'care_partner')
      );
      const profileSnap = await getDocs(profileQuery);

      if (profileSnap.empty) {
        setError('This Care Partner page does not exist.');
        setLoading(false);
        return;
      }

      const profileDoc = profileSnap.docs[0];
      const profileData = { id: profileDoc.id, ...profileDoc.data() } as SchedulingProfile;

      // A retired duplicate profile: its links were already shared, so send visitors to the care partner's real page.
      if (profileData.mergedIntoUsername && profileData.mergedIntoUsername !== slug) {
        isForwarding = true;
        navigate(`/cp/${profileData.mergedIntoUsername}${window.location.search}${window.location.hash}`, { replace: true });
        return;
      }

      if (!profileData.bookingPageEnabled) {
        setError('This booking page is currently unavailable.');
        setLoading(false);
        return;
      }

      setProfile(profileData);

      // Query event types for this profile
      const eventTypesRef = collection(db, 'lifeline_event_types');
      const eventTypesQuery = query(
        eventTypesRef,
        where('profileId', '==', profileData.id),
        where('isActive', '==', true),
        where('isHidden', '==', false)
      );
      const eventTypesSnap = await getDocs(eventTypesQuery);

      const events = eventTypesSnap.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as EventType[];

      // Filter out completed camps (all dateOverrides in the past)
      const today = new Date().toISOString().split('T')[0];
      const activeEvents = events.filter(e => {
        if (!e.dateOverrides?.length) return true; // weekly-only event, always show
        // Has dateOverrides — check if any are in the future
        return e.dateOverrides.some((o: any) => o.date >= today && o.available !== false);
      });

      setEventTypes(activeEvents);
    } catch (err: any) {
      console.error('Error loading CP profile:', err);
      setError('Failed to load booking page.');
    } finally {
      // While forwarding, keep the spinner so "page not found" never flashes before the real page loads.
      if (!isForwarding) setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-3 border-brand-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-brand-textLight">Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
        <div className="px-4 py-6">
          <img src="/logo-dark.png" alt="Lifeline" className="h-12 mx-auto" />
        </div>
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <p className="text-4xl mb-4">404</p>
            <p className="text-brand-textLight">{error || 'Page not found.'}</p>
          </div>
        </div>
      </div>
    );
  }

  const formatPrice = (price: number, currency?: string) => {
    const cur = (currency || 'usd').toUpperCase();
    const amount = price / 100;
    if (cur === 'INR') return `Rs. ${amount.toLocaleString('en-IN')}`;
    return `$${amount.toFixed(2)}`;
  };

  // Only show the KYH description when there are camp events with future dates.
  const today = new Date().toISOString().split('T')[0];
  const hasCampEvents = eventTypes.some(e =>
    e.dateOverrides?.some((o: any) => o.date >= today && o.available !== false)
  );
  const hasKyhInPerson = eventTypes.some(e => isKyhInPerson(e));

  return (
    <div className="min-h-screen bg-brand-bg flex flex-col" style={{ colorScheme: "light" }}>
      {/* Header */}
      <div className="relative px-4 py-5">
        <img src="/logo-dark.png" alt="Lifeline" className="h-12 mx-auto" />
        <div className="absolute top-1/2 right-4 -translate-y-1/2">
          <GoogleTranslate variant="navbar" />
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 px-4 pb-8">
        <div className="max-w-[640px] mx-auto">
          {/* Profile card */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            {/* Profile header */}
            <div className="px-6 pt-8 pb-6 text-center">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-20 h-20 rounded-full mx-auto mb-4 object-cover ring-3 ring-brand-primaryLight"
                />
              ) : (
                <div className="w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center text-2xl font-bold text-white bg-brand-primary">
                  {profile.displayName.charAt(0)}
                </div>
              )}

              <h1 className="text-xl font-bold text-brand-text">
                {profile.displayName}
              </h1>

              {profile.bio && (
                <p className="text-sm text-brand-textLight mt-2 max-w-md mx-auto leading-relaxed">
                  {profile.bio}
                </p>
              )}

              {/* Specializations */}
              {profile.specializations && profile.specializations.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2 mt-4">
                  {profile.specializations.map((spec, i) => (
                    <span
                      key={i}
                      className="px-3 py-1 text-xs font-medium bg-brand-primaryLight text-brand-primary rounded-full"
                    >
                      {spec}
                    </span>
                  ))}
                </div>
              )}

              {/* Country */}
              {profile.country && (
                <p className="text-xs text-brand-textLight mt-3 flex items-center justify-center gap-1">
                  <MapPin size={12} />
                  {profile.country}
                </p>
              )}
            </div>

            {/* KYH description section — only shown when camp events exist */}
            {hasCampEvents && (
              <div className="mx-6 border-t border-gray-100 py-6">
                <h2 className="text-sm font-semibold text-brand-text mb-2">
                  Know Your Health
                </h2>
                <p className="text-sm text-brand-textLight leading-relaxed">
                  {KYH_DESCRIPTION}
                </p>
                {hasKyhInPerson && (
                  <p className="mt-3 text-sm font-medium text-brand-primaryDark leading-relaxed">
                    {KYH_PREVIEW_LINE}
                  </p>
                )}
              </div>
            )}

            {/* Event types */}
            <div className="mx-6 border-t border-gray-100 py-6">
              <h2 className="text-sm font-semibold text-brand-text mb-4">
                Available Sessions
              </h2>

              {eventTypes.length === 0 ? (
                <p className="text-center text-sm text-brand-textLight py-6">
                  No sessions available at the moment.
                </p>
              ) : (
                <div className="space-y-3">
                  {eventTypes.map(et => (
                    <div
                      key={et.id}
                      className="border border-gray-100 rounded-xl p-4 hover:border-brand-accent hover:shadow-sm transition-all"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-brand-text">
                            {et.name}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-brand-textLight">
                            <span className="flex items-center gap-1">
                              <Clock size={12} />
                              {et.duration} min
                            </span>
                            {et.requiresPayment && et.price != null && et.price > 0 ? (
                              <span className="font-semibold text-brand-primary">
                                {formatPrice(et.price, et.currency)}
                              </span>
                            ) : (
                              <span className="font-semibold text-green-600">Free</span>
                            )}
                            {et.locationType === 'in-person' && et.locationDetails && (
                              <span className="flex items-center gap-1">
                                <Building2 size={12} />
                                {et.locationDetails}
                              </span>
                            )}
                            {et.locationType === 'custom' && (et.locationDetails?.startsWith('http') || (et as any).meetingLink) && (
                              <span className="flex items-center gap-1 text-brand-primary">
                                <Video size={12} />
                                Online Session
                              </span>
                            )}
                          </div>
                          {et.description && (
                            <p className="text-xs text-brand-textLight mt-2 line-clamp-2">
                              {et.description}
                            </p>
                          )}
                          {/* Availability hint */}
                          {(() => {
                            const today = new Date().toISOString().split('T')[0];
                            const futureDates = (et.dateOverrides || [])
                              .filter((o: any) => o.date >= today && o.available !== false)
                              .sort((a: any, b: any) => a.date.localeCompare(b.date));
                            if (futureDates.length > 0) {
                              const first = new Date(futureDates[0].date + 'T00:00:00');
                              const last = new Date(futureDates[futureDates.length - 1].date + 'T00:00:00');
                              const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                              return (
                                <p className="text-xs mt-2 flex items-center gap-1 text-brand-primary font-medium">
                                  <Calendar size={12} />
                                  Camp: {fmt(first)}{first.getTime() !== last.getTime() ? ` – ${fmt(last)}` : ''}
                                </p>
                              );
                            }
                            return (
                              <p className="text-xs mt-2 flex items-center gap-1 text-brand-textLight">
                                <Calendar size={12} />
                                Available Mon–Fri
                              </p>
                            );
                          })()}
                        </div>
                      </div>

                      <button
                        onClick={() => navigate(`/cp/${slug}/${et.slug}`)}
                        className="mt-3 w-full py-2.5 text-sm font-medium text-white bg-brand-primary rounded-lg hover:bg-brand-primaryDark transition-colors flex items-center justify-center gap-2"
                      >
                        Book Now
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="py-4 text-center">
        <p className="text-xs text-brand-textLight">
          Powered by{' '}
          <a href="https://atlifeline.org" className="text-brand-primary hover:underline">
            Lifeline
          </a>
        </p>
      </div>
    </div>
  );
}
