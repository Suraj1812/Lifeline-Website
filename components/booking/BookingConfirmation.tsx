import React from 'react';
import { CheckCircle, Clock, MapPin, Calendar, Video, Phone, Building2, ExternalLink } from 'lucide-react';
import { formatInTimeZone } from 'date-fns-tz';
import type { Booking, EventType } from '@/types/scheduling';

interface BookingConfirmationProps {
  booking: Booking;
  eventType?: EventType | null;
  confirmationMessage?: string;
  primaryColor?: string;
}

export default function BookingConfirmation({
  booking,
  eventType,
  confirmationMessage,
  primaryColor = '#3B82F6',
}: BookingConfirmationProps) {
  const formattedDate = (() => {
    try {
      return formatInTimeZone(new Date(booking.startTime), booking.timezone, 'EEEE, MMMM d, yyyy');
    } catch { return 'Date'; }
  })();

  const formattedTime = (() => {
    try {
      const start = formatInTimeZone(new Date(booking.startTime), booking.timezone, 'h:mm a');
      const end = formatInTimeZone(new Date(booking.endTime), booking.timezone, 'h:mm a');
      return `${start} - ${end}`;
    } catch { return ''; }
  })();

  const LocationIcon = booking.locationType === 'google-meet' ? Video :
    booking.locationType === 'in-person' ? Building2 :
      booking.locationType === 'phone' ? Phone : MapPin;

  // Generate Google Calendar link
  const getGoogleCalLink = () => {
    const start = new Date(booking.startTime).toISOString().replace(/[-:]/g, '').replace('.000Z', 'Z');
    const end = new Date(booking.endTime).toISOString().replace(/[-:]/g, '').replace('.000Z', 'Z');
    const title = encodeURIComponent(eventType?.name || 'Meeting');
    const details = encodeURIComponent(booking.meetingLink ? `Join: ${booking.meetingLink}` : '');
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${start}/${end}&details=${details}`;
  };

  return (
    <div className="text-center">
      {/* Success icon */}
      <div className="flex justify-center mb-4">
        <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ backgroundColor: `${primaryColor}15` }}>
          <CheckCircle size={28} style={{ color: primaryColor }} />
        </div>
      </div>

      <h2 className="text-xl font-bold text-gray-900 mb-1">
        You're scheduled!
      </h2>
      <p className="text-sm text-gray-500 mb-6">
        {confirmationMessage || 'A confirmation email has been sent to your inbox.'}
      </p>

      {/* Booking details card */}
      <div className="text-left bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-3">
        {eventType && (
          <h3 className="font-semibold text-gray-900">{eventType.name}</h3>
        )}

        <div className="flex items-center gap-2 text-sm text-gray-700">
          <Calendar size={14} className="text-gray-400 flex-shrink-0" />
          <span>{formattedDate}</span>
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-700">
          <Clock size={14} className="text-gray-400 flex-shrink-0" />
          <span>{formattedTime} ({booking.timezone.replace(/_/g, ' ')})</span>
        </div>

        <div className="flex items-center gap-2 text-sm text-gray-700">
          <LocationIcon size={14} className="text-gray-400 flex-shrink-0" />
          <span>
            {booking.locationType === 'google-meet' ? 'Google Meet' :
              booking.locationType === 'in-person' ? 'In Person' :
                booking.locationType === 'phone' ? 'Phone Call' : 'Custom'}
          </span>
        </div>

        {booking.meetingLink && (
          <a
            href={booking.meetingLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
            style={{ color: primaryColor }}
          >
            <ExternalLink size={12} />
            Join Meeting
          </a>
        )}
      </div>

      {/* Calendar links */}
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <a
          href={getGoogleCalLink()}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
        >
          Add to Google Calendar
        </a>
      </div>

      {/* Manage links */}
      <div className="mt-6 pt-4 border-t border-gray-200">
        <p className="text-xs text-gray-400">
          Need to make changes? Check your confirmation email for reschedule and cancellation links.
        </p>
      </div>
    </div>
  );
}
