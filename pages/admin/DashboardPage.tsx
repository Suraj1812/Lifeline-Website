import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  DollarSign,
  ArrowRight,
  UserSquare2,
  LayoutGrid,
  Calendar,
  Users,
  GraduationCap,
  Sparkles,
  TrendingUp,
  CalendarDays,
  ChevronDown,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { firestoreLeadsApi } from "../../services/firestoreLeads";
import { firestoreProgramsApi } from "../../services/firestorePrograms";
import { firestoreEnrollmentsApi } from "../../services/firestoreEnrollments";
import type { ProgramEnrollment } from "../../types/programEnrollment";
import { useAuth } from "../../contexts/AuthContext";
import { apiRequest, enrollmentAdminApi } from "../../services/api";
import { useRegion } from "../../contexts/RegionContext";
import { getRegionCollections } from "../../services/collectionNames";
import { db } from "../../services/firebase";
import { collection, query, where, getDocs, Timestamp } from "firebase/firestore";
import type { Lead } from "../../types/lead";
import { getSourceConfig } from "../../types/lead";
import type { Program } from "../../types/program";

// Human-friendly source label for the Recent CRM Leads widget.
// Workshop-subscription leads created from a specific workshop registration store
// `sourceDetail` = `Workshop registration: ${workshop.title}` — surface that title.
const sourceDisplay = (lead: Lead): string => {
  if (lead.source === "workshop-subscription") {
    const detail = lead.sourceDetail;
    if (typeof detail === "string" && detail.startsWith("Workshop registration:")) {
      return detail.slice("Workshop registration:".length).trim();
    }
    return getSourceConfig("workshop-subscription").label;
  }
  return getSourceConfig(lead.source)?.label || lead.source;
};

// Date range presets
type DateRangePreset = "today" | "last7days" | "last30days" | "last3months" | "thisYear" | "custom";

interface DateRange {
  start: Date;
  end: Date;
  label: string;
}

const getDateRangeFromPreset = (preset: DateRangePreset): DateRange => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (preset) {
    case "today":
      return { start: todayStart, end: now, label: "Today" };
    case "last7days":
      const weekAgo = new Date(todayStart);
      weekAgo.setDate(weekAgo.getDate() - 7);
      return { start: weekAgo, end: now, label: "Last 7 Days" };
    case "last30days":
      const monthAgo = new Date(todayStart);
      monthAgo.setDate(monthAgo.getDate() - 30);
      return { start: monthAgo, end: now, label: "Last 30 Days" };
    case "last3months":
      const threeMonthsAgo = new Date(todayStart);
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
      return { start: threeMonthsAgo, end: now, label: "Last 3 Months" };
    case "thisYear":
      const yearStart = new Date(now.getFullYear(), 0, 1);
      return { start: yearStart, end: now, label: "This Year" };
    default:
      return { start: todayStart, end: now, label: "Today" };
  }
};

interface StripeStats {
  totalRevenue: number;
  todayRevenue: number;
  totalRefunded: number;
  chargeCount: number;
  dailyRevenue: Record<string, number>;
  period: { start: string; end: string };
  programRevenue: number;
  storeRevenue: number;
  otherRevenue: number;
  todayProgramRevenue: number;
  todayStoreRevenue: number;
  programChargeCount: number;
  storeChargeCount: number;
  otherChargeCount: number;
  dailyProgramRevenue: Record<string, number>;
  dailyStoreRevenue: Record<string, number>;
  dailyOtherRevenue: Record<string, number>;
  todayOtherRevenue: number;
  counterRevenue?: number;
  todayCounterRevenue?: number;
  counterChargeCount?: number;
  dailyCounterRevenue?: Record<string, number>;
}

interface DashboardStats {
  newLeadsThisWeek: number;
  livePrograms: number;
}

