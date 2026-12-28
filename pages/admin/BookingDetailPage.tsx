import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, User, Mail, Phone, Video, Building2, Globe, ExternalLink, XCircle } from 'lucide-react';
import { formatInTimeZone } from 'date-fns-tz';
import { getBookingById } from '@/services/firestoreBookings';
import { getEventTypeById } from '@/services/firestoreEventTypes';
import { apiRequest } from '@/services/api';
import type { Booking, EventType, BookingStatus } from '@/types/scheduling';
import { cancellationLabel, paymentStatusLabel, prepAcknowledgementRows } from '@/utils/bookingAdminLabels';

export default function BookingDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [eventType, setEventType] = useState<EventType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    loadBooking();
  }, [id]);

  const loadBooking = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const b = await getBookingById(id);
      if (!b) {
        navigate('/admin/scheduling/bookings');
        return;
      }
      setBooking(b);
      if (b.eventTypeId) {
        const et = await getEventTypeById(b.eventTypeId);
        setEventType(et);
      }
    } catch (err) {
      console.error('Failed to load booking:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!booking || !confirm('Cancel this booking? The invitee will be notified.')) return;
    try {
      await apiRequest(`/scheduling/admin/bookings/${booking.id}/cancel`, {
        method: 'POST',
        requireAuth: true,
      });
      setBooking(prev => prev ? { ...prev, status: 'cancelled', cancelledBy: 'host', cancelledAt: new Date().toISOString() } : null);
    } catch (err) {
      console.error('Failed to cancel:', err);
    }
  };

  const handleStatusUpdate = async (newStatus: BookingStatus) => {
    if (!booking) return;
    try {
      await apiRequest(`/scheduling/admin/bookings/${booking.id}/status`, {
        method: 'PUT',
        body: { status: newStatus },
        requireAuth: true,
      });
      setBooking(prev => prev ? { ...prev, status: newStatus } : null);
    } catch (err) {
      console.error('Failed to update:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!booking) return null;

  const formatBookingDate = () => {
    try {
      return formatInTimeZone(new Date(booking.startTime), booking.timezone || 'UTC', 'EEEE, MMMM d, yyyy');
    } catch { return 'Invalid date'; }
  };

  const formatBookingTime = () => {
    try {
      const start = formatInTimeZone(new Date(booking.startTime), booking.timezone || 'UTC', 'h:mm a');
      const end = formatInTimeZone(new Date(booking.endTime), booking.timezone || 'UTC', 'h:mm a');
      return `${start} - ${end}`;
    } catch { return ''; }
  };

  const STATUS_LABELS: Record<string, { label: string; color: string }> = {
    confirmed: { label: 'Confirmed', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
    cancelled: { label: 'Cancelled', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
    completed: { label: 'Completed', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
    'no-show': { label: 'No-Show', color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
    rescheduled: { label: 'Rescheduled', color: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  };

  const statusInfo = STATUS_LABELS[booking.status] || STATUS_LABELS.confirmed;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/admin/scheduling/bookings')}
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Booking Details</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">{eventType?.name || 'Event'}</p>
          </div>
        </div>
        <span className={`px-2 py-1 text-xs font-medium rounded ${statusInfo.color}`}>
          {statusInfo.label}
        </span>
      </div>

      {/* Booking Info */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-5">
        {/* Date & Time */}
        <div>
          <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Date & Time</h3>
          <div className="flex items-center gap-3 text-sm text-gray-900 dark:text-gray-100">
            <Clock size={16} className="text-gray-400" />
            <div>
              <p className="font-medium">{formatBookingDate()}</p>
              <p className="text-gray-500 dark:text-gray-400">{formatBookingTime()} ({booking.timezone})</p>
            </div>
          </div>
        </div>

        {/* Invitee */}
        <div>
          <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Invitee</h3>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm">
              <User size={14} className="text-gray-400" />
              <span className="text-gray-900 dark:text-gray-100">{booking.invitee.name}</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Mail size={14} className="text-gray-400" />
              <span className="text-gray-700 dark:text-gray-300">{booking.invitee.email}</span>
            </div>
            {booking.invitee.phone && (
              <div className="flex items-center gap-2 text-sm">
                <Phone size={14} className="text-gray-400" />
                <span className="text-gray-700 dark:text-gray-300">{booking.invitee.phone}</span>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm">
              <Globe size={14} className="text-gray-400" />
              <span className="text-gray-500 dark:text-gray-400">{booking.invitee.timezone}</span>
            </div>
          </div>
        </div>

        {/* Location */}
        <div>
          <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Location</h3>
          <div className="flex items-center gap-2 text-sm">
            {booking.locationType === 'google-meet' ? <Video size={14} className="text-gray-400" /> :
              booking.locationType === 'in-person' ? <Building2 size={14} className="text-gray-400" /> :
                <MapPin size={14} className="text-gray-400" />}
            <span className="text-gray-900 dark:text-gray-100">
              {booking.locationType === 'google-meet' ? 'Google Meet' :
                booking.locationType === 'in-person' ? 'In Person' :
                  booking.locationType === 'phone' ? 'Phone Call' : 'Custom'}
            </span>
          </div>
          {booking.meetingLink && (
            <a href={booking.meetingLink} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1 mt-1 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400">
              <ExternalLink size={12} />
              Join Meeting
            </a>
          )}
          {booking.locationDetails && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{booking.locationDetails}</p>
          )}
        </div>

        {/* Notes */}
        {booking.invitee.notes && (
          <div>
            <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Notes</h3>
            <p className="text-sm text-gray-700 dark:text-gray-300">{booking.invitee.notes}</p>
          </div>
        )}

        {/* Custom Answers */}
        {booking.invitee.answers && Object.keys(booking.invitee.answers).length > 0 && (
          <div>
            <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Responses</h3>
            <div className="space-y-2">
              {Object.entries(booking.invitee.answers).map(([key, value]) => (
                <div key={key} className="text-sm">
                  <span className="text-gray-500 dark:text-gray-400">{key}:</span>{' '}
                  <span className="text-gray-900 dark:text-gray-100">{String(value)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Payment */}
        {booking.paymentStatus && (
          <div>
            <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Payment</h3>
            <p className="text-sm text-gray-900 dark:text-gray-100">
              {paymentStatusLabel(booking.paymentStatus, booking.amountPaid)}
            </p>
          </div>
        )}

        {/* KYH prep acknowledgement (fasting + app), recorded before payment */}
        {booking.prepAcknowledgement && (() => {
          const ack = prepAcknowledgementRows(booking.prepAcknowledgement, iso => new Date(iso).toLocaleString());
          return (
            <div>
              <h3 className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Prep Acknowledgement</h3>
              <div className="space-y-1 text-sm">
                <p className="text-gray-900 dark:text-gray-100">Fasting and app steps accepted</p>
                <p className="text-gray-600 dark:text-gray-400">Accepted: {ack.acceptedAt}</p>
                <p className="text-gray-600 dark:text-gray-400">Language: {ack.language}</p>
                <p className="text-gray-600 dark:text-gray-400">Version: {ack.version}</p>
              </div>
            </div>
          );
        })()}

        {/* Cancellation info */}
        {booking.status === 'cancelled' && (
          <div className="p-3 bg-red-50 dark:bg-red-900/10 rounded-lg">
            <p className="text-sm text-red-700 dark:text-red-300">
              {cancellationLabel(booking)}
              {booking.cancelledAt && ` on ${new Date(booking.cancelledAt).toLocaleDateString()}`}
            </p>
            {booking.cancellationReason && (
              <p className="text-xs text-red-600 dark:text-red-400 mt-1">Reason: {booking.cancellationReason}</p>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      {booking.status === 'confirmed' && (
        <div className="flex gap-3">
          <button onClick={() => handleStatusUpdate('completed')}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">
            Mark Complete
          </button>
          <button onClick={() => handleStatusUpdate('no-show')}
            className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700">
            Mark No-Show
          </button>
          <button onClick={handleCancel}
            className="px-4 py-2 text-sm text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-1.5">
            <XCircle size={14} />
            Cancel Booking
          </button>
        </div>
      )}

      {/* Metadata */}
      <div className="text-xs text-gray-400 dark:text-gray-500 space-y-1">
        <p>Created: {new Date(booking.createdAt).toLocaleString()}</p>
        <p>Source: {booking.source}</p>
        {booking.leadId && <p>Lead ID: {booking.leadId}</p>}
      </div>
    </div>
  );
}
