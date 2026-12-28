import React from 'react';
import { Clock, MapPin, Video, Phone, Building2 } from 'lucide-react';
import type { EventType, SchedulingProfile } from '@/types/scheduling';

interface EventTypePreviewProps {
  eventType: Partial<EventType>;
  profile?: SchedulingProfile | null;
}

const LOCATION_ICONS: Record<string, React.ElementType> = {
  'google-meet': Video,
  'in-person': Building2,
  'phone': Phone,
  'custom': MapPin,
};

export default function EventTypePreview({ eventType, profile }: EventTypePreviewProps) {
  const LocationIcon = LOCATION_ICONS[eventType.locationType || 'google-meet'] || MapPin;

  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800 max-w-sm">
      {/* Color bar */}
      <div className="h-1.5" style={{ backgroundColor: eventType.color || '#3B82F6' }} />

      <div className="p-5">
        {/* Host info */}
        {profile && (
          <div className="flex items-center gap-2 mb-4">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-600 flex items-center justify-center text-xs font-medium text-gray-600 dark:text-gray-300">
                {profile.displayName?.charAt(0) || '?'}
              </div>
            )}
            <span className="text-sm text-gray-600 dark:text-gray-400">{profile.displayName}</span>
          </div>
        )}

        {/* Event name */}
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          {eventType.name || 'Event Name'}
        </h3>

        {/* Meta */}
        <div className="flex items-center gap-4 mt-3 text-sm text-gray-500 dark:text-gray-400">
          <span className="flex items-center gap-1.5">
            <Clock size={14} />
            {eventType.duration || 30} min
          </span>
          <span className="flex items-center gap-1.5">
            <LocationIcon size={14} />
            {eventType.locationType === 'google-meet' ? 'Google Meet' :
              eventType.locationType === 'in-person' ? 'In Person' :
                eventType.locationType === 'phone' ? 'Phone' : 'Custom'}
          </span>
        </div>

        {/* Description */}
        {eventType.description && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-3 line-clamp-3">
            {eventType.description}
          </p>
        )}

        {/* Price */}
        {eventType.requiresPayment && eventType.price && (
          <div className="mt-3 text-sm font-medium text-green-600 dark:text-green-400">
            ${(eventType.price / 100).toFixed(2)} {eventType.currency?.toUpperCase() || 'USD'}
          </div>
        )}

        {/* Calendar placeholder */}
        <div className="mt-5 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
          <div className="text-center text-xs text-gray-400 dark:text-gray-500">
            Calendar will appear here
          </div>
        </div>
      </div>
    </div>
  );
}
