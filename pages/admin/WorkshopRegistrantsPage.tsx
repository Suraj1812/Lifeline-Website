import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Download, Users, Calendar, Mail, Phone, MessageCircle, MessageSquare, Send, XCircle, CheckSquare, Square, UserCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { firestoreWorkshopsApi, firestoreWorkshopRegistrationsApi } from '@/services/firestoreWorkshops';
import { firestoreLeadsApi } from '@/services/firestoreLeads';
import { formatWorkshopDateTime } from '@/utils/workshopStatus';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { trackedSourceLabel, csvSafeCell } from '@/utils/trackedSource';
import type { Workshop, WorkshopRegistration } from '@/types/workshop';
import type { Lead } from '@/types/lead';
import { hearAboutUsLabel } from '@/constants/hearAboutUs';

const BulkEmailModal = lazy(() => import('@/components/admin/crm/BulkEmailModal'));
const BulkSMSModal = lazy(() => import('@/components/admin/crm/BulkSMSModal'));
const BulkWhatsAppModal = lazy(() => import('@/components/admin/crm/BulkWhatsAppModal'));
const SendEmailModal = lazy(() => import('@/components/admin/crm/SendEmailModal'));

export default function WorkshopRegistrantsPage() {
  const { workshopId } = useParams<{ workshopId: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const [workshop, setWorkshop] = useState<Workshop | null>(null);
  const [registrations, setRegistrations] = useState<WorkshopRegistration[]>([]);
  const [loading, setLoading] = useState(true);

  // Lead map: registrationId -> Lead object
  const [leadMap, setLeadMap] = useState<Map<string, Lead>>(new Map());
  const leadsResolved = useRef(false);

  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modal state
  const [bulkEmailOpen, setBulkEmailOpen] = useState(false);
  const [bulkSMSOpen, setBulkSMSOpen] = useState(false);
  const [bulkWhatsAppOpen, setBulkWhatsAppOpen] = useState(false);
  const [singleEmailLead, setSingleEmailLead] = useState<Lead | null>(null);
  const [cancelling, setCancelling] = useState<Set<string>>(new Set());
  const [togglingAttendance, setTogglingAttendance] = useState<Set<string>>(new Set());

  // Load workshop + registrations
  useEffect(() => {
    if (!workshopId) return;
    Promise.all([
      firestoreWorkshopsApi.get(workshopId),
      firestoreWorkshopRegistrationsApi.listByWorkshop(workshopId),
    ]).then(([w, regs]) => {
      setWorkshop(w);
      setRegistrations(regs);
      setLoading(false);
    });
  }, [workshopId]);

  // Auto-create leads for registrations missing leadId, then fetch all Lead objects
  const resolveLeads = useCallback(async () => {
    if (!workshopId || registrations.length === 0 || leadsResolved.current) return;
    leadsResolved.current = true;

    const updatedRegs = [...registrations];
    const newLeadMap = new Map<string, Lead>();

    for (const reg of updatedRegs) {
      // Auto-create lead if missing
      if (!reg.leadId) {
        try {
          const lead = await firestoreLeadsApi.createOrUpdateByPhoneOrEmail({
            firstName: reg.firstName,
            lastName: reg.lastName,
            email: reg.email,
            phone: reg.phone || undefined,
            source: 'workshop-subscription',
            sourceDetail: `Workshop registration: ${reg.workshopTitle}`,
            pipeline: 'program',
            stage: 'new',
            stageChangedAt: new Date().toISOString(),
            temperature: 'warm',
            score: 60,
            tags: ['workshop-registrant', 'source:website'],
            followUpCount: 0,
            whatsappOptIn: reg.whatsappOptIn || false,
          });
          reg.leadId = lead.id;
          newLeadMap.set(reg.id, lead);
          // Write back leadId to Firestore
          firestoreWorkshopRegistrationsApi.updateRegistration(workshopId, reg.id, { leadId: lead.id }).catch(console.error);
        } catch (err) {
          console.error(`Failed to create lead for registration ${reg.id}:`, err);
        }
      } else {
        // Fetch existing lead
        try {
          const lead = await firestoreLeadsApi.get(reg.leadId);
          if (lead) {
            // Fix leads with empty names if registration has a name (e.g. app registrations parsed from `name` field)
            if ((!lead.firstName || lead.firstName === '') && reg.firstName) {
              await firestoreLeadsApi.update(lead.id, { firstName: reg.firstName, lastName: reg.lastName });
              lead.firstName = reg.firstName;
              lead.lastName = reg.lastName;
            }
            newLeadMap.set(reg.id, lead);
          }
        } catch (err) {
          console.error(`Failed to fetch lead ${reg.leadId}:`, err);
        }
      }
    }

    setRegistrations(updatedRegs);
    setLeadMap(newLeadMap);
  }, [workshopId, registrations]);

  useEffect(() => {
    if (!loading && registrations.length > 0) {
      resolveLeads();
    }
  }, [loading, registrations.length, resolveLeads]);

  const activeRegs = registrations.filter(r => r.status !== 'cancelled');
  const cancelledRegs = registrations.filter(r => r.status === 'cancelled');

  const userId = user?.uid || '';
  const userName = user?.displayName || user?.email || 'Admin';

  // Selection helpers
  const isAllSelected = registrations.length > 0 && selectedIds.size === registrations.length;
  const toggleAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(registrations.map(r => r.id)));
    }
  };
  const toggleOne = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Get Lead[] for selected registrations
  const getSelectedLeads = (): Lead[] => {
    const leads: Lead[] = [];
    for (const id of selectedIds) {
      const lead = leadMap.get(id);
      if (lead) leads.push(lead);
    }
    return leads;
  };

  // CSV export (supports optional subset)
  const exportCSV = (regIds?: Set<string>) => {
    const regsToExport = regIds ? registrations.filter(r => regIds.has(r.id)) : registrations;
    const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'WhatsApp', 'Source', 'Status', 'Registered At', 'Tracked source'];
    const rows = regsToExport.map(r => [
      r.firstName,
      r.lastName,
      r.email,
      r.phone || '',
      r.whatsappOptIn ? 'Yes' : 'No',
      r.hearAboutUs || 'App',
      r.status,
      r.registeredAt instanceof Date ? r.registeredAt.toISOString() : String(r.registeredAt),
      trackedSourceLabel(r),
    ]);

    const csv = [headers, ...rows].map(row => row.map(c => `"${csvSafeCell(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registrants-${workshop?.title || workshopId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Cancel selected registrations
  const cancelSelected = async () => {
    if (!workshopId) return;
    const toCancel = Array.from(selectedIds).filter(id => {
      const reg = registrations.find(r => r.id === id);
      return reg && reg.status === 'registered';
    });
    if (toCancel.length === 0) return;

    setCancelling(new Set(toCancel));
    let cancelled = 0;
    for (const regId of toCancel) {
      try {
        await firestoreWorkshopRegistrationsApi.cancel(workshopId, regId);
        cancelled++;
      } catch (err) {
        console.error(`Failed to cancel registration ${regId}:`, err);
      }
    }
    // Refresh registrations
    const regs = await firestoreWorkshopRegistrationsApi.listByWorkshop(workshopId);
    setRegistrations(regs);
    setSelectedIds(new Set());
    setCancelling(new Set());
    toast.success('Cancelled', `${cancelled} registration(s) cancelled`);
  };

  // Toggle attendance status
  const toggleAttendance = async (reg: WorkshopRegistration) => {
    if (!workshopId || reg.status === 'cancelled') return;
    const newStatus = reg.status === 'attended' ? 'registered' : 'attended';
    setTogglingAttendance(prev => new Set(prev).add(reg.id));
    try {
      await firestoreWorkshopRegistrationsApi.updateRegistration(workshopId, reg.id, { status: newStatus });
      setRegistrations(prev => prev.map(r => r.id === reg.id ? { ...r, status: newStatus } : r));
    } catch (error: unknown) {
      console.error('Failed to update attendance:', error);
      toast.error('Error', 'Failed to update attendance status');
    } finally {
      setTogglingAttendance(prev => {
        const next = new Set(prev);
        next.delete(reg.id);
        return next;
      });
    }
  };

  const attendedRegs = registrations.filter(r => r.status === 'attended');

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!workshop) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500 dark:text-gray-400">Workshop not found.</p>
        <Link to="/admin/workshops-admin" className="text-brand-primary hover:underline mt-2 inline-block">
          Back to Workshops
        </Link>
      </div>
    );
  }

  const selectedLeads = getSelectedLeads();

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            to="/admin/workshops-admin"
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{workshop.title}</h1>
            <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400 mt-1">
              <span className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {formatWorkshopDateTime(workshop.scheduledDate)}
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-4 h-4" />
                {activeRegs.length} registered
                {workshop.maxCapacity ? ` / ${workshop.maxCapacity} spots` : ''}
              </span>
              {attendedRegs.length > 0 && (
                <span className="flex items-center gap-1">
                  <UserCheck className="w-4 h-4" />
                  {attendedRegs.length}/{activeRegs.length} attended
                </span>
              )}
            </div>
          </div>
        </div>
        <button
          onClick={() => exportCSV()}
          disabled={registrations.length === 0}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500 dark:text-gray-400">Total Registered</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{activeRegs.length}</p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500 dark:text-gray-400">Attended</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">
            {attendedRegs.length}/{activeRegs.length}
          </p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500 dark:text-gray-400">Cancelled</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{cancelledRegs.length}</p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500 dark:text-gray-400">Capacity</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">
            {workshop.maxCapacity ? `${activeRegs.length}/${workshop.maxCapacity}` : 'Unlimited'}
          </p>
        </div>
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
          <p className="text-sm text-gray-500 dark:text-gray-400">WhatsApp Opt-in</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">
            {registrations.filter(r => r.whatsappOptIn).length}
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
        {registrations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Users className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No registrations yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-dark-bgTertiary">
                <tr>
                  <th className="px-4 py-3 w-10">
                    <button onClick={toggleAll} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                      {isAllSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                    </button>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Phone</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">WhatsApp</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Attendance</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Source</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">CRM</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Tracked source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                {registrations.map(reg => {
                  const isSelected = selectedIds.has(reg.id);
                  const lead = leadMap.get(reg.id);
                  return (
                    <motion.tr
                      key={reg.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className={`hover:bg-gray-50 dark:hover:bg-dark-bgTertiary ${isSelected ? 'bg-brand-primary/5 dark:bg-brand-primary/10' : ''}`}
                    >
                      <td className="px-4 py-4">
                        <button onClick={() => toggleOne(reg.id)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                          {isSelected ? <CheckSquare className="w-4 h-4 text-brand-primary" /> : <Square className="w-4 h-4" />}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-900 dark:text-white">
                        {reg.firstName} {reg.lastName}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5">
                          <a href={`mailto:${reg.email}`} className="text-sm text-brand-primary hover:underline truncate max-w-[180px]">
                            {reg.email}
                          </a>
                          {lead && (
                            <button
                              onClick={() => setSingleEmailLead(lead)}
                              className="p-1 text-gray-400 hover:text-brand-primary rounded transition-colors"
                              title="Send email"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {reg.phone ? (
                          <a href={`tel:${reg.phone}`} className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-300 hover:text-brand-primary">
                            <Phone className="w-3.5 h-3.5" />
                            {reg.phone}
                          </a>
                        ) : (
                          <span className="text-sm text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {reg.whatsappOptIn ? (
                          <span className="flex items-center gap-1 text-green-600">
                            <MessageCircle className="w-4 h-4" />
                            <span className="text-xs">Yes</span>
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">No</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                          reg.status === 'registered' ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400' :
                          reg.status === 'attended' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' :
                          'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400'
                        }`}>
                          {reg.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {reg.status === 'cancelled' ? (
                          <span className="text-xs text-gray-400">-</span>
                        ) : (
                          <button
                            onClick={() => toggleAttendance(reg)}
                            disabled={togglingAttendance.has(reg.id)}
                            className="relative inline-flex items-center"
                            title={reg.status === 'attended' ? 'Mark as not attended' : 'Mark as attended'}
                          >
                            {togglingAttendance.has(reg.id) ? (
                              <div className="w-4 h-4 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <div className={`w-9 h-5 rounded-full transition-colors ${
                                reg.status === 'attended'
                                  ? 'bg-blue-600'
                                  : 'bg-gray-300 dark:bg-gray-600'
                              }`}>
                                <div className={`w-3.5 h-3.5 mt-[3px] rounded-full bg-white shadow transition-transform ${
                                  reg.status === 'attended'
                                    ? 'translate-x-[18px]'
                                    : 'translate-x-[3px]'
                                }`} />
                              </div>
                            )}
                          </button>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300">
                        {reg.registeredAt instanceof Date
                          ? reg.registeredAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                          : '-'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300">
                        {reg.hearAboutUs ? hearAboutUsLabel(reg.hearAboutUs) : 'App'}
                      </td>
                      <td className="px-6 py-4">
                        {reg.leadId ? (
                          <Link
                            to={`/admin/crm/leads/${reg.leadId}`}
                            className="text-sm text-brand-primary hover:underline"
                          >
                            View Lead
                          </Link>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300">
                        {trackedSourceLabel(reg)}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bulk Actions Toolbar */}
      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-dark-bgSecondary border-t border-gray-200 dark:border-dark-border shadow-lg"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                <CheckSquare className="w-4 h-4 text-brand-primary" />
                <span className="font-medium">{selectedIds.size}</span> selected
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setBulkEmailOpen(true)}
                  disabled={selectedLeads.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-brand-primary text-white rounded-lg hover:bg-brand-primary/90 transition-colors disabled:opacity-50"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email
                </button>
                <button
                  onClick={() => setBulkWhatsAppOpen(true)}
                  disabled={selectedLeads.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </button>
                <button
                  onClick={() => setBulkSMSOpen(true)}
                  disabled={selectedLeads.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  SMS
                </button>
                <button
                  onClick={() => exportCSV(selectedIds)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>
                <button
                  onClick={cancelSelected}
                  disabled={cancelling.size > 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  {cancelling.size > 0 ? 'Cancelling...' : 'Cancel Registrations'}
                </button>
                <button
                  onClick={() => setSelectedIds(new Set())}
                  className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <Suspense fallback={null}>
        {bulkEmailOpen && (
          <BulkEmailModal
            isOpen={bulkEmailOpen}
            onClose={() => setBulkEmailOpen(false)}
            onSuccess={() => { setBulkEmailOpen(false); setSelectedIds(new Set()); }}
            leads={selectedLeads}
            userId={userId}
            userName={userName}
          />
        )}
        {bulkSMSOpen && (
          <BulkSMSModal
            isOpen={bulkSMSOpen}
            onClose={() => setBulkSMSOpen(false)}
            onSuccess={() => { setBulkSMSOpen(false); setSelectedIds(new Set()); }}
            leads={selectedLeads}
            userId={userId}
            userName={userName}
          />
        )}
        {bulkWhatsAppOpen && (
          <BulkWhatsAppModal
            isOpen={bulkWhatsAppOpen}
            onClose={() => setBulkWhatsAppOpen(false)}
            onSuccess={() => { setBulkWhatsAppOpen(false); setSelectedIds(new Set()); }}
            leads={selectedLeads}
            userId={userId}
            userName={userName}
          />
        )}
        {singleEmailLead && (
          <SendEmailModal
            isOpen={!!singleEmailLead}
            onClose={() => setSingleEmailLead(null)}
            onSuccess={() => setSingleEmailLead(null)}
            lead={singleEmailLead}
            userId={userId}
            userName={userName}
          />
        )}
      </Suspense>
    </div>
  );
}
