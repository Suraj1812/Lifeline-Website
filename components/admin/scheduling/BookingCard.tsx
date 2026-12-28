import React from 'react';
import { Clock, MapPin, User, Video, Phone, Building2, MoreVertical, ArrowRight, RotateCcw } from 'lucide-react';
import { formatInTimeZone } from 'date-fns-tz';
import type { Booking } from '@/types/scheduling';

interface BookingCardProps {
  booking: Booking;
  onView: (id: string) => void;
  onCancel?: (id: string) => void;
  onMarkComplete?: (id: string) => void;
  onMarkNoShow?: (id: string) => void;
  onReschedule?: (id: string) => void;
  onFollowRescheduleLink?: (newBookingId: string) => void;
  highlighted?: boolean;
}

const STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  confirmed: { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-700 dark:text-green-300' },
  cancelled: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-700 dark:text-red-300' },
  rescheduled: { bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-700 dark:text-amber-300' },
  completed: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-700 dark:text-blue-300' },
  'no-show': { bg: 'bg-gray-100 dark:bg-gray-700', text: 'text-gray-700 dark:text-gray-300' },
};

const LOCATION_ICONS: Record<string, React.ElementType> = {
  'google-meet': Video,
  'in-person': Building2,
  'phone': Phone,
  'custom': MapPin,
};

export default function BookingCard({
  booking,
  onView,
  onCancel,
  onMarkComplete,
  onMarkNoShow,
  onReschedule,
  onFollowRescheduleLink,
  highlighted,
}: BookingCardProps) {
  const [showMenu, setShowMenu] = React.useState(false);
  const statusStyle = STATUS_STYLES[booking.status] || STATUS_STYLES.confirmed;
  const LocationIcon = LOCATION_ICONS[booking.locationType] || MapPin;

  const formattedDate = (() => {
    try {
      return formatInTimeZone(new Date(booking.startTime), booking.timezone || 'UTC', 'MMM d, yyyy');
    } catch {
      return 'Invalid date';
    }
  })();

  const formattedTime = (() => {
    try {
      const start = formatInTimeZone(new Date(booking.startTime), booking.timezone || 'UTC', 'h:mm a');
      const end = formatInTimeZone(new Date(booking.endTime), booking.timezone || 'UTC', 'h:mm a');
      return `${start} - ${end}`;
    } catch {
      return '';
    }
  })();

  const rescheduledFromLabel = (() => {
    const src = booking.rescheduledFromTime;
    if (!src) return null;
    try {
      const tz = booking.timezone || 'UTC';
      return `${formatInTimeZone(new Date(src), tz, 'MMM d, h:mm a zzz')}`;
    } catch {
      return null;
    }
  })();

  return (
    <div
      className={`border rounded-lg p-4 bg-white dark:bg-gray-800 hover:shadow-sm transition-shadow cursor-pointer ${
        highlighted
          ? 'border-teal-400 dark:border-teal-600 ring-2 ring-teal-200 dark:ring-teal-800'
          : 'border-gray-200 dark:border-gray-700'
      }`}
      onClick={() => onView(booking.id)}
      data-booking-id={booking.id}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="flex items-center gap-1.5 text-sm font-medium text-gray-900 dark:text-gray-100">
              <User size={14} className="text-gray-400" />
              {booking.invitee.name}
            </span>
            <span className={`px-1.5 py-0.5 text-[10px] font-medium rounded ${statusStyle.bg} ${statusStyle.text}`}>
              {booking.status}
            </span>
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
            {booking.invitee.email}
          </p>

          <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1">
              <Clock size={12} />
              {formattedDate} {formattedTime}
            </span>
            <span className="flex items-center gap-1">
              <LocationIcon size={12} />
              {booking.duration} min
            </span>
          </div>

          {/* Rescheduled-from line on the new booking */}
          {rescheduledFromLabel && (
            <div className="mt-2 flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
              <RotateCcw size={11} />
              <span>Rescheduled from {rescheduledFromLabel}</span>
            </div>
          )}

          {/* Rescheduled-to pill on the old (status=rescheduled) booking */}
          {booking.status === 'rescheduled' && booking.rescheduledToBookingId && onFollowRescheduleLink && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onFollowRescheduleLink(booking.rescheduledToBookingId!);
              }}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-300 hover:text-teal-800 dark:hover:text-teal-200 hover:underline"
            >
              Rescheduled — view new booking
              <ArrowRight size={11} />
            </button>
          )}
        </div>

        {booking.status === 'confirmed' && (onCancel || onMarkComplete || onMarkNoShow || onReschedule) && (
          <div className="relative" onClick={e => e.stopPropagation()}>
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <MoreVertical size={14} />
            </button>
            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                <div className="absolute right-0 top-full mt-1 z-20 w-40 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg py-1">
                  {onReschedule && (
                    <button
                      onClick={() => { onReschedule(booking.id); setShowMenu(false); }}
                      className="w-full text-left px-3 py-1.5 text-sm text-teal-700 dark:text-teal-400 hover:bg-gray-50 dark:hover:bg-gray-700 font-medium"
                    >
                      Reschedule
                    </button>
                  )}
                  {onMarkComplete && (
                    <button
                      onClick={() => { onMarkComplete(booking.id); setShowMenu(false); }}
                      className="w-full text-left px-3 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      Mark Complete
                    </button>
                  )}
                  {onMarkNoShow && (
                    <button
                      onClick={() => { onMarkNoShow(booking.id); setShowMenu(false); }}
                      className="w-full text-left px-3 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      Mark No-Show
                    </button>
                  )}
                  {onCancel && (
                    <button
                      onClick={() => { onCancel(booking.id); setShowMenu(false); }}
                      className="w-full text-left px-3 py-1.5 text-sm text-red-600 dark:text-red-400 hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
