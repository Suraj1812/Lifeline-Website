import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, Calendar, CalendarCheck, CalendarX, RefreshCw, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getBookingsByHost, getBookingsByProfile } from '@/services/firestoreBookings';
import BookingCard from '@/components/admin/scheduling/BookingCard';
import BookingFilters from '@/components/admin/scheduling/BookingFilters';
import RescheduleBookingModal from '@/components/admin/scheduling/RescheduleBookingModal';
import { apiRequest } from '@/services/api';
import type { Booking, BookingStatus } from '@/types/scheduling';
import { countCancelled } from '@/utils/bookingAdminLabels';

export default function BookingsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const cpProfileId = searchParams.get('cpProfileId');
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<BookingStatus | 'all'>('all');
  const [dateRange, setDateRange] = useState<'upcoming' | 'past' | 'today' | 'week' | 'month' | 'all'>('upcoming');
  const [search, setSearch] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [showRescheduledCancelled, setShowRescheduledCancelled] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    loadBookings();
  }, [user?.uid]);

  const loadBookings = async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const data = cpProfileId
        ? await getBookingsByProfile(cpProfileId)
        : await getBookingsByHost(user.uid);
      setBookings(data);
    } catch (err) {
      console.error('Failed to load bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredBookings = useMemo(() => {
    let result = [...bookings];
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Status filter
    if (status !== 'all') {
      result = result.filter(b => b.status === status);
    } else if (!showRescheduledCancelled && (dateRange === 'upcoming' || dateRange === 'today' || dateRange === 'week' || dateRange === 'month')) {
      // Hide rescheduled/cancelled from forward-looking views unless explicitly shown.
      // Past/all intentionally keeps them (audit history).
      result = result.filter(b => b.status !== 'rescheduled' && b.status !== 'cancelled');
    }

    // Date range filter
    switch (dateRange) {
      case 'upcoming':
        result = result.filter(b => new Date(b.startTime) >= now);
        result.sort((a, b) => a.startTime.localeCompare(b.startTime));
        break;
      case 'past':
        result = result.filter(b => new Date(b.startTime) < now);
        break;
      case 'today': {
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        result = result.filter(b => {
          const d = new Date(b.startTime);
          return d >= today && d < tomorrow;
        });
        break;
      }
      case 'week': {
        const weekEnd = new Date(today);
        weekEnd.setDate(weekEnd.getDate() + 7);
        result = result.filter(b => {
          const d = new Date(b.startTime);
          return d >= today && d < weekEnd;
        });
        break;
      }
      case 'month': {
        const monthEnd = new Date(today);
        monthEnd.setMonth(monthEnd.getMonth() + 1);
        result = result.filter(b => {
          const d = new Date(b.startTime);
          return d >= today && d < monthEnd;
        });
        break;
      }
    }

    // Search filter
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(b =>
        b.invitee.name.toLowerCase().includes(q) ||
        b.invitee.email.toLowerCase().includes(q)
      );
    }

    return result;
  }, [bookings, status, dateRange, search]);

  const stats = useMemo(() => {
    const now = new Date();
    return {
      total: bookings.length,
      upcoming: bookings.filter(b => b.status === 'confirmed' && new Date(b.startTime) >= now).length,
      completed: bookings.filter(b => b.status === 'completed').length,
      // Unpaid holds the system let expire are not real cancellations.
      cancelled: countCancelled(bookings),
    };
  }, [bookings]);

  const handleCancel = async (id: string) => {
    if (!confirm('Cancel this booking? The invitee will be notified.')) return;
    try {
      await apiRequest(`/scheduling/admin/bookings/${id}/cancel`, { method: 'POST', requireAuth: true });
      setBookings(prev => prev.map(b => b.id === id ? { ...b, status: 'cancelled' as BookingStatus } : b));
    } catch (err) {
      console.error('Failed to cancel:', err);
    }
  };

  const handleFollowRescheduleLink = (newBookingId: string) => {
    const target = bookings.find(b => b.id === newBookingId);
    if (!target) return;
    // If the new booking is hidden by current filters, reveal it.
    if (target.status === 'confirmed' && dateRange !== 'all' && dateRange !== 'upcoming') {
      setDateRange('all');
    }
    setHighlightId(newBookingId);
    // Scroll after paint
    setTimeout(() => {
      const el = document.querySelector(`[data-booking-id="${newBookingId}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
    // Clear highlight after a few seconds
    setTimeout(() => setHighlightId(null), 3000);
  };

  const handleStatusUpdate = async (id: string, newStatus: BookingStatus) => {
    try {
      await apiRequest(`/scheduling/admin/bookings/${id}/status`, {
        method: 'PUT',
        body: { status: newStatus },
        requireAuth: true,
      });
      setBookings(prev => prev.map(b => b.id === id ? { ...b, status: newStatus } : b));
    } catch (err) {
      console.error('Failed to update status:', err);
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
      {cpProfileId && (
        <button
          onClick={() => navigate('/admin/scheduling/care-partners')}
          className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
        >
          <ArrowLeft size={14} />
          Back to Care Partners
        </button>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Bookings</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {filteredBookings.length} booking{filteredBookings.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          onClick={loadBookings}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <Calendar size={14} className="text-blue-500" />
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Total</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{stats.total}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <CalendarClock size={14} className="text-amber-500" />
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Upcoming</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{stats.upcoming}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <CalendarCheck size={14} className="text-green-500" />
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Completed</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{stats.completed}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <CalendarX size={14} className="text-red-500" />
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Cancelled</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{stats.cancelled}</p>
        </div>
      </div>

      <BookingFilters
        status={status}
        dateRange={dateRange}
        search={search}
        onStatusChange={setStatus}
        onDateRangeChange={setDateRange}
        onSearchChange={setSearch}
      />

      {status === 'all' && (dateRange === 'upcoming' || dateRange === 'today' || dateRange === 'week' || dateRange === 'month') && (
        <label className="inline-flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showRescheduledCancelled}
            onChange={e => setShowRescheduledCancelled(e.target.checked)}
            className="rounded border-gray-300 dark:border-gray-600 text-teal-600 focus:ring-teal-500"
          />
          Show rescheduled & cancelled bookings
        </label>
      )}

      {filteredBookings.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl">
          <CalendarClock size={32} className="mx-auto text-gray-300 dark:text-gray-600 mb-3" />
          <p className="text-sm text-gray-500 dark:text-gray-400">No bookings found.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {filteredBookings.map(booking => (
            <BookingCard
              key={booking.id}
              booking={booking}
              highlighted={highlightId === booking.id}
              onView={id => navigate(`/admin/scheduling/bookings/${id}`)}
              onReschedule={booking.status === 'confirmed' ? (id) => {
                const b = bookings.find(x => x.id === id);
                if (b) setRescheduleTarget(b);
              } : undefined}
              onCancel={booking.status === 'confirmed' ? handleCancel : undefined}
              onMarkComplete={booking.status === 'confirmed' ? (id) => handleStatusUpdate(id, 'completed') : undefined}
              onMarkNoShow={booking.status === 'confirmed' ? (id) => handleStatusUpdate(id, 'no-show') : undefined}
              onFollowRescheduleLink={handleFollowRescheduleLink}
            />
          ))}
        </div>
      )}

      {rescheduleTarget && (
        <RescheduleBookingModal
          booking={rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
          onSuccess={() => {
            setRescheduleTarget(null);
            loadBookings();
          }}
        />
      )}
    </div>
  );
}