export default function DashboardPage() {
  const { hasPermission } = useAuth();
  const { activeRegion, isReadOnly } = useRegion();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [stripeStats, setStripeStats] = useState<StripeStats | null>(null);
  const [recentLeads, setRecentLeads] = useState<Lead[]>([]);
  const [liveProgramsList, setLiveProgramsList] = useState<Program[]>([]);
  const [recentEnrollments, setRecentEnrollments] = useState<ProgramEnrollment[]>([]);
  const [programNameById, setProgramNameById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [stripeLoading, setStripeLoading] = useState(true);
  const [stripeError, setStripeError] = useState(false);

  // Date range state
  const [dateRangePreset, setDateRangePreset] = useState<DateRangePreset>("last30days");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  const [showDatePicker, setShowDatePicker] = useState(false);

  const canViewLeads = hasPermission("leads.view");

  // Paid enrolments whose kit was never queued — no address collected, or an address on file
  // that never reached ShipStation. One bounded request; the card hides itself when clean.
  const [shippingProblems, setShippingProblems] = useState<number | null>(null);
  const canSeeEnrollments = hasPermission("enrollments.view") || hasPermission("programs.manage");
  useEffect(() => {
    // The endpoint requires these permissions, so without them the request would only 403.
    // Skip it rather than firing a doomed call on every dashboard load.
    if (!canSeeEnrollments) return;
    let alive = true;
    enrollmentAdminApi
      .list({ status: "active", shippingProblems: true, limit: 100 })
      .then((r) => { if (alive) setShippingProblems(r.enrollments.length); })
      .catch(() => { if (alive) setShippingProblems(null); });
    return () => { alive = false; };
  }, [canSeeEnrollments]);
  const canManagePrograms = hasPermission("programs.manage");
  const canManageSchedules = hasPermission("schedules.manage");

  // Fetch revenue stats from Firestore orders (used for India region)
  const fetchFirestoreRevenueStats = async (startDate: Date, endDate: Date): Promise<StripeStats> => {
    const collections = getRegionCollections('india');
    const ordersRef = collection(db, collections.orders);
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const q = query(
      ordersRef,
      where('createdAt', '>=', Timestamp.fromDate(startDate)),
      where('createdAt', '<=', Timestamp.fromDate(endDate))
    );
    const snapshot = await getDocs(q);

    let totalRevenue = 0;
    let todayRevenue = 0;
    let chargeCount = 0;
    const dailyRevenue: Record<string, number> = {};

    snapshot.forEach((doc) => {
      const data = doc.data();
      const amount = data.total || 0;
      const createdAt = data.createdAt?.toDate?.() || new Date();
      const dayKey = createdAt.toISOString().split('T')[0];

      totalRevenue += amount;
      chargeCount++;
      dailyRevenue[dayKey] = (dailyRevenue[dayKey] || 0) + amount;

      if (createdAt >= todayStart) {
        todayRevenue += amount;
      }
    });

    return {
      totalRevenue, todayRevenue, totalRefunded: 0, chargeCount, dailyRevenue,
      period: { start: startDate.toISOString(), end: endDate.toISOString() },
      programRevenue: 0, storeRevenue: totalRevenue, otherRevenue: 0,
      todayProgramRevenue: 0, todayStoreRevenue: todayRevenue, todayOtherRevenue: 0,
      programChargeCount: 0, storeChargeCount: chargeCount, otherChargeCount: 0,
      dailyProgramRevenue: {}, dailyStoreRevenue: dailyRevenue, dailyOtherRevenue: {},
    };
  };

  // Fetch counter-enrollment revenue from CRM leads
  const fetchCounterEnrollmentRevenue = async (startDate: Date, endDate: Date): Promise<{
    total: number; today: number; count: number; daily: Record<string, number>;
  }> => {
    try {
      const collections = getRegionCollections(activeRegion === 'all' ? 'global' : activeRegion);
      const leadsRef = collection(db, collections.leads);
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      // Query by source only — filter dates client-side to avoid composite index requirement
      const q = query(
        leadsRef,
        where('source', '==', 'counter-enrollment'),
      );
      const snapshot = await getDocs(q);

      let total = 0;
      let today = 0;
      let count = 0;
      const daily: Record<string, number> = {};

      snapshot.forEach((doc) => {
        const data = doc.data();
        const amount = data.revenue || 0;
        const createdAt = data.createdAt?.toDate?.() || new Date();

        // Filter by date range client-side
        if (createdAt < startDate || createdAt > endDate) return;

        const dayKey = createdAt.toISOString().split('T')[0];

        total += amount;
        count++;
        daily[dayKey] = (daily[dayKey] || 0) + amount;

        if (createdAt >= todayStart) {
          today += amount;
        }
      });

      return { total, today, count, daily };
    } catch (e) {
      console.error('Failed to fetch counter-enrollment revenue:', e);
      return { total: 0, today: 0, count: 0, daily: {} };
    }
  };

  // Fetch revenue stats — Stripe for global, Firestore for India + counter-enrollment for both
  const fetchRevenueStats = async (startDate: Date, endDate: Date) => {
    try {
      setStripeLoading(true);
      let data: StripeStats;
      if (activeRegion === 'india') {
        data = await fetchFirestoreRevenueStats(startDate, endDate);
      } else {
        data = await apiRequest<StripeStats>(
          `/payments/stats?startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`,
          { requireAuth: true }
        );
      }

      // Add counter-enrollment revenue from CRM leads
      const counter = await fetchCounterEnrollmentRevenue(startDate, endDate);
      data.counterRevenue = counter.total;
      data.todayCounterRevenue = counter.today;
      data.counterChargeCount = counter.count;
      data.dailyCounterRevenue = counter.daily;
      data.totalRevenue += counter.total;
      data.todayRevenue += counter.today;

      setStripeStats(data);
      setStripeError(false);
    } catch (error) {
      console.error("Failed to fetch revenue stats:", error);
      setStripeStats(null);
      setStripeError(true);
    } finally {
      setStripeLoading(false);
    }
  };

  // Fetch other dashboard data
  useEffect(() => {
    async function fetchData() {
      try {
        const promises: Promise<any>[] = [];

        // Fetch lead stats if user has permission
        if (canViewLeads) {
          promises.push(firestoreLeadsApi.getStats());
          promises.push(firestoreLeadsApi.getRecent(5));
        } else {
          promises.push(Promise.resolve(null));
          promises.push(Promise.resolve([]));
        }

        // Fetch programs if user has permission
        if (canManagePrograms) {
          promises.push(firestoreProgramsApi.list({ published: true }));
          promises.push(firestoreEnrollmentsApi.getRecent(5));
        } else {
          promises.push(Promise.resolve({ programs: [], total: 0 }));
          promises.push(Promise.resolve([]));
        }

        const [leadStats, recentLeadsData, programsData, recentEnrollmentsData] = await Promise.all(promises);

        setStats({
          newLeadsThisWeek: leadStats?.newThisWeek || 0,
          livePrograms: programsData?.programs?.length || 0,
        });

        setRecentLeads(recentLeadsData || []);
        setLiveProgramsList((programsData?.programs || []).slice(0, 5));
        setRecentEnrollments(recentEnrollmentsData || []);
        const nameMap: Record<string, string> = {};
        (programsData?.programs || []).forEach((p: Program) => { if (p.id) nameMap[p.id] = p.name; });
        setProgramNameById(nameMap);
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
        setStats({
          newLeadsThisWeek: 0,
          livePrograms: 0,
        });
        setRecentLeads([]);
        setLiveProgramsList([]);
        setRecentEnrollments([]);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [canViewLeads, canManagePrograms]);

  // Fetch revenue stats when date range or region changes
  useEffect(() => {
    if (dateRangePreset === "custom" && customStartDate && customEndDate) {
      fetchRevenueStats(new Date(customStartDate), new Date(customEndDate));
    } else if (dateRangePreset !== "custom") {
      const range = getDateRangeFromPreset(dateRangePreset);
      fetchRevenueStats(range.start, range.end);
    }
  }, [dateRangePreset, customStartDate, customEndDate, activeRegion]);

  const handlePresetChange = (preset: DateRangePreset) => {
    setDateRangePreset(preset);
    setShowDatePicker(false);
    if (preset !== "custom") {
      setCustomStartDate("");
      setCustomEndDate("");
    }
  };

  const currentDateRange = dateRangePreset === "custom" && customStartDate && customEndDate
    ? {
        start: new Date(customStartDate),
        end: new Date(customEndDate),
        label: `${new Date(customStartDate).toLocaleDateString()} - ${new Date(customEndDate).toLocaleDateString()}`,
      }
    : getDateRangeFromPreset(dateRangePreset);

  const formatCurrency = (amount: number) => {
    if (activeRegion === 'india') {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
      }).format(amount);
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          {isReadOnly && (
            <span className="px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400 rounded">
              Read-only
            </span>
          )}
        </div>
        <p className="text-gray-500 dark:text-gray-400">
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </p>
      </div>

      {/* Date Range Selector */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-gray-500" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Revenue Period:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { key: "today", label: "Today" },
              { key: "last7days", label: "7 Days" },
              { key: "last30days", label: "30 Days" },
              { key: "last3months", label: "3 Months" },
              { key: "thisYear", label: "This Year" },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => handlePresetChange(key as DateRangePreset)}
                className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                  dateRangePreset === key
                    ? "bg-brand-primary text-white"
                    : "bg-gray-100 dark:bg-dark-bg text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border"
                }`}
              >
                {label}
              </button>
            ))}
            <div className="relative">
              <button
                onClick={() => setShowDatePicker(!showDatePicker)}
                className={`px-3 py-1.5 text-sm rounded-lg transition-colors flex items-center gap-1 ${
                  dateRangePreset === "custom"
                    ? "bg-brand-primary text-white"
                    : "bg-gray-100 dark:bg-dark-bg text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-dark-border"
                }`}
              >
                Custom
                <ChevronDown className="w-4 h-4" />
              </button>
              {showDatePicker && (
                <div className="absolute top-full mt-2 right-0 bg-white dark:bg-dark-bgSecondary rounded-lg shadow-lg border border-gray-200 dark:border-dark-border p-4 z-10 min-w-[280px]">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={customStartDate}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={customEndDate}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white"
                      />
                    </div>
                    <button
                      onClick={() => {
                        if (customStartDate && customEndDate) {
                          setDateRangePreset("custom");
                          setShowDatePicker(false);
                        }
                      }}
                      disabled={!customStartDate || !customEndDate}
                      className="w-full px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Only rendered when something is actually wrong, so a clean day stays quiet. */}
      {shippingProblems !== null && shippingProblems > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard
            title="Kits not on the way"
            value={shippingProblems}
            icon={AlertTriangle}
            color="red"
            subtitle="Paid, but no address or never sent to ShipStation"
            link="/admin/enrollments"
          />
        </div>
      )}

      {/* Revenue Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Today's Revenue"
          value={stripeLoading ? "Loading..." : stripeError ? "Failed to load" : formatCurrency(stripeStats?.todayRevenue || 0)}
          icon={DollarSign}
          color={stripeError ? "red" : "green"}
          subtitle={stripeError ? "Click to retry" : stripeStats
            ? `Programs: ${formatCurrency(stripeStats.todayProgramRevenue || 0)} | Store: ${formatCurrency(stripeStats.todayStoreRevenue || 0)}${stripeStats.todayCounterRevenue ? ` | Counter: ${formatCurrency(stripeStats.todayCounterRevenue)}` : ''}`
            : "From Stripe"}
          onClick={stripeError ? () => {
            const range = getDateRangeFromPreset(dateRangePreset);
            fetchRevenueStats(range.start, range.end);
          } : undefined}
        />
        <StatsCard
          title={`${currentDateRange.label} Revenue`}
          value={stripeLoading ? "Loading..." : stripeError ? "Failed to load" : formatCurrency(stripeStats?.totalRevenue || 0)}
          icon={TrendingUp}
          color={stripeError ? "red" : "blue"}
          subtitle={stripeError ? "Click to retry" : stripeStats
            ? `Programs: ${formatCurrency(stripeStats.programRevenue || 0)} | Store: ${formatCurrency(stripeStats.storeRevenue || 0)}${stripeStats.counterRevenue ? ` | Counter: ${formatCurrency(stripeStats.counterRevenue)}` : ''}`
            : `${stripeStats?.chargeCount || 0} transactions`}
          onClick={stripeError ? () => {
            const range = getDateRangeFromPreset(dateRangePreset);
            fetchRevenueStats(range.start, range.end);
          } : undefined}
        />
        {canViewLeads && (
          <StatsCard
            title="New Leads This Week"
            value={stats?.newLeadsThisWeek || 0}
            icon={Users}
            color="amber"
            link="/admin/crm/leads"
          />
        )}
        {canManagePrograms && (
          <StatsCard
            title="Live Programs"
            value={stats?.livePrograms || 0}
            icon={Sparkles}
            color="indigo"
            link="/admin/programs-admin"
          />
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Recent CRM Leads */}
        {canViewLeads && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm"
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
              <h2 className="font-semibold text-gray-900 dark:text-white">Recent CRM Leads</h2>
              <Link
                to="/admin/crm/leads"
                className="text-brand-primary text-sm hover:underline flex items-center gap-1"
              >
                View All <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="divide-y divide-gray-200 dark:divide-dark-border">
              {recentLeads.length === 0 ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  No leads yet
                </div>
              ) : (
                recentLeads.map((lead) => (
                  <Link
                    key={lead.id}
                    to={`/admin/crm/leads/${lead.id}`}
                    className="flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-brand-primary/10 flex items-center justify-center">
                        <Users className="w-5 h-5 text-brand-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {lead.firstName} {lead.lastName}
                        </p>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {lead.email}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-medium capitalize ${
                        lead.stage === "new" ? "text-blue-600" :
                        lead.stage === "qualified" ? "text-green-600" :
                        lead.stage === "enrolled" ? "text-purple-600" :
                        "text-gray-600"
                      }`}>
                        {lead.stage.replace("-", " ")}
                      </p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {sourceDisplay(lead)}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </motion.div>
        )}

        {/* Recent Enrollments & Revenue */}
        {canManagePrograms && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm"
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
              <h2 className="font-semibold text-gray-900 dark:text-white">Recent Enrollments</h2>
              <Link
                to="/admin/enrollments"
                className="text-brand-primary text-sm hover:underline flex items-center gap-1"
              >
                View All <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="divide-y divide-gray-200 dark:divide-dark-border">
              {recentEnrollments.length === 0 ? (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  No recent enrollments
                </div>
              ) : (
                recentEnrollments.map((e) => {
                  const programName = programNameById[e.programId] || e.programSlug || "Program";
                  const customer = e.userName || e.userEmail || "Customer";
                  const isInr = e.currency === "inr" || e.isIndiaEnrollment;
                  // amountPaid is stored in the smallest unit (cents / paise) — divide by 100.
                  const amount = `${isInr ? "₹" : "$"}${((e.amountPaid || 0) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
                  const when = e.enrolledAt ? new Date(e.enrolledAt).toLocaleDateString() : "";
                  return (
                    <div key={e.id} className="flex items-center justify-between p-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-emerald-100 dark:bg-emerald-900/30 shrink-0">
                          <GraduationCap className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white truncate">{customer}</p>
                          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{programName}</p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 pl-3">
                        <p className="font-semibold text-gray-900 dark:text-white">{amount}</p>
                        {when && <span className="text-xs text-gray-400">{when}</span>}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Quick Actions - filtered by permission */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
      >
        <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {canViewLeads && (
            <Link
              to="/admin/crm/leads"
              className="flex items-center gap-3 p-4 bg-green-500/10 rounded-lg hover:bg-green-500/20 transition-colors"
            >
              <UserSquare2 className="w-6 h-6 text-green-500" />
              <span className="font-medium text-gray-900 dark:text-white">View Leads</span>
            </Link>
          )}
          {canManagePrograms && (
            <Link
              to="/admin/programs-admin"
              className="flex items-center gap-3 p-4 bg-indigo-500/10 rounded-lg hover:bg-indigo-500/20 transition-colors"
            >
              <LayoutGrid className="w-6 h-6 text-indigo-500" />
              <span className="font-medium text-gray-900 dark:text-white">Programs</span>
            </Link>
          )}
          {canManageSchedules && (
            <Link
              to="/admin/schedules"
              className="flex items-center gap-3 p-4 bg-teal-500/10 rounded-lg hover:bg-teal-500/20 transition-colors"
            >
              <Calendar className="w-6 h-6 text-teal-500" />
              <span className="font-medium text-gray-900 dark:text-white">Schedules</span>
            </Link>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function StatsCard({
  title,
  value,
  icon: Icon,
  color,
  link,
  subtitle,
  onClick,
}: {
  title: string;
  value: string | number;
  icon: React.ElementType;
  color: "green" | "blue" | "amber" | "red" | "indigo";
  link?: string;
  subtitle?: string;
  onClick?: () => void;
}) {
  const colorClasses = {
    green: "bg-green-100 dark:bg-green-900/30 text-green-600",
    blue: "bg-blue-100 dark:bg-blue-900/30 text-blue-600",
    amber: "bg-amber-100 dark:bg-amber-900/30 text-amber-600",
    red: "bg-red-100 dark:bg-red-900/30 text-red-600",
    indigo: "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600",
  };

  const Card = (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
    >
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${colorClasses[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
        {link && <ArrowRight className="w-5 h-5 text-gray-400" />}
        {onClick && <RefreshCw className="w-4 h-4 text-gray-400" />}
      </div>
      <p className={`text-2xl font-bold ${color === "red" ? "text-red-500" : "text-gray-900 dark:text-white"}`}>{value}</p>
      <p className="text-sm text-gray-500 dark:text-gray-400">{title}</p>
      {subtitle && (
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{subtitle}</p>
      )}
    </motion.div>
  );

  if (link) {
    return (
      <Link to={link} className="block hover:shadow-md transition-shadow rounded-xl">
        {Card}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button onClick={onClick} className="block w-full text-left hover:shadow-md transition-shadow rounded-xl cursor-pointer">
        {Card}
      </button>
    );
  }

  return Card;
}
