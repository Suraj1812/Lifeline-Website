/**
 * Lead Detail Page
 * Full profile view with timeline, notes, and actions
 */
import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  Mail,
  Phone,
  MessageSquare,
  FileText,
  Calendar,
  Edit,
  Trash2,
  ExternalLink,
  MapPin,
  Globe,
  Tag,
  Clock,
  CheckCircle,
  DollarSign,
  GraduationCap,
  Users,
  ShoppingCart,
  Package,
  AlertTriangle,
  ShieldOff,
  ShieldCheck,
} from "lucide-react";
import { collection, query, where, orderBy, limit as firestoreLimit, getDocs } from "firebase/firestore";
import { db } from "../../services/firebase";
import { useRegionCollections } from "@/hooks/useRegionCollections";
import { hearAboutUsLabel } from "@/constants/hearAboutUs";
import { useAuth } from "../../contexts/AuthContext";
import { firestoreLeadsApi } from "../../services/firestoreLeads";
import { firestoreEnrollmentsApi } from "../../services/firestoreEnrollments";
import type { Lead } from "../../types/lead";
import { formatLeadName, getSourceConfig, getTemperatureConfig } from "../../types/lead";
import StageSelector from "../../components/admin/crm/StageSelector";
import LeadScoreBadge from "../../components/admin/crm/LeadScoreBadge";
import ActivityTimeline from "../../components/admin/crm/ActivityTimeline";
import TagInput from "../../components/admin/crm/TagInput";
import CustomFieldsSection from "../../components/admin/crm/CustomFieldsSection";
import SendEmailModal from "../../components/admin/crm/SendEmailModal";
import SendWhatsAppModal from "../../components/admin/crm/SendWhatsAppModal";
import LogCallModal from "../../components/admin/crm/LogCallModal";
import AddNoteModal from "../../components/admin/crm/AddNoteModal";
import ScheduleFollowUpModal from "../../components/admin/crm/ScheduleFollowUpModal";
import AdminEnrollmentForm from "../../components/admin/enrollments/AdminEnrollmentForm";
import LeadJourneyTimeline from "../../components/admin/analytics/LeadJourneyTimeline";
import LeadEmailHistory from "../../components/admin/crm/LeadEmailHistory";

function currencySymbol(code?: string): string {
  switch (code?.toUpperCase()) {
    case 'INR': return '₹';
    case 'GBP': return '£';
    case 'AUD': return 'A$';
    case 'AED': return 'AED ';
    default: return '$';
  }
}

