import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  AlertCircle,
  Presentation,
  Users,
  Calendar,
} from 'lucide-react';
import { firestoreWorkshopsApi } from '@/services/firestoreWorkshops';
import { computeWorkshopStatus, formatWorkshopDateTime } from '@/utils/workshopStatus';
import type { Workshop } from '@/types/workshop';

type TabFilter = 'all' | 'upcoming' | 'past' | 'drafts';

export default function WorkshopsAdminPage() {
  const navigate = useNavigate();
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchWorkshops();
  }, []);

  const fetchWorkshops = async () => {
    try {
      setLoading(true);
      const data = await firestoreWorkshopsApi.listAll();
      setWorkshops(data);
    } catch (error) {
      console.error('Failed to fetch workshops:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (workshopId: string) => {
    setDeleting(true);
    try {
      await firestoreWorkshopsApi.delete(workshopId);
      setWorkshops(workshops.filter(w => w.id !== workshopId));
      setShowDeleteModal(null);
    } catch (error) {
      console.error('Failed to delete workshop:', error);
    } finally {
      setDeleting(false);
    }
  };

  const handleTogglePublished = async (workshop: Workshop) => {
    try {
      const newPublished = !workshop.isPublished;
      await firestoreWorkshopsApi.togglePublished(workshop.id, newPublished);
      setWorkshops(workshops.map(w => w.id === workshop.id ? { ...w, isPublished: newPublished } : w));
    } catch (error) {
      console.error('Failed to toggle published:', error);
    }
  };

  const now = new Date();

  const filteredWorkshops = workshops.filter(workshop => {
    const status = computeWorkshopStatus(workshop, now);

    if (activeTab === 'upcoming' && status !== 'upcoming' && status !== 'live') return false;
    if (activeTab === 'past' && status !== 'past') return false;
    if (activeTab === 'drafts' && workshop.isPublished) return false;

    if (search) {
      const searchLower = search.toLowerCase();
      return (
        workshop.title.toLowerCase().includes(searchLower) ||
        workshop.instructor.name.toLowerCase().includes(searchLower) ||
        (workshop.coInstructor?.name || '').toLowerCase().includes(searchLower) ||
        workshop.tags.some(t => t.toLowerCase().includes(searchLower))
      );
    }
    return true;
  });

  const tabs: { id: TabFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: workshops.length },
    { id: 'upcoming', label: 'Upcoming', count: workshops.filter(w => { const s = computeWorkshopStatus(w, now); return s === 'upcoming' || s === 'live'; }).length },
    { id: 'past', label: 'Past', count: workshops.filter(w => computeWorkshopStatus(w, now) === 'past').length },
    { id: 'drafts', label: 'Drafts', count: workshops.filter(w => !w.isPublished).length },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Workshops</h1>
          <p className="text-gray-500 dark:text-gray-400">
            Manage workshops and view registrations ({workshops.length} workshops)
          </p>
        </div>
        <Link
          to="/admin/workshops-admin/new"
          className="flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Create Workshop
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-gray-200 dark:border-dark-border">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-brand-primary text-brand-primary'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            {tab.label}
            <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
              activeTab === tab.id
                ? 'bg-brand-primary/10 text-brand-primary'
                : 'bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Search workshops..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full max-w-md pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredWorkshops.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Presentation className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">
              {search ? 'No workshops match your search' : 'No workshops yet'}
            </p>
            {!search && (
              <Link to="/admin/workshops-admin/new" className="mt-4 text-brand-primary hover:underline">
                Create your first workshop
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-dark-bgTertiary">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Workshop</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Instructor</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Registered</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                {filteredWorkshops.map(workshop => {
                  const status = computeWorkshopStatus(workshop, now);
                  return (
                    <motion.tr
                      key={workshop.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {workshop.thumbnailUrl ? (
                            <img src={workshop.thumbnailUrl} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-10 h-10 bg-brand-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                              <Presentation className="w-5 h-5 text-brand-primary" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-gray-900 dark:text-white truncate max-w-[200px]">{workshop.title}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{workshop.durationMinutes} min</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                          <Calendar className="w-4 h-4 flex-shrink-0" />
                          <span>{formatWorkshopDateTime(workshop.scheduledDate)}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300">
                        {workshop.instructor.name}
                      </td>
                      <td className="px-6 py-4">
                        <Link
                          to={`/admin/workshops-admin/${workshop.id}/registrants`}
                          className="flex items-center gap-1.5 text-sm text-brand-primary hover:underline"
                        >
                          <Users className="w-4 h-4" />
                          {workshop.registeredCount}
                          {workshop.maxCapacity ? `/${workshop.maxCapacity}` : ''}
                        </Link>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            status === 'live' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
                            status === 'upcoming' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' :
                            'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400'
                          }`}>
                            {status === 'live' ? 'Live' : status === 'upcoming' ? 'Upcoming' : 'Past'}
                          </span>
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            workshop.isPublished
                              ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                              : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-400'
                          }`}>
                            {workshop.isPublished ? 'Published' : 'Draft'}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleTogglePublished(workshop)}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                            title={workshop.isPublished ? 'Unpublish' : 'Publish'}
                          >
                            {workshop.isPublished ? (
                              <EyeOff className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                            ) : (
                              <Eye className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                            )}
                          </button>
                          <button
                            onClick={() => navigate(`/admin/workshops-admin/${workshop.id}`)}
                            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                          </button>
                          <button
                            onClick={() => setShowDeleteModal(workshop.id)}
                            className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Modal */}
      <AnimatePresence>
        {showDeleteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl max-w-md w-full p-6"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Delete Workshop?</h3>
                  <p className="text-gray-500 dark:text-gray-400">This will also delete all registrations.</p>
                </div>
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowDeleteModal(null)}
                  className="px-4 py-2 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(showDeleteModal)}
                  disabled={deleting}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2"
                >
                  {deleting && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
