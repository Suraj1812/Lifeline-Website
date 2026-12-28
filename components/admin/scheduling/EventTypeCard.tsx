import React from 'react';
import { Clock, MapPin, Users, ExternalLink, Eye, EyeOff, MoreVertical } from 'lucide-react';
import type { EventType } from '@/types/scheduling';

interface EventTypeCardProps {
  eventType: EventType;
  username: string;
  onEdit: (id: string) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
}

const LOCATION_LABELS: Record<string, string> = {
  'google-meet': 'Google Meet',
  'in-person': 'In Person',
  'phone': 'Phone Call',
  'custom': 'Custom',
};

export default function EventTypeCard({ eventType, username, onEdit, onToggleActive, onDelete }: EventTypeCardProps) {
  const [showMenu, setShowMenu] = React.useState(false);

  const bookingUrl = `/book/${username}/${eventType.slug}`;

  return (
    <div
      className={`relative border rounded-lg p-4 transition-all hover:shadow-sm ${
        eventType.isActive
          ? 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'
          : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 opacity-75'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-3 h-full min-h-[40px] rounded-full flex-shrink-0"
          style={{ backgroundColor: eventType.color }}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
              {eventType.name || 'Untitled Event'}
            </h3>
            {!eventType.isActive && (
              <span className="px-1.5 py-0.5 text-[10px] font-medium bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300 rounded">
                Inactive
              </span>
            )}
            {eventType.isHidden && (
              <EyeOff size={12} className="text-gray-400" />
            )}
          </div>

          <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1">
              <Clock size={12} />
              {eventType.duration} min
            </span>
            <span className="flex items-center gap-1">
              <MapPin size={12} />
              {LOCATION_LABELS[eventType.locationType] || eventType.locationType}
            </span>
            {eventType.type !== 'one-on-one' && (
              <span className="flex items-center gap-1">
                <Users size={12} />
                {eventType.type === 'group' ? 'Group' : 'Round Robin'}
              </span>
            )}
            {eventType.requiresPayment && eventType.price && (
              <span className="text-green-600 dark:text-green-400 font-medium">
                ${(eventType.price / 100).toFixed(2)}
              </span>
            )}
          </div>

          {eventType.description && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">
              {eventType.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => window.open(bookingUrl, '_blank')}
            className="p-1.5 text-gray-400 hover:text-blue-500 transition-colors"
            title="Preview booking page"
          >
            <ExternalLink size={14} />
          </button>
          <div className="relative">
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <MoreVertical size={14} />
            </button>
            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 top-full mt-1 z-20 w-36 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg py-1">
                  <button
                    onClick={() => { onEdit(eventType.id); setShowMenu(false); }}
                    className="w-full text-left px-3 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => { onToggleActive(eventType.id, !eventType.isActive); setShowMenu(false); }}
                    className="w-full text-left px-3 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    {eventType.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    onClick={() => { onDelete(eventType.id); setShowMenu(false); }}
                    className="w-full text-left px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