function formatScheduleDate(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const d = raw.length === 10 ? new Date(raw + 'T00:00:00') : new Date(raw);
    if (isNaN(d.getTime())) return raw;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return raw;
  }
}

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, userProfile } = useAuth();
  const regionCollections = useRegionCollections();

  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [refreshTimeline, setRefreshTimeline] = useState(0);
  const [activeTab, setActiveTab] = useState<'activity' | 'journey' | 'emails'>('activity');
  const [enrollmentScheduleDate, setEnrollmentScheduleDate] = useState<string | null>(null);

  // Edit form state
  const [editForm, setEditForm] = useState<Partial<Lead>>({});

  // Modal state
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [showEnrollModal, setShowEnrollModal] = useState(false);

  // Purchase history state
  interface LeadOrder {
    id: string;
    orderNumber: string;
    total: number;
    paymentStatus: string;
    fulfillmentStatus: string;
    items: Array<{ name: string; quantity: number; price: number }>;
    createdAt: string;
  }
  const [orders, setOrders] = useState<LeadOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (id) {
      loadLead();
    }
  }, [id]);

  const loadLead = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreLeadsApi.get(id);
      if (!data) {
        setError("Lead not found");
        return;
      }
      setLead(data);
      setEditForm(data);
    } catch (err) {
      console.error("Error loading lead:", err);
      setError("Failed to load lead");
    } finally {
      setLoading(false);
    }
  };

  // Load purchase history when lead email is available
  useEffect(() => {
    if (!lead?.email || !db) return;
    const loadOrders = async () => {
      setOrdersLoading(true);
      try {
        const ordersRef = collection(db, regionCollections.orders);
        const q = query(
          ordersRef,
          where("customerEmail", "==", lead.email),
          orderBy("createdAt", "desc"),
          firestoreLimit(10)
        );
        const snapshot = await getDocs(q);
        setOrders(snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            orderNumber: data.orderNumber || "",
            total: data.total || 0,
            paymentStatus: data.paymentStatus || "pending",
            fulfillmentStatus: data.fulfillmentStatus || "pending",
            items: data.items || [],
            createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || "",
          };
        }));
      } catch (err) {
        console.error("Error loading orders:", err);
      } finally {
        setOrdersLoading(false);
      }
    };
    loadOrders();
  }, [lead?.email]);

  // Load schedule date from enrollment record as fallback for pre-v2.0.11 leads
  useEffect(() => {
    if (!lead?.enrollmentId || lead.customFields?.programStartDate) {
      setEnrollmentScheduleDate(null);
      return;
    }
    let cancelled = false;
    setEnrollmentScheduleDate(null);
    firestoreEnrollmentsApi.get(lead.enrollmentId).then(enrollment => {
      if (!cancelled) {
        setEnrollmentScheduleDate(enrollment?.scheduleStartDate || null);
      }
    }).catch(err => {
      console.warn('Failed to load enrollment schedule for lead', lead.enrollmentId, err);
    });
    return () => { cancelled = true; };
  }, [lead?.id, lead?.enrollmentId, lead?.customFields?.programStartDate]);

  const handleStageChange = async (stage: Lead["stage"], lostReason?: string) => {
    if (!lead || !user) return;
    try {
      await firestoreLeadsApi.changeStage(
        lead.id,
        stage,
        user.uid,
        userProfile?.displayName || "Admin",
        lostReason
      );
      loadLead();
      setRefreshTimeline((r) => r + 1);
    } catch (err) {
      console.error("Error changing stage:", err);
    }
  };

  const handleAddTag = async (tag: string) => {
    if (!lead) return;
    await firestoreLeadsApi.addTag(lead.id, tag);
    loadLead();
  };

  const handleRemoveTag = async (tag: string) => {
    if (!lead) return;
    await firestoreLeadsApi.removeTag(lead.id, tag);
    loadLead();
  };

  const handleSaveEdit = async () => {
    if (!lead) return;
    try {
      // consentAuthority: the WhatsApp opt-in checkbox on this edit screen is a deliberate
      // admin toggle — allowed to revoke consent (passive writers are not).
      // Send only what actually changed. editForm is a snapshot taken at page load, so
      // posting it wholesale rewrote every other field with page-load-era values —
      // clobbering anything updated meanwhile — and wrote id/createdAt back onto the doc.
      const IMMUTABLE = new Set(["id", "createdAt", "updatedAt"]);
      const current = lead as unknown as Record<string, unknown>;
      const changed: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(editForm)) {
        if (IMMUTABLE.has(key)) continue;
        if (JSON.stringify(value) !== JSON.stringify(current[key])) changed[key] = value;
      }
      if (Object.keys(changed).length === 0) {
        setIsEditing(false);
        return;
      }
      await firestoreLeadsApi.update(lead.id, changed, { consentAuthority: true });
      loadLead();
      setIsEditing(false);
    } catch (err) {
      console.error("Error updating lead:", err);
    }
  };

  const handleDelete = async () => {
    if (!lead || !confirm("Delete this lead? This cannot be undone.")) return;
    try {
      await firestoreLeadsApi.delete(lead.id);
      navigate("/admin/crm/leads");
    } catch (err) {
      console.error("Error deleting lead:", err);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600 dark:text-red-400 mb-4">{error || "Lead not found"}</p>
        <Link to="/admin/crm/leads" className="text-brand-primary hover:underline">
          Back to Leads
        </Link>
      </div>
    );
  }

  const tempConfig = getTemperatureConfig(lead.temperature);
  const sourceConfig = getSourceConfig(lead.source);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            to="/admin/crm/leads"
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <span className={tempConfig.color}>{tempConfig.emoji}</span>
              {formatLeadName(lead)}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">{lead.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsEditing(!isEditing)}
            className="px-3 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bg
              rounded-lg transition-colors flex items-center gap-2"
          >
            <Edit className="w-4 h-4" />
            {isEditing ? "Cancel" : "Edit"}
          </button>
          <button
            onClick={handleDelete}
            className="px-3 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20
              rounded-lg transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column - Main Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Pipeline Stage */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Pipeline Stage
            </h2>
            <StageSelector
              currentStage={lead.stage}
              pipeline={lead.pipeline}
              onChange={handleStageChange}
            />
            {lead.lostReason && lead.stage === "lost" && (
              <p className="mt-3 text-sm text-red-600 dark:text-red-400">
                Lost reason: {lead.lostReason}
              </p>
            )}
          </div>

          {/* Contact Information */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Contact Information
            </h2>
            {isEditing ? (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                      First Name
                    </label>
                    <input
                      type="text"
                      value={editForm.firstName || ""}
                      onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Last Name
                    </label>
                    <input
                      type="text"
                      value={editForm.lastName || ""}
                      onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={editForm.email || ""}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                      bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={editForm.phone || ""}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                      bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="whatsappOptIn"
                    checked={editForm.whatsappOptIn || false}
                    onChange={(e) => setEditForm({ ...editForm, whatsappOptIn: e.target.checked })}
                    className="rounded border-gray-300 text-green-500 focus:ring-green-500"
                  />
                  <label htmlFor="whatsappOptIn" className="text-sm text-gray-700 dark:text-gray-300">
                    WhatsApp opt-in
                  </label>
                </div>
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                    Program Interest
                  </label>
                  <input
                    type="text"
                    value={editForm.programInterest || ""}
                    onChange={(e) => setEditForm({ ...editForm, programInterest: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                      bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                  />
                </div>
                <button
                  onClick={handleSaveEdit}
                  className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90"
                >
                  Save Changes
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-gray-400" />
                  <a href={`mailto:${lead.email}`} className="text-brand-primary hover:underline">
                    {lead.email}
                  </a>
                  {lead.emailSuppressionStatus && lead.emailSuppressionStatus !== 'active' && (
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full ${
                      lead.emailSuppressionStatus === 'complained'
                        ? 'bg-red-200 dark:bg-red-900/40 text-red-800 dark:text-red-300'
                        : lead.emailSuppressionStatus === 'hard-bounced'
                          ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400'
                          : 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
                    }`}>
                      <AlertTriangle className="w-3 h-3" />
                      {lead.emailSuppressionStatus === 'complained' ? 'Spam Complaint'
                        : lead.emailSuppressionStatus === 'hard-bounced' ? 'Hard Bounced'
                        : 'Unsubscribed'}
                    </span>
                  )}
                </div>
                {lead.phone && (
                  <div className="flex items-center gap-3">
                    <Phone className="w-5 h-5 text-gray-400" />
                    <a href={`tel:${lead.phone}`} className="text-brand-primary hover:underline">
                      {lead.phone}
                    </a>
                    {lead.whatsappOptIn && (
                      <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 text-xs rounded">
                        WhatsApp OK
                      </span>
                    )}
                  </div>
                )}
                {lead.programInterest && (
                  <div className="flex items-center gap-3">
                    <Tag className="w-5 h-5 text-gray-400" />
                    <span className="text-gray-900 dark:text-white">{lead.programInterest}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Shipping Address Section */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-brand-primary" />
              Shipping Address
            </h2>
            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    value={editForm.customFields?.address_street || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        customFields: {
                          ...editForm.customFields,
                          address_street: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                      bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                    placeholder="123 Main St, Apt 4"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={editForm.customFields?.address_city || ""}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          customFields: {
                            ...editForm.customFields,
                            address_city: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                      placeholder="New York"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      value={editForm.customFields?.address_state || ""}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          customFields: {
                            ...editForm.customFields,
                            address_state: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                      placeholder="NY"
                    />
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                      ZIP Code
                    </label>
                    <input
                      type="text"
                      value={editForm.customFields?.address_zipCode || ""}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          customFields: {
                            ...editForm.customFields,
                            address_zipCode: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                      placeholder="10001"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">
                      Country
                    </label>
                    <input
                      type="text"
                      value={editForm.customFields?.address_country || ""}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          customFields: {
                            ...editForm.customFields,
                            address_country: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                        bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                      placeholder="United States"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <>
                {lead.customFields?.address_street ||
                lead.customFields?.address_city ||
                lead.customFields?.address_state ||
                lead.customFields?.address_zipCode ? (
                  <div className="space-y-2 text-sm">
                    {lead.customFields?.address_street && (
                      <p className="text-gray-900 dark:text-white">
                        {lead.customFields.address_street}
                      </p>
                    )}
                    <p className="text-gray-900 dark:text-white">
                      {[
                        lead.customFields?.address_city,
                        lead.customFields?.address_state,
                        lead.customFields?.address_zipCode,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {lead.customFields?.address_country && (
                      <p className="text-gray-600 dark:text-gray-400">
                        {lead.customFields.address_country}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-gray-500 dark:text-gray-400 text-sm italic">
                    No address on file
                  </p>
                )}
              </>
            )}
          </div>

          {/* Program Enrollment Section - Only show for program enrollment leads */}
          {(lead.source === "program-enrollment" || lead.enrollmentId) && (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
              <h2 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-brand-primary" />
                Program Enrollment
              </h2>
              <div className="space-y-3 text-sm">
                {/* Program Name */}
                {lead.sourceDetail && (
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Program</span>
                    <span className="text-gray-900 dark:text-white font-medium">
                      {lead.sourceDetail}
                    </span>
                  </div>
                )}

                {/* Enrollment Date */}
                {lead.convertedAt && (
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Enrolled On</span>
                    <span className="text-gray-900 dark:text-white">
                      {formatDate(lead.convertedAt)}
                    </span>
                  </div>
                )}

                {/* Program Start Date (from customFields, or fallback to enrollment record) */}
                {(() => {
                  const programStartRaw = lead.customFields?.programStartDate || enrollmentScheduleDate;
                  const formatted = formatScheduleDate(programStartRaw);
                  if (!formatted) return null;
                  return (
                    <div className="flex justify-between">
                      <span className="text-gray-600 dark:text-gray-400">Program Start</span>
                      <span className="text-gray-900 dark:text-white">{formatted}</span>
                    </div>
                  );
                })()}

                {/* Amount Paid */}
                {lead.revenue && (
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Amount Paid</span>
                    <span className="text-green-600 dark:text-green-400 font-medium">
                      {currencySymbol(lead.revenueCurrency)}{lead.revenue.toLocaleString()}
                    </span>
                  </div>
                )}

                {/* Enrollment ID */}
                {lead.enrollmentId && (
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-400">Enrollment ID</span>
                    <span className="text-gray-500 dark:text-gray-400 font-mono text-xs">
                      {lead.enrollmentId}
                    </span>
                  </div>
                )}

                {/* Partner Information */}
                {(lead.customFields?.partnerEmail || lead.customFields?.relationshipType) && (
                  <div className="mt-4 pt-4 border-t border-gray-200 dark:border-dark-border">
                    <div className="flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-400 mb-3">
                      <Users className="w-4 h-4" />
                      Partner Information
                    </div>

                    {lead.customFields?.relationshipType && (
                      <div className="flex justify-between mb-2">
                        <span className="text-gray-600 dark:text-gray-400">Relationship</span>
                        <span className="capitalize text-gray-900 dark:text-white">
                          {lead.customFields.relationshipType === "primary"
                            ? "Primary Enrollee"
                            : "Partner (+1)"}
                        </span>
                      </div>
                    )}

                    {lead.customFields?.partnerEmail && (
                      <div className="flex justify-between">
                        <span className="text-gray-600 dark:text-gray-400">Partner Email</span>
                        <a
                          href={`mailto:${lead.customFields.partnerEmail}`}
                          className="text-brand-primary hover:underline"
                        >
                          {lead.customFields.partnerEmail}
                        </a>
                      </div>
                    )}

                    {lead.customFields?.partnerName && (
                      <div className="flex justify-between mt-2">
                        <span className="text-gray-600 dark:text-gray-400">Partner Name</span>
                        <span className="text-gray-900 dark:text-white">
                          {lead.customFields.partnerName}
                        </span>
                      </div>
                    )}

                    {lead.customFields?.primaryEmail && (
                      <div className="flex justify-between mt-2">
                        <span className="text-gray-600 dark:text-gray-400">Primary Email</span>
                        <a
                          href={`mailto:${lead.customFields.primaryEmail}`}
                          className="text-brand-primary hover:underline"
                        >
                          {lead.customFields.primaryEmail}
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Purchase History */}
          {(orders.length > 0 || ordersLoading) && (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
              <h2 className="font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-brand-primary" />
                Purchase History
              </h2>
              {ordersLoading ? (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-brand-primary" />
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <Link
                      key={order.id}
                      to={`/admin/orders/${order.id}`}
                      className="block p-3 rounded-lg border border-gray-100 dark:border-dark-border
                        hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-900 dark:text-white">
                          #{order.orderNumber}
                        </span>
                        <span className="text-sm font-medium text-green-600 dark:text-green-400">
                          ${order.total.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                        <span>
                          {order.createdAt ? new Date(order.createdAt).toLocaleDateString("en-US", {
                            month: "short", day: "numeric", year: "numeric",
                          }) : ""}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                            order.paymentStatus === "paid"
                              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                          }`}>
                            {order.paymentStatus}
                          </span>
                          <span className="flex items-center gap-1">
                            <Package className="w-3 h-3" />
                            {order.fulfillmentStatus}
                          </span>
                        </div>
                      </div>
                      {order.items.length > 0 && (
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 truncate">
                          {order.items.map((i) => `${i.name} x${i.quantity}`).join(", ")}
                        </p>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tags */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Tags</h2>
            <TagInput
              selectedTags={lead.tags}
              onAdd={handleAddTag}
              onRemove={handleRemoveTag}
            />
          </div>

          {/* Custom Fields */}
          <CustomFieldsSection lead={lead} onUpdate={loadLead} />

          {/* Activity / Journey Timeline */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Timeline
            </h2>
            <div className="flex gap-4 border-b border-gray-200 dark:border-dark-border mb-4">
              <button
                onClick={() => setActiveTab('activity')}
                className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'activity'
                    ? 'border-brand-primary text-brand-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Activity
              </button>
              <button
                onClick={() => setActiveTab('journey')}
                className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'journey'
                    ? 'border-brand-primary text-brand-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Journey
              </button>
              <button
                onClick={() => setActiveTab('emails')}
                className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === 'emails'
                    ? 'border-brand-primary text-brand-primary'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                Emails
              </button>
            </div>
            {activeTab === 'activity' ? (
              <ActivityTimeline leadId={lead.id} key={refreshTimeline} />
            ) : activeTab === 'journey' ? (
              <LeadJourneyTimeline leadId={lead.id} />
            ) : (
              <LeadEmailHistory leadId={lead.id} />
            )}
          </div>
        </div>

        {/* Right Column - Actions & Details */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Quick Actions
            </h2>
            <div className="space-y-2">
              <button
                onClick={() => setShowEmailModal(true)}
                className="w-full px-4 py-2.5 bg-gray-100 dark:bg-dark-bg rounded-lg
                  text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                  flex items-center gap-3 transition-colors"
              >
                <Mail className="w-5 h-5 text-green-600" />
                Send Email
              </button>
              {lead.phone && (
                <>
                  <button
                    onClick={() => setShowWhatsAppModal(true)}
                    className="w-full px-4 py-2.5 bg-gray-100 dark:bg-dark-bg rounded-lg
                      text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                      flex items-center gap-3 transition-colors"
                  >
                    <MessageSquare className="w-5 h-5 text-green-500" />
                    Send WhatsApp
                  </button>
                  <button
                    onClick={() => setShowCallModal(true)}
                    className="w-full px-4 py-2.5 bg-gray-100 dark:bg-dark-bg rounded-lg
                      text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                      flex items-center gap-3 transition-colors"
                  >
                    <Phone className="w-5 h-5 text-amber-600" />
                    Log Call
                  </button>
                </>
              )}
              <button
                onClick={() => setShowNoteModal(true)}
                className="w-full px-4 py-2.5 bg-gray-100 dark:bg-dark-bg rounded-lg
                  text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                  flex items-center gap-3 transition-colors"
              >
                <FileText className="w-5 h-5 text-blue-600" />
                Add Note
              </button>
              <button
                onClick={() => setShowFollowUpModal(true)}
                className="w-full px-4 py-2.5 bg-gray-100 dark:bg-dark-bg rounded-lg
                  text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                  flex items-center gap-3 transition-colors"
              >
                <Calendar className="w-5 h-5 text-purple-600" />
                Schedule Follow-up
              </button>
              {lead.stage !== "enrolled" && !lead.enrollmentId && (
                <button
                  onClick={() => setShowEnrollModal(true)}
                  className="w-full px-4 py-2.5 bg-primary-50 dark:bg-primary-900/20 rounded-lg
                    text-primary-700 dark:text-primary-300 hover:bg-primary-100 dark:hover:bg-primary-900/30
                    flex items-center gap-3 transition-colors border border-primary-200 dark:border-primary-800"
                >
                  <GraduationCap className="w-5 h-5 text-primary-600" />
                  Enroll in Program
                </button>
              )}
              {/* Suppress / Unsuppress email */}
              {lead.emailSuppressionStatus && lead.emailSuppressionStatus !== 'active' ? (
                <button
                  onClick={async () => {
                    if (!confirm('Unsuppress this lead? They will be eligible to receive emails again.')) return;
                    await firestoreLeadsApi.update(lead.id, {
                      emailSuppressionStatus: 'active',
                      emailSuppressedAt: undefined,
                      emailSuppressionReason: undefined,
                    });
                    loadLead();
                  }}
                  className="w-full px-4 py-2.5 bg-gray-100 dark:bg-dark-bg rounded-lg
                    text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                    flex items-center gap-3 transition-colors"
                >
                  <ShieldCheck className="w-5 h-5 text-green-600" />
                  Unsuppress Email
                </button>
              ) : (
                <button
                  onClick={async () => {
                    if (!confirm('Suppress this lead? They will not receive any emails until unsuppressed.')) return;
                    await firestoreLeadsApi.update(lead.id, {
                      emailSuppressionStatus: 'unsubscribed',
                      emailSuppressedAt: new Date().toISOString(),
                      emailSuppressionReason: 'manual',
                    });
                    loadLead();
                  }}
                  className="w-full px-4 py-2.5 bg-gray-100 dark:bg-dark-bg rounded-lg
                    text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700
                    flex items-center gap-3 transition-colors"
                >
                  <ShieldOff className="w-5 h-5 text-red-500" />
                  Suppress Email
                </button>
              )}
            </div>

            {/* Current Follow-up Date */}
            {lead.nextFollowUpAt && (
              <div className="mt-4 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
                <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300">
                  <Clock className="w-4 h-4" />
                  <span className="text-sm font-medium">Follow-up scheduled</span>
                </div>
                <p className="text-sm text-purple-600 dark:text-purple-400 mt-1">
                  {new Date(lead.nextFollowUpAt).toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            )}
          </div>

          {/* Lead Score */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Lead Score
            </h2>
            <LeadScoreBadge lead={lead} showBreakdown={true} size="lg" />
          </div>

          {/* Source Details */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Source Details
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Source</span>
                <span className="text-gray-900 dark:text-white">{sourceConfig.label}</span>
              </div>
              {lead.hearAboutUs && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Heard about us</span>
                  <span className="text-gray-900 dark:text-white capitalize text-right">
                    {hearAboutUsLabel(lead.hearAboutUs)}
                    {lead.hearAboutUsDetail ? ` — ${lead.hearAboutUsDetail}` : ""}
                  </span>
                </div>
              )}
              {lead.sourceDetail && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Detail</span>
                  <span className="text-gray-900 dark:text-white">{lead.sourceDetail}</span>
                </div>
              )}
              {lead.pageUrl && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Page</span>
                  <a
                    href={lead.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand-primary hover:underline flex items-center gap-1"
                  >
                    View
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
              {lead.utmSource && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">UTM Source</span>
                  <span className="text-gray-900 dark:text-white">{lead.utmSource}</span>
                </div>
              )}
              {lead.utmMedium && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">UTM Medium</span>
                  <span className="text-gray-900 dark:text-white">{lead.utmMedium}</span>
                </div>
              )}
              {lead.utmCampaign && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">UTM Campaign</span>
                  <span className="text-gray-900 dark:text-white">{lead.utmCampaign}</span>
                </div>
              )}
            </div>
          </div>

          {/* Conversion Data */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Conversion Data
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Status</span>
                <span
                  className={`font-medium ${
                    lead.convertedAt
                      ? "text-green-600 dark:text-green-400"
                      : "text-gray-900 dark:text-white"
                  }`}
                >
                  {lead.convertedAt ? "Converted" : "Not Converted"}
                </span>
              </div>
              {lead.convertedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Converted At</span>
                  <span className="text-gray-900 dark:text-white">
                    {formatDate(lead.convertedAt)}
                  </span>
                </div>
              )}
              {lead.revenue && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Revenue</span>
                  <span className="text-green-600 dark:text-green-400 font-medium">
                    {currencySymbol(lead.revenueCurrency)}{lead.revenue.toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Follow-ups</span>
                <span className="text-gray-900 dark:text-white">{lead.followUpCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Days in Pipeline</span>
                <span className="text-gray-900 dark:text-white">
                  {Math.ceil(
                    (new Date().getTime() - new Date(lead.createdAt).getTime()) / (1000 * 60 * 60 * 24)
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Timestamps */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">
              Timestamps
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Created</span>
                <span className="text-gray-900 dark:text-white">
                  {formatDate(lead.createdAt)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Updated</span>
                <span className="text-gray-900 dark:text-white">
                  {formatDate(lead.updatedAt)}
                </span>
              </div>
              {lead.lastContactedAt && (
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Last Contact</span>
                  <span className="text-gray-900 dark:text-white">
                    {formatDate(lead.lastContactedAt)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <SendEmailModal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        onSuccess={() => {
          loadLead();
          setRefreshTimeline((r) => r + 1);
        }}
        lead={lead}
        userId={user?.uid || ""}
        userName={userProfile?.displayName || "Admin"}
      />

      <SendWhatsAppModal
        isOpen={showWhatsAppModal}
        onClose={() => setShowWhatsAppModal(false)}
        onSuccess={() => {
          loadLead();
          setRefreshTimeline((r) => r + 1);
        }}
        lead={lead}
        userId={user?.uid || ""}
        userName={userProfile?.displayName || "Admin"}
      />

      <LogCallModal
        isOpen={showCallModal}
        onClose={() => setShowCallModal(false)}
        onSuccess={() => {
          loadLead();
          setRefreshTimeline((r) => r + 1);
        }}
        lead={lead}
        userId={user?.uid || ""}
        userName={userProfile?.displayName || "Admin"}
      />

      <AddNoteModal
        isOpen={showNoteModal}
        onClose={() => setShowNoteModal(false)}
        onSuccess={() => setRefreshTimeline((r) => r + 1)}
        leadId={lead.id}
        userId={user?.uid || ""}
        userName={userProfile?.displayName || "Admin"}
      />

      <ScheduleFollowUpModal
        isOpen={showFollowUpModal}
        onClose={() => setShowFollowUpModal(false)}
        onSuccess={() => {
          loadLead();
          setRefreshTimeline((r) => r + 1);
        }}
        lead={lead}
        userId={user?.uid || ""}
        userName={userProfile?.displayName || "Admin"}
      />

      {/* Enroll in Program Modal */}
      {showEnrollModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowEnrollModal(false)} />
          <div className="relative bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Enroll in Program</h2>
              <button onClick={() => setShowEnrollModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <span className="text-xl">&times;</span>
              </button>
            </div>
            <AdminEnrollmentForm
              prefillName={`${lead.firstName} ${lead.lastName}`.trim()}
              prefillEmail={lead.email}
              prefillPhone={lead.phone}
              prefillLeadId={lead.id}
              onSuccess={() => {
                setShowEnrollModal(false);
                loadLead();
                setRefreshTimeline((r) => r + 1);
              }}
              onCancel={() => setShowEnrollModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
