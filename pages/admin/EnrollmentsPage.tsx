import React, { useState, useEffect, useCallback, useMemo, useRef, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, GraduationCap, Loader, Filter, CreditCard, Banknote, Smartphone,
  ChevronDown, RotateCcw, CheckCircle, Clock, Download, Heart, Users, Calendar,
  AlertTriangle, Edit2, Check, X, Wrench, Database, DollarSign, TrendingUp, ArrowRightCircle,
  ArrowUp, ArrowDown, ArrowUpDown,
} from 'lucide-react';
import {
  collection as fsCollection, query as fsQuery, where, orderBy, getDocs,
  addDoc, serverTimestamp, limit as fsLimit, startAfter, type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { enrollmentAdminApi, enrollmentApi } from '@/services/api';
import { useToast } from '@/contexts/ToastContext';
import { useRegion } from '@/contexts/RegionContext';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';
import { getRegionCollections } from '@/services/collectionNames';
import { SELFCARE_PRODUCT_ID, type AssessmentDocument } from '@/types/assessment';
import { toCSV, downloadCSV, isoDate, isoDateTime, todayISO } from '@/services/csvExport';
import { getCarePartnerProfiles } from '@/services/firestoreSchedulingProfiles';
import type { ProgramEnrollment, Reach } from '@/types/programEnrollment';
import { useEnrollmentReach, type ReachLookup } from '@/hooks/useEnrollmentReach';
import ReachCell from '@/components/admin/enrollments/ReachCell';
import ReachSummaryBox from '@/components/admin/enrollments/ReachSummaryBox';
import {
  NO_REACH_FILTER, campCsvCell, isReachFiltered, matchesReachFilter, reachFilterOptions, summarizeReach,
  type ReachFilter, type ReachSummaryRow,
} from '@/utils/enrollmentReachSummary';
import type { Booking } from '@/types/scheduling';
import {
  DEFAULT_ENROLLMENT_VIEW, isDefaultEnrollmentView, nextEnrollmentSort, programChoices, refineEnrollmentRows,
  type EnrollmentRowFacts, type EnrollmentSortKey, type EnrollmentTableView,
} from '@/utils/enrollmentTable';

type Tab = 'active' | 'pending';

const BOOKINGS_PAGE = 500;
/** The bookings summary stops reading here; more is one click on "Load more bookings". */
const BOOKINGS_CAP = 5000;
/** Table rows drawn at first; "Show more" adds this many. The summary and the CSV use every row. */
const TABLE_ROW_STEP = 200;

interface AssessmentRecord {
  score: number | null;
  takenDate: Date | null;
  productId: string;
}

const PAYMENT_METHOD_FILTERS = [
  { value: '', label: 'All Methods' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'razorpay', label: 'Razorpay' },
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card_manual', label: 'Card (Counter)' },
];

const METHOD_DISPLAY: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  stripe: { label: 'Stripe', icon: CreditCard, color: 'text-indigo-600 bg-indigo-50 dark:text-indigo-400 dark:bg-indigo-900/20' },
  razorpay: { label: 'Razorpay', icon: CreditCard, color: 'text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-900/20' },
  cash: { label: 'Cash', icon: Banknote, color: 'text-green-600 bg-green-50 dark:text-green-400 dark:bg-green-900/20' },
  upi: { label: 'UPI', icon: Smartphone, color: 'text-purple-600 bg-purple-50 dark:text-purple-400 dark:bg-purple-900/20' },
  card_manual: { label: 'Card', icon: CreditCard, color: 'text-orange-600 bg-orange-50 dark:text-orange-400 dark:bg-orange-900/20' },
};

const STATUS_DISPLAY: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  active: { label: 'Active', color: 'text-green-600 bg-green-50 dark:text-green-400 dark:bg-green-900/20', icon: CheckCircle },
  pending: { label: 'Pending', color: 'text-yellow-600 bg-yellow-50 dark:text-yellow-400 dark:bg-yellow-900/20', icon: Clock },
  refunded: { label: 'Refunded', color: 'text-red-600 bg-red-50 dark:text-red-400 dark:bg-red-900/20', icon: RotateCcw },
  cancelled: { label: 'Cancelled', color: 'text-gray-600 bg-gray-100 dark:text-gray-300 dark:bg-gray-800', icon: X },
};

const AWAITING_CAPTURE_DISPLAY = {
  label: 'Authorized · awaiting capture',
  color: 'text-orange-700 bg-orange-50 dark:text-orange-300 dark:bg-orange-900/30',
  icon: AlertTriangle,
};

/**
 * Heuristic test-data detector. Conservative — only flags things we're confident
 * are non-real (RFC example domains, internal team emails, obvious test names,
 * sequential placeholder phone numbers, KYH bookings priced at $200+).
 *
 * Real KYH = $250, real DYH = $500–$600, real TYH = ~$975, real SYH = $149. Any
 * KYH booking displayed at $20,000 is a developer-test row (finalPriceInCents=2000000).
 */
function isTestRow(opts: {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  amountCents?: number | null;
  programSlug?: string | null;
}): boolean {
  const name = (opts.name || '').toLowerCase().trim();
  const email = (opts.email || '').toLowerCase().trim();
  const phone = (opts.phone || '').replace(/[^\d]/g, '');
  const amt = typeof opts.amountCents === 'number' ? opts.amountCents : null;
  const slug = (opts.programSlug || '').toLowerCase();

  // RFC-reserved + obvious test domains.
  if (/@(example\.(com|org|net)|test\.(com|org|net)|invalid)$/i.test(email)) return true;
  // Internal team accounts the admins use for QA.
  if (/@wellm\.co$/i.test(email)) return true;
  // Email local-parts that scream "test data".
  if (/^(test[\.+_-]|smoke|regression\.|tracking\.|override\.|referee\.auto|referrer\.auto|qa[\.+_-]|automation[\.+_-])/i.test(email.split('@')[0] || '')) return true;
  if (/(\.test|\+test|_test)@/i.test(email)) return true;
  // Common placeholder phones (sequential / repeated).
  if (phone === '1231231234' || phone === '1234567890' || phone === '5551234567' || phone === '0000000000') return true;
  if (/^(\d)\1{9}$/.test(phone)) return true; // 10 of the same digit
  if (/^555010000[0-9]$/.test(phone)) return true; // 555-0100-00X test range
  // Name patterns.
  if (/^test(\s|$)|^smoke[\s_]|^staging|^aditya\stest|^regression\stest|test\suser$|^tracking\stest|^override\stest|^qa\stest/i.test(name)) return true;
  // Unrealistic prices for known programs.
  if (amt != null && slug === 'kyh' && amt >= 200000) return true; // KYH > $2000 is test
  if (amt != null && slug === 'dyh' && amt >= 200000) return true; // DYH > $2000 is test
  return false;
}

/**
 * The "Ship to" cell: where the kit goes, or plainly why it isn't going anywhere.
 *
 * Two silent failures used to live here with nothing on screen to show them. A customer could
 * pay and never be asked again for an address (we ask once, on the page after payment), or we
 * could hold a perfectly good address and have the ShipStation push fail into a swallowed
 * catch. Fifteen paying DYH customers were in one of those two states, one since April.
 *
 * So every state states the problem in words and offers the one action that fixes it, rather
 * than rendering a flag and leaving staff to work it out.
 */
const ShipCell: FC<{
  enrollment: ProgramEnrollment;
  info: {
    ships: boolean;
    hasAddress: boolean;
    short: string;
    full: string;
    needsAddress: boolean;
    notQueued: boolean;
    tracking?: string;
    queued: boolean;
  };
  onPushed: () => void;
}> = ({ enrollment, info, onPushed }) => {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!info.ships) return <span className="text-xs text-gray-400 dark:text-gray-500">—</span>;

  if (info.needsAddress) {
    const slug = enrollment.programSlug;
    const session = enrollment.stripeSessionId;
    const url = slug && session
      ? `${window.location.origin}/programs/${slug}/enroll/success?session_id=${session}`
      : '';
    return (
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-red-700 bg-red-100 dark:text-red-200 dark:bg-red-900/40">
          <AlertTriangle className="w-3 h-3" />
          No address
        </span>
        <div className="text-[10px] text-gray-500 dark:text-gray-400">Never collected</div>
        {url && (
          <button
            type="button"
            title={url}
            onClick={() => {
              void navigator.clipboard.writeText(url).then(
                () => {
                  setCopied(true);
                  toast.success('Link copied', 'Send it to the customer — the kit queues itself once they fill it in.');
                  setTimeout(() => setCopied(false), 2000);
                },
                () => toast.error('Could not copy', 'Copy it from the tooltip instead.')
              );
            }}
            className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            {copied ? 'Copied' : 'Copy details link'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <div className="text-xs text-gray-700 dark:text-gray-300" title={info.full}>
        {info.short}
      </div>
      {info.tracking ? (
        <div className="text-[10px] text-green-700 dark:text-green-400">Shipped · {info.tracking}</div>
      ) : info.notQueued ? (
        <>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-orange-700 bg-orange-100 dark:text-orange-200 dark:bg-orange-900/40">
            <AlertTriangle className="w-3 h-3" />
            Kit never queued
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await enrollmentAdminApi.pushKit(enrollment.id);
                toast.success('Kit queued', `ShipStation order ${r.shipStationOrderId}`);
                onPushed();
              } catch (err) {
                toast.error('Could not queue the kit', err instanceof Error ? err.message : 'Please try again.');
              } finally {
                setBusy(false);
              }
            }}
            className="block text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
          >
            {busy ? 'Sending…' : 'Send to ShipStation'}
          </button>
        </>
      ) : (
        <div className="text-[10px] text-gray-500 dark:text-gray-400">Sent to ShipStation</div>
      )}
    </div>
  );
};

export default function EnrollmentsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isReadOnly, activeRegion } = useRegion();
  const { user } = useAuth();
  // Care Partner vs Organic, worked out by the server. One cache for the table, stats and CSV.
  const { ensureReach, getReach } = useEnrollmentReach(() =>
    toast.error('Could not check Reach', 'Some rows show Unknown. Reload the page to try again.'));

  const [activeTab, setActiveTab] = useState<Tab>('active');
  const [enrollments, setEnrollments] = useState<ProgramEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  const [filterMethod, setFilterMethod] = useState('');
  // Paid enrolments whose kit was never queued. Server-side, not a client filter over the
  // loaded page — a client filter would only see the newest 50 rows and could show zero while
  // real cases sit further back.
  const [shippingOnly, setShippingOnly] = useState(false);
  const [shippingCount, setShippingCount] = useState<number | null>(null);
  const [hideTestData, setHideTestData] = useState(true);
  // What the admin chose for the table: one program, a date range, and the order of the rows.
  // It works in the browser on the rows that are loaded, so the rest is loaded when it is used.
  const [tableView, setTableView] = useState<EnrollmentTableView>(DEFAULT_ENROLLMENT_VIEW);
  // Care Partner, camp and Organic / Care Partner / Unknown, worked out from each row's Reach.
  const [reachFilter, setReachFilter] = useState<ReachFilter>(NO_REACH_FILTER);
  const isTableRefined = !isDefaultEnrollmentView(tableView) || isReachFiltered(reachFilter);
  const [refundingId, setRefundingId] = useState<string | null>(null);
  // Residential stay: the row whose "Mark balance paid" choices are open, and the row being saved.
  const [balanceRowId, setBalanceRowId] = useState<string | null>(null);
  const [collectingId, setCollectingId] = useState<string | null>(null);
  // Assessment data keyed by userId — bulk-fetched per enrollment page load.
  // Returns the user's complete history of completed selfcare assessments, latest first.
  const [assessmentMap, setAssessmentMap] = useState<Map<string, AssessmentRecord[]>>(new Map());
  // Pre-enrollment bookings (e.g., KYH) — only shown when activeTab is 'active'.
  // Bookings whose WellM auto-enrollment has succeeded (enrollmentStatus='enrolled') are skipped
  // to avoid duplicate display alongside the real ProgramEnrollment row.
  const [bookings, setBookings] = useState<Booking[]>([]);
  // How many booking documents have been read so far (paged with a cursor, 500 at a time, 5,000 at most).
  const [bookingsRead, setBookingsRead] = useState(0);
  const bookingsCursor = useRef<QueryDocumentSnapshot | null>(null);
  const bookingsGen = useRef(0);
  const bookingsBusy = useRef(false);
  const [hasMoreBookings, setHasMoreBookings] = useState(false);
  const [bookingsFailed, setBookingsFailed] = useState(false);
  const [bookingsLoadingMore, setBookingsLoadingMore] = useState(false);
  // Conversion map: bookingUserId → list of *other* program slugs they later enrolled in.
  // Lets us mark "KYH → DYH" when a KYH guest later purchased a paid program.
  const [conversionMap, setConversionMap] = useState<Map<string, string[]>>(new Map());
  // CSV export state — scope: 'tab' (respect activeTab) or 'all' (no status filter)
  const [exportScope, setExportScope] = useState<'tab' | 'all'>('tab');
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<{ loaded: number } | null>(null);

  // Inline edit state — one row at a time.
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingField, setEditingField] = useState<'displayName' | 'scheduleStartDate' | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Capture / void in-flight tracking
  const [capturingId, setCapturingId] = useState<string | null>(null);

  // Admin tooling modals
  const [showBackfillModal, setShowBackfillModal] = useState(false);
  const [backfillRun, setBackfillRun] = useState<Awaited<ReturnType<typeof enrollmentAdminApi.backfill>> | null>(null);
  const [backfillBusy, setBackfillBusy] = useState(false);
  const [showTypoModal, setShowTypoModal] = useState(false);
  const [typoRun, setTypoRun] = useState<Awaited<ReturnType<typeof enrollmentAdminApi.fixEmailTypos>> | null>(null);
  const [typoBusy, setTypoBusy] = useState(false);

  // Stats section state — independent of the table filters.
  type RangePreset = 'today' | '7d' | '30d' | '90d' | 'year' | 'all' | 'custom';
  const [statsPreset, setStatsPreset] = useState<RangePreset>('all');
  const [statsStart, setStatsStart] = useState<string>(''); // YYYY-MM-DD when custom
  const [statsEnd, setStatsEnd] = useState<string>('');
  const [statsCpId, setStatsCpId] = useState<string>('all');
  const [cpProfiles, setCpProfiles] = useState<Array<{ id: string; name: string; isDev: boolean; associateDocId: string | null }>>([]);
  interface StatsResult {
    dyhRevenue: number;
    dyhCount: number;
    dyhInrExcluded: number;
    kyhRevenue: number;
    kyhCount: number;
    conversions: number;
    conversionRate: number | null; // null = denominator was 0
    scanCapHit: boolean;
    /** CP picked: rows in range Reach couldn't check (left out of the counts). */
    reachUnchecked: number;
  }
  const [stats, setStats] = useState<StatsResult | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [statsRequestSeq, setStatsRequestSeq] = useState(0);

  /**
   * Bulk-fetch ALL completed selfcare assessments per userId, latest first.
   * Returns an array per user so the UI can show every assessment they've ever completed
   * (a user may take the same assessment multiple times to track progress).
   * Chunks of 30 (Firestore `in` limit).
   */
  const fetchAssessmentsForUserIds = useCallback(async (userIds: string[]): Promise<Map<string, AssessmentRecord[]>> => {
    const out = new Map<string, AssessmentRecord[]>();
    if (!db || userIds.length === 0) return out;
    const chunks: string[][] = [];
    for (let i = 0; i < userIds.length; i += 30) chunks.push(userIds.slice(i, i + 30));
    await Promise.all(chunks.map(async (chunk) => {
      try {
        const q = fsQuery(
          fsCollection(db, 'assessment'),
          where('productId', '==', SELFCARE_PRODUCT_ID),
          where('isAssessmentCompleted', '==', true),
          where('userId', 'in', chunk),
          orderBy('assessmentTakenDate', 'desc'),
        );
        const snap = await getDocs(q);
        snap.docs.forEach((d) => {
          const data = d.data() as AssessmentDocument;
          if (!data.userId) return;
          const ts = data.assessmentTakenDate as unknown as { toDate?: () => Date } | null;
          const takenDate = ts && typeof ts.toDate === 'function' ? ts.toDate() : null;
          const record: AssessmentRecord = {
            score: data.assessmentScore ?? null,
            takenDate,
            productId: data.productId || SELFCARE_PRODUCT_ID,
          };
          const existing = out.get(data.userId);
          if (existing) existing.push(record); else out.set(data.userId, [record]);
        });
      } catch (err) {
        // Index still building or transient error — silently skip; UI will show "—"
        console.warn('assessment bulk fetch failed for chunk', err);
      }
    }));
    return out;
  }, []);

  /**
   * Fetch pre-enrollment bookings (KYH and other scheduled sessions) that haven't yet
   * been auto-enrolled by the WellM backend. These appear inline in the Active table so
   * KYH guests are visible immediately after booking — not just after the WellM round-trip.
   * `lifeline_bookings` is shared across staging/prod (not prefixed).
   */
  /**
   * Fetch program enrollments for a set of userIds to detect cross-program conversion
   * (e.g., "this KYH booking later enrolled in DYH"). Reads the region-aware collection
   * directly via the client SDK — bypasses the paginated API.
   */
  const fetchConversionsForUserIds = useCallback(async (userIds: string[]): Promise<Map<string, string[]>> => {
    const out = new Map<string, string[]>();
    if (!db || userIds.length === 0) return out;
    const collectionName = getRegionCollections(activeRegion).programEnrollments;
    const chunks: string[][] = [];
    for (let i = 0; i < userIds.length; i += 30) chunks.push(userIds.slice(i, i + 30));
    await Promise.all(chunks.map(async (chunk) => {
      try {
        const q = fsQuery(
          fsCollection(db, collectionName),
          where('userId', 'in', chunk),
        );
        const snap = await getDocs(q);
        snap.docs.forEach((d) => {
          const data = d.data() as ProgramEnrollment;
          if (!data.userId || !data.programSlug) return;
          if (data.programSlug === 'kyh') return; // ignore the KYH auto-enrollment itself
          if (data.status !== 'active' && data.status !== 'pending') return;
          const existing = out.get(data.userId) ?? [];
          if (!existing.includes(data.programSlug)) existing.push(data.programSlug);
          out.set(data.userId, existing);
        });
      } catch (err) {
        console.warn('conversion fetch failed for chunk', err);
      }
    }));
    return out;
  }, [activeRegion]);

  const fetchBookings = useCallback(async (append = false) => {
    if (!db) return;
    if (append && bookingsBusy.current) return;
    if (!append) { bookingsGen.current += 1; bookingsCursor.current = null; setBookingsRead(0); }
    const gen = bookingsGen.current;
    bookingsBusy.current = true;
    setBookingsFailed(false);
    try {
      // Fetch one extra to know if there are more pages. Each page starts after the last one: no re-reading.
      const q = fsQuery(
        fsCollection(db, 'lifeline_bookings'),
        orderBy('createdAt', 'desc'),
        ...(append && bookingsCursor.current ? [startAfter(bookingsCursor.current)] : []),
        fsLimit(BOOKINGS_PAGE + 1),
      );
      const snap = await getDocs(q);
      if (gen !== bookingsGen.current) return;
      const pageDocs = snap.docs.slice(0, BOOKINGS_PAGE);
      if (pageDocs.length > 0) bookingsCursor.current = pageDocs[pageDocs.length - 1];
      const out: Booking[] = [];
      // Only program-flavoured bookings belong on the Enrollments page.
      // 1:1 consultation "session" bookings (and any booking without a programSlug)
      // are admin-test/scheduling artifacts — they live in /admin/scheduling/bookings.
      const PROGRAM_SLUGS = new Set(['kyh', 'dyh', 'tyh', 'syh']);
      pageDocs.forEach((d) => {
        const data = d.data() as Omit<Booking, 'id'>;
        // Skip cancelled (admin clutter) AND rescheduled (the stale-time twin of a
        // confirmed re-booking that already appears separately — without this filter
        // a single rescheduled customer renders twice).
        if (data.status === 'cancelled' || data.status === 'rescheduled') return;
        if (!data.programSlug || !PROGRAM_SLUGS.has(data.programSlug)) return;
        out.push({ id: d.id, ...data });
      });
      setBookings((prev) => (append ? [...prev, ...out] : out));
      setBookingsRead((n) => (append ? n : 0) + pageDocs.length);
      setHasMoreBookings(snap.docs.length > BOOKINGS_PAGE);

      // Bulk-fetch assessments + conversions for booking users.
      const userIds = Array.from(new Set(out.map((b) => b.enrolledUserId).filter((id): id is string => !!id)));
      const newAssessmentIds = userIds.filter((id) => !assessmentMap.has(id));
      const newConversionIds = userIds.filter((id) => !conversionMap.has(id));

      const [freshAssessments, freshConversions] = await Promise.all([
        newAssessmentIds.length > 0 ? fetchAssessmentsForUserIds(newAssessmentIds) : Promise.resolve(new Map()),
        newConversionIds.length > 0 ? fetchConversionsForUserIds(newConversionIds) : Promise.resolve(new Map()),
      ]);

      if (freshAssessments.size > 0) {
        setAssessmentMap((prev) => {
          const next = new Map(prev);
          freshAssessments.forEach((v, k) => next.set(k, v));
          return next;
        });
      }
      if (freshConversions.size > 0) {
        setConversionMap((prev) => {
          const next = new Map(prev);
          freshConversions.forEach((v, k) => next.set(k, v));
          return next;
        });
      }
    } catch (err) {
      console.warn('bookings fetch failed', err);
      if (gen === bookingsGen.current) setBookingsFailed(true);
    } finally {
      if (gen === bookingsGen.current) bookingsBusy.current = false;
    }
  }, [assessmentMap, conversionMap, fetchAssessmentsForUserIds, fetchConversionsForUserIds]);

  const fetchEnrollments = useCallback(async (append = false, tab?: Tab) => {
    const currentTab = tab || activeTab;
    try {
      if (append) setLoadingMore(true); else setLoading(true);
      const result = await enrollmentAdminApi.list({
        status: currentTab,
        paymentGateway: filterMethod || undefined,
        shippingProblems: shippingOnly || undefined,
        limit: 50,
        startAfterDoc: append ? lastId || undefined : undefined,
      });
      const nextEnrollments = append ? [...enrollments, ...result.enrollments] : result.enrollments;
      if (append) {
        setEnrollments(nextEnrollments);
      } else {
        setEnrollments(nextEnrollments);
      }
      setHasMore(result.hasMore);
      setLastId(result.lastId);

      // Kick off assessment bulk-fetch for any new userIds we haven't seen yet.
      const newUserIds = Array.from(new Set(result.enrollments.map((e) => e.userId).filter(Boolean)))
        .filter((id) => !assessmentMap.has(id));
      if (newUserIds.length > 0) {
        const fresh = await fetchAssessmentsForUserIds(newUserIds);
        if (fresh.size > 0) {
          setAssessmentMap((prev) => {
            const next = new Map(prev);
            fresh.forEach((v, k) => next.set(k, v));
            return next;
          });
        }
      }
    } catch {
      toast.error('Failed to load enrollments');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [activeTab, filterMethod, shippingOnly, lastId, enrollments, assessmentMap, fetchAssessmentsForUserIds, toast]);

  // A program, a date range or an order must cover every enrollment, not only the newest 50
  // that are loaded. While one is chosen the next pages are asked for, one after the other.
  // A page that fails is not asked for again by itself (the "Load more" button stays).
  const autoLoadedAfter = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (loading) { autoLoadedAfter.current = undefined; return; }
    // Always on: the Care Partner summary must cover every enrollment, not the newest 50.
    if (!hasMore || loadingMore) return;
    if (autoLoadedAfter.current === lastId) return;
    autoLoadedAfter.current = lastId;
    fetchEnrollments(true);
  }, [hasMore, lastId, loading, loadingMore, fetchEnrollments]);

  // Bookings load 500 at a time, newest first. Keep loading until the chosen "From" day is
  // covered (or all are loaded), up to 5,000. A failed load is not retried by itself.
  useEffect(() => {
    if (loading || activeTab !== 'active' || !hasMoreBookings || bookingsLoadingMore || bookingsFailed) return;
    if (bookingsRead >= BOOKINGS_CAP) return;
    const first = tableView.from ? new Date(`${tableView.from}T00:00:00`).getTime() : null;
    const oldest = bookings.length > 0 ? sortTime(bookings[bookings.length - 1].createdAt) : 0;
    if (first !== null && oldest > 0 && oldest < first) return;
    setBookingsLoadingMore(true);
    fetchBookings(true).finally(() => setBookingsLoadingMore(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, activeTab, hasMoreBookings, bookingsLoadingMore, bookingsFailed, bookingsRead, bookings, tableView.from]);

  // The programs of the rows that are loaded, for the program list above the table.
  const programOptions = useMemo(() => {
    const none = { startTime: 0, amountCents: 0, createdTime: 0 };
    const loaded = programChoices([
      ...enrollments.map((e) => ({ ...none, program: e.programSlug })),
      ...(activeTab === 'active' ? bookings.map((b) => ({ ...none, program: b.programSlug || 'session' })) : []),
    ]);
    // The chosen program stays in the list when no loaded row has it (after a change of tab).
    return tableView.program && !loaded.includes(tableView.program) ? [...loaded, tableView.program].sort() : loaded;
  }, [enrollments, bookings, activeTab, tableView.program]);

  // How many paid enrolments have a shipping problem right now. Deliberately its own small
  // request rather than derived from the loaded page, which only holds the newest 50 rows and
  // would under-report — the exact invisibility this feature exists to end.
  useEffect(() => {
    let alive = true;
    enrollmentAdminApi
      .list({ status: 'active', shippingProblems: true, limit: 100 })
      .then((r) => { if (alive) setShippingCount(r.enrollments.length); })
      .catch(() => { if (alive) setShippingCount(null); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    setLastId(null);
    fetchEnrollments(false, activeTab);
    // Bookings only show under Active. Pending stays focused on payment-pending enrollments.
    if (activeTab === 'active') fetchBookings(); else setBookings([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterMethod, activeTab, shippingOnly]);

  // ─── Stats section ─────────────────────────────────────────────────────────
  // CP profiles for the dropdown — fetched once on mount.
  useEffect(() => {
    (async () => {
      try {
        const profiles = await getCarePartnerProfiles();
        const mapped = profiles
          .filter((p) => p.id)
          .map((p) => ({
            id: p.id!,
            name: p.displayName || p.username || p.id!,
            // WellM USA + WellM India are dev/test calendars per v2.3.16 audit.
            isDev: /^wellm\s(usa|india)$/i.test(p.displayName || ''),
            // Reach names CPs by associate id; the stats filter matches on it.
            associateDocId: p.associateDocId || null,
          }))
          .sort((a, b) => {
            if (a.isDev !== b.isDev) return a.isDev ? 1 : -1;
            return a.name.localeCompare(b.name);
          });
        setCpProfiles(mapped);
      } catch (err) {
        console.warn('failed to load CP profiles', err);
      }
    })();
  }, []);

  // Reach for every loaded row. Keyed on the ids so it runs only when rows change, not on edits.
  const reachIdsKey = useMemo(() => {
    const e = enrollments.map((x) => x.id).sort().join(',');
    const b = activeTab === 'active' ? bookings.map((x) => x.id).sort().join(',') : '';
    return `${e}|${b}`;
  }, [enrollments, bookings, activeTab]);
  // The Care Partners and camps in the loaded rows, for the Reach filter lists.
  const reachOptions = useMemo(() => {
    const answer = (kind: 'enrollment' | 'booking', id: string) => {
      const state = getReach(kind, id);
      return state.status === 'ready' ? state.reach : null;
    };
    return reachFilterOptions([
      ...enrollments.map((x) => answer('enrollment', x.id)),
      ...(activeTab === 'active' ? bookings.map((x) => answer('booking', x.id)) : []),
    ]);
  }, [enrollments, bookings, activeTab, getReach]);
  useEffect(() => {
    const [e, b] = reachIdsKey.split('|');
    const enrollmentIds = e ? e.split(',') : [];
    const bookingIds = b ? b.split(',') : [];
    if (enrollmentIds.length + bookingIds.length === 0) return;
    void ensureReach({ enrollmentIds, bookingIds });
  }, [reachIdsKey, ensureReach]);

  /**
   * Compute the date window for the selected preset.
   * Convention: [start, end) — half-open, with end set to start-of-next-day so the
   * last day of the range is fully included.
   * Returns nulls for 'all' (no bound on either side).
   */
  const resolveStatsRange = useCallback((preset: RangePreset, customStart: string, customEnd: string): { start: Date | null; end: Date | null } => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfTomorrow = new Date(startOfToday.getTime() + 86400000);
    switch (preset) {
      case 'today':  return { start: startOfToday, end: startOfTomorrow };
      case '7d':     return { start: new Date(startOfToday.getTime() - 6 * 86400000), end: startOfTomorrow };
      case '30d':    return { start: new Date(startOfToday.getTime() - 29 * 86400000), end: startOfTomorrow };
      case '90d':    return { start: new Date(startOfToday.getTime() - 89 * 86400000), end: startOfTomorrow };
      case 'year':   return { start: new Date(now.getFullYear(), 0, 1), end: startOfTomorrow };
      case 'all':    return { start: null, end: null };
      case 'custom': {
        const start = customStart ? new Date(customStart + 'T00:00:00') : null;
        const end = customEnd ? new Date(new Date(customEnd + 'T00:00:00').getTime() + 86400000) : null;
        return { start, end };
      }
    }
  }, []);

  /** Same date-coercer logic as csvExport.ts — handles ISO strings + Firestore Timestamps. */
  const toTime = useCallback((v: unknown): number => {
    const iso = isoDateTime(v as Parameters<typeof isoDateTime>[0]);
    return iso ? new Date(iso).getTime() : 0;
  }, []);

  const fetchStats = useCallback(async () => {
    if (!db) return;
    // Bump request seq and capture our id for the stale-response guard.
    const myId = statsRequestSeq + 1;
    setStatsRequestSeq(myId);
    setStatsLoading(true);
    setStatsError(null);

    const { start, end } = resolveStatsRange(statsPreset, statsStart, statsEnd);
    const startMs = start ? start.getTime() : -Infinity;
    const endMs = end ? end.getTime() : Infinity;

    try {
      const dyhCollection = getRegionCollections(activeRegion).programEnrollments;
      // Pull broadly (no createdAt filter — schema has both ISO + Timestamp).
      const [dyhSnap, kyhSnap] = await Promise.all([
        getDocs(fsQuery(
          fsCollection(db, dyhCollection),
          where('programSlug', '==', 'dyh'),
          orderBy('createdAt', 'desc'),
          fsLimit(1500),
        )),
        getDocs(fsQuery(
          fsCollection(db, 'lifeline_bookings'),
          where('programSlug', '==', 'kyh'),
          orderBy('createdAt', 'desc'),
          fsLimit(1500),
        )),
      ]);

      // ── DYH revenue + count ──────────────────────────────────────────────
      const dyhDocs = dyhSnap.docs;
      const kyhDocs = kyhSnap.docs;
      // A CP picked: credit rows by the same rule as the Reach column (served + cached, so
      // switching CPs re-uses the answers). "All CPs" does not need it.
      const isCpPicked = statsCpId !== 'all';
      const pickedAssociateId = isCpPicked ? (cpProfiles.find((p) => p.id === statsCpId)?.associateDocId ?? null) : null;
      let reachLookup: ReachLookup | null = null;
      if (isCpPicked) {
        const inRange = (t: number) => t >= startMs && t < endMs;
        const dyhIds = dyhDocs
          .filter((d) => { const e = d.data() as ProgramEnrollment; return (e.status === 'active' || e.status === 'pending') && inRange(toTime(e.createdAt || e.enrolledAt)); })
          .map((d) => d.id);
        const kyhIds = kyhDocs
          .filter((d) => { const b = d.data() as Booking; return b.status !== 'cancelled' && b.status !== 'rescheduled' && inRange(toTime(b.createdAt)); })
          .map((d) => d.id);
        reachLookup = await ensureReach({ enrollmentIds: dyhIds, bookingIds: kyhIds });
      }
      let reachUnchecked = 0;
      const creditsPickedCp = (r: Reach | null | undefined): boolean => {
        if (!r || r.kind === 'unknown') { reachUnchecked += 1; return false; }
        return !!pickedAssociateId && r.kind === 'care_partner' && r.cpId === pickedAssociateId;
      };

      let dyhRevenue = 0;
      let dyhCount = 0;
      let dyhInrExcluded = 0;
      for (const ed of dyhDocs) {
        const e = ed.data() as ProgramEnrollment;
        if (e.status !== 'active' && e.status !== 'pending') continue;
        const t = toTime(e.createdAt || e.enrolledAt); if (t < startMs || t >= endMs) continue;
        if (isTestRow({ name: e.userName, email: e.userEmail, phone: e.userPhone, amountCents: e.amountPaid, programSlug: 'dyh' })) continue;
        if (isCpPicked && !creditsPickedCp(reachLookup?.enrollments.get(ed.id))) continue;
        // USD only — Razorpay/INR rows excluded from DYH revenue card.
        if (e.currencyPaid === 'inr' || e.currency === 'inr') { dyhInrExcluded += 1; continue; }
        if (typeof e.amountPaid === 'number') dyhRevenue += e.amountPaid;
        dyhCount += 1; // buyer-only (no partner doubling — partners aren't separate docs)
      }

      // ── KYH revenue + count (re-filter for revenue, since first loop only seeded userIds) ──
      let kyhRevenue = 0;
      let kyhCount = 0;
      const kyhUsersInRange = new Map<string, number>(); // userId → earliest booking createdAt ms
      for (const kd of kyhDocs) {
        const b = kd.data() as Booking;
        if (b.status === 'cancelled' || b.status === 'rescheduled') continue;
        const t = toTime(b.createdAt); if (t < startMs || t >= endMs) continue;
        if (isCpPicked && !creditsPickedCp(reachLookup?.bookings.get(kd.id))) continue;
        if (isTestRow({ name: b.invitee?.name, email: b.invitee?.email, phone: b.invitee?.phone, amountCents: typeof b.finalPriceInCents === 'number' ? b.finalPriceInCents : (b.amountPaid ?? null), programSlug: 'kyh' })) continue;
        // KYH amount: explicit > imputed (only when paymentStatus === 'paid') > $0.
        const explicit = typeof b.finalPriceInCents === 'number' ? b.finalPriceInCents
                       : typeof b.amountPaid === 'number' ? b.amountPaid
                       : null;
        const amt = explicit ?? (b.paymentStatus === 'paid' ? 25000 : 0);
        kyhRevenue += amt;
        kyhCount += 1;
        if (b.enrolledUserId) {
          const prev = kyhUsersInRange.get(b.enrolledUserId);
          if (prev === undefined || t < prev) kyhUsersInRange.set(b.enrolledUserId, t);
        }
      }

      // ── Conversions: unique KYH users → DYH enrollment with DYH.createdAt >= earliest KYH ──
      // For each unique KYH user, look up their DYH enrollments via the broad dyhDocs set.
      // This avoids a second Firestore round-trip and is correct as long as the user's DYH
      // enrollment exists within the same dyhDocs pull (typical since DYH is paginated 1500-wide).
      const dyhByUserId = new Map<string, ProgramEnrollment[]>();
      for (const ed of dyhDocs) {
        const e = ed.data() as ProgramEnrollment;
        if (e.status !== 'active' && e.status !== 'pending') continue;
        // Link through the enrolled person's account (backendUserId), which is what KYH bookings
        // carry. userId alone is often empty or the buyer's, which left this count at 0.
        const personId = e.backendUserId || e.userId;
        if (!personId) continue;
        const arr = dyhByUserId.get(personId) ?? [];
        arr.push(e);
        dyhByUserId.set(personId, arr);
      }
      let conversions = 0;
      for (const [userId, earliestKyhMs] of kyhUsersInRange) {
        const dyhMatches = dyhByUserId.get(userId);
        if (!dyhMatches) continue;
        // Order check — at least one DYH createdAt >= earliest matched KYH createdAt.
        const qualifies = dyhMatches.some((e) => toTime(e.createdAt || e.enrolledAt) >= earliestKyhMs);
        if (qualifies) conversions += 1;
      }
      const conversionRate = kyhUsersInRange.size > 0 ? conversions / kyhUsersInRange.size : null;
      const scanCapHit = dyhDocs.length === 1500 || kyhDocs.length === 1500;

      // Stale-response guard — discard if a newer fetch already started.
      setStatsRequestSeq((current) => {
        if (myId === current) {
          setStats({
            dyhRevenue: dyhRevenue / 100,
            dyhCount,
            dyhInrExcluded,
            kyhRevenue: kyhRevenue / 100,
            kyhCount,
            conversions,
            conversionRate,
            scanCapHit,
            reachUnchecked,
          });
        }
        return current;
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Stats failed';
      setStatsError(msg);
      console.error('fetchStats error', err);
    } finally {
      setStatsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRegion, statsPreset, statsStart, statsEnd, statsCpId, resolveStatsRange, toTime, cpProfiles, ensureReach]);

  useEffect(() => {
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statsPreset, statsStart, statsEnd, statsCpId, activeRegion]);

  const handleRefund = async (enrollment: ProgramEnrollment) => {
    if (!confirm(`Refund enrollment for ${enrollment.userName || enrollment.userEmail}? This cannot be undone.`)) return;
    setRefundingId(enrollment.id);
    try {
      await enrollmentApi.adminRefund(enrollment.id);
      toast.success('Enrollment refunded');
      fetchEnrollments(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Refund failed';
      toast.error('Refund failed', message);
    } finally {
      setRefundingId(null);
    }
  };

  // Residential stay: record that the guest paid the balance at the institute. Charges nothing.
  const handleCollectBalance = async (enrollment: ProgramEnrollment, method: 'cash' | 'card' | 'zelle') => {
    setCollectingId(enrollment.id);
    try {
      const result = await enrollmentAdminApi.collectBalance(enrollment.id, method);
      toast.success('Balance marked as paid', `${formatAmount(result.collectedCents)} by ${method}`);
      setBalanceRowId(null);
      fetchEnrollments(false);
    } catch (err: unknown) {
      toast.error('Could not mark the balance', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setCollectingId(null);
    }
  };

  // ─── Inline edit ────────────────────────────────────────────────────────────
  const startEdit = (id: string, field: 'displayName' | 'scheduleStartDate', initialValue: string) => {
    setEditingId(id);
    setEditingField(field);
    setEditingValue(initialValue);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingField(null);
    setEditingValue('');
  };

  const commitEdit = async () => {
    if (!editingId || !editingField) return;
    setSavingEdit(true);
    try {
      const patch: Record<string, string | null> = {};
      patch[editingField] = editingField === 'scheduleStartDate' && !editingValue ? null : editingValue;
      const result = await enrollmentAdminApi.patch(editingId, patch);
      // Merge the updated row into state
      setEnrollments((prev) => prev.map((e) => e.id === editingId ? { ...e, ...result.enrollment } as ProgramEnrollment : e));
      toast.success('Updated');
      cancelEdit();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Update failed';
      toast.error('Update failed', message);
    } finally {
      setSavingEdit(false);
    }
  };

  // ─── Pre-auth capture / void ────────────────────────────────────────────────
  const handleCapture = async (enrollment: ProgramEnrollment) => {
    if (!confirm(`Capture authorized payment for ${enrollment.userName || enrollment.userEmail}?`)) return;
    setCapturingId(enrollment.id);
    try {
      await enrollmentAdminApi.capture(enrollment.id);
      toast.success('Payment captured');
      fetchEnrollments(false);
    } catch (err: unknown) {
      toast.error('Capture failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setCapturingId(null);
    }
  };

  const handleVoid = async (enrollment: ProgramEnrollment) => {
    if (!confirm(`Void authorized payment for ${enrollment.userName || enrollment.userEmail}? This releases the hold; the customer is not charged.`)) return;
    setCapturingId(enrollment.id);
    try {
      await enrollmentAdminApi.voidPI(enrollment.id);
      toast.success('Payment voided');
      fetchEnrollments(false);
    } catch (err: unknown) {
      toast.error('Void failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setCapturingId(null);
    }
  };

  // ─── Admin tools ─────────────────────────────────────────────────────────────
  const runBackfill = async (apply: boolean) => {
    setBackfillBusy(true);
    try {
      const result = await enrollmentAdminApi.backfill({ dryRun: !apply });
      setBackfillRun(result);
      if (apply) {
        toast.success('Backfill complete', `${result.created} enrollments created`);
        fetchEnrollments(false);
      }
    } catch (err: unknown) {
      toast.error('Backfill failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setBackfillBusy(false);
    }
  };

  const runTypoFix = async (apply: boolean) => {
    setTypoBusy(true);
    try {
      const result = await enrollmentAdminApi.fixEmailTypos({ dryRun: !apply });
      setTypoRun(result);
      if (apply) {
        toast.success('Email typos fixed', `${result.count} rows updated`);
        fetchEnrollments(false);
      }
    } catch (err: unknown) {
      toast.error('Typo fix failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setTypoBusy(false);
    }
  };

  // formatDate now handles ISO strings, Firestore Timestamps, and the JSON-serialized
  // { _seconds, _nanoseconds } shape returned by the Cloud Functions admin SDK.
  // (Previously broke with "Invalid Date" on every row.)
  const formatDate = (value: unknown): string => {
    const iso = isoDateTime(value as Parameters<typeof isoDateTime>[0]);
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatStartDate = (value: unknown): string => {
    const d = isoDate(value as Parameters<typeof isoDate>[0]);
    return d || '—';
  };

  const handleExport = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    setExportProgress({ loaded: 0 });
    try {
      // 1. Walk the paginated endpoint. Backend caps limit at 100 (payments.ts:2458).
      const all: ProgramEnrollment[] = [];
      let cursor: string | undefined = undefined;
      // Pass status only when scoping to the active tab.
      const statusParam = exportScope === 'tab' ? activeTab : undefined;
      const methodParam = filterMethod || undefined;
      // Race condition note: new inserts during a long export won't appear because we
      // paginate by createdAt-desc + startAfter(doc). This is acceptable export semantics —
      // we are not promising point-in-time consistency.
      // Safety cap: stop after 200 pages (= 20k rows) to prevent runaway loops.
      for (let page = 0; page < 200; page++) {
        const result = await enrollmentAdminApi.list({
          status: statusParam,
          paymentGateway: methodParam,
          limit: 100,
          startAfterDoc: cursor,
        });
        all.push(...result.enrollments);
        setExportProgress({ loaded: all.length });
        if (!result.hasMore || !result.lastId) break;
        cursor = result.lastId;
      }

      if (all.length === 0) {
        toast.info('No rows to export');
        return;
      }

      // 2. Bulk-fetch assessment scores for unique buyer userIds.
      const userIds = Array.from(new Set(all.map((e) => e.userId).filter(Boolean)));
      const exportAssessmentMap = await fetchAssessmentsForUserIds(userIds);

      // 3. Build rows. Each 1+1 partner enrollment emits a second row (Role = 'Partner').
      const headers = [
        'Role', 'Name', 'Email', 'Phone', 'Program Slug',
        'Enrolled At (ISO)', 'Schedule Start Date (ISO)', 'Status',
        'Payment Method', 'Amount (numeric)', 'Currency', 'Source',
        'Details Completed',
        'Assessment Score (latest)', 'Assessment Date (latest, ISO)', 'Assessment Completed', 'Assessment Count',
        'All Assessment Scores', 'All Assessment Dates (ISO)',
        'Converted To',
        // Shipping appended at the END on purpose. Inserting mid-array would silently shift
        // every later value in whichever row builder missed the edit, and the three builders
        // are independent positional literals. Appending has no ordinal to get wrong, and a
        // builder that forgets these columns is caught by the length assertion below.
        'Ship Street', 'Ship City', 'Ship State', 'Ship ZIP', 'Ship Country',
        // Reach appended after shipping for the same reason: nothing earlier moves.
        'Reach', 'Reach CP', 'Camp',
        // Residential stay money, appended last for the same reason.
        'Stay Total', 'Stay Paid', 'Stay Balance Due',
      ];

      // Reach for every exported row. A failed check writes "Unknown"; it never stops the export.
      const exportReach = await ensureReach({
        enrollmentIds: all.map((e) => e.id),
        bookingIds: activeTab === 'active' ? bookings.map((b) => b.id) : [],
      });
      const reachCells = (r: Reach | null | undefined) =>
        !r || r.kind === 'unknown' ? ['Unknown', '', '']
          : r.kind === 'care_partner' ? ['Care Partner', r.cpName ?? '', campCsvCell(r)]
          : ['Organic', '', ''];

      // Shipping cells for a row, always exactly 5 wide.
      const shipCells = (a?: { street?: string; city?: string; state?: string; zipCode?: string; country?: string } | null) =>
        [a?.street ?? '', a?.city ?? '', a?.state ?? '', a?.zipCode ?? '', a?.country ?? ''];
      const noShipCells = ['', '', '', '', ''];
      // Residential stay cells, always exactly 3 wide (dollars). Blank for every other row.
      const noStayCells = ['', '', ''];
      const stayCells = (stay?: { totalCents: number; paidCents: number; balanceDueCents: number }) =>
        stay ? [stay.totalCents / 100, stay.paidCents / 100, stay.balanceDueCents / 100] : noStayCells;

      const rows: (string | number | null | undefined)[][] = [];
      for (const e of all) {
        if (hideTestData && isTestRow({
          name: e.userName, email: e.userEmail, phone: e.userPhone,
          amountCents: e.currencyPaid === 'inr' && e.amountPaidLocal ? e.amountPaidLocal : e.amountPaid,
          programSlug: e.programSlug,
        })) continue;
        const method = METHOD_DISPLAY[e.paymentGateway || 'stripe'];
        const amountCents = e.currencyPaid === 'inr' && e.amountPaidLocal ? e.amountPaidLocal : e.amountPaid;
        const currency = (e.currencyPaid || e.currency || '').toUpperCase();
        const sourceLabel = e.enrolledByAdmin ? 'Admin' : 'Self';
        const detailsCompleted = e.detailsCompleted === false ? 'No' : 'Yes';
        const assessments = exportAssessmentMap.get(e.userId) ?? [];
        const latest = assessments[0];
        const allScores = assessments.map((a) => a.score != null ? a.score.toFixed(4) : '').join(' | ');
        const allDates = assessments.map((a) => a.takenDate ? a.takenDate.toISOString() : '').join(' | ');
        const buyerRow = [
          'Buyer',
          e.userName ?? '',
          e.userEmail ?? '',
          e.userPhone ?? '',
          e.programSlug ?? '',
          isoDateTime(e.enrolledAt || e.createdAt),
          isoDate(e.scheduleStartDate),
          e.status ?? '',
          method?.label ?? (e.paymentGateway ?? ''),
          amountCents != null ? amountCents / 100 : '',
          currency,
          sourceLabel,
          detailsCompleted,
          latest && latest.score != null ? latest.score : '',
          latest ? isoDateTime(latest.takenDate) : '',
          assessments.length > 0 ? 'Yes' : '',
          assessments.length || '',
          allScores,
          allDates,
          '', // Converted To — N/A for enrollment row; we'd need cross-program lookup which isn't loaded here
          ...shipCells(e.shippingAddress),
          ...reachCells(exportReach.enrollments.get(e.id)),
          ...stayCells(e.stay),
        ];
        rows.push(buyerRow);

        // Partner row for 1+1 enrollments. Partner has no userId → no assessment columns.
        if (e.isPartnerEnrollment && e.partnerEnrollee) {
          rows.push([
            'Partner',
            e.partnerEnrollee.name ?? '',
            e.partnerEnrollee.email ?? '',
            e.partnerEnrollee.phone ?? '',
            e.programSlug ?? '',
            isoDateTime(e.enrolledAt || e.createdAt),
            isoDate(e.scheduleStartDate),
            e.status ?? '',
            '', // partner row has no payment method — buyer paid for both
            0,  // partner is a $0 enrollment (the 1+1 partner offer)
            currency,
            sourceLabel,
            detailsCompleted,
            '', '', '', '', '', '', '', // no assessment/conversion for partner (7 cols)
            // The partner's own address when it differs; when usePrimaryAddress is set the
            // backend has already copied the buyer's in, so this is populated either way.
            ...shipCells(e.partnerEnrollee.shippingAddress ?? e.shippingAddress),
            ...reachCells(exportReach.enrollments.get(e.id)),
            ...noStayCells, // the stay money is on the buyer's row
          ]);
        }
      }

      const partnerRowCount = rows.length - all.length;

      // Append booking rows so the CSV mirrors what's on screen in the Active tab.
      // Bookings have no payment_gateway/amountPaid in the enrollment sense — we map the
      // user-facing booking fields into the most appropriate columns.
      let bookingRowCount = 0;
      if (activeTab === 'active') {
        for (const b of bookings) {
          if (hideTestData && isTestRow({
            name: b.invitee?.name, email: b.invitee?.email, phone: b.invitee?.phone,
            amountCents: typeof b.finalPriceInCents === 'number' ? b.finalPriceInCents : (b.amountPaid ?? null),
            programSlug: b.programSlug,
          })) continue;
          const assessments = b.enrolledUserId ? (exportAssessmentMap.get(b.enrolledUserId) ?? []) : [];
          const latest = assessments[0];
          const allScores = assessments.map((a) => a.score != null ? a.score.toFixed(4) : '').join(' | ');
          const allDates = assessments.map((a) => a.takenDate ? a.takenDate.toISOString() : '').join(' | ');
          const amt = typeof b.finalPriceInCents === 'number' ? b.finalPriceInCents
                    : typeof b.amountPaid === 'number' ? b.amountPaid
                    : null;
          const convs = b.enrolledUserId ? (conversionMap.get(b.enrolledUserId) ?? []) : [];
          rows.push([
            'Booking',
            b.invitee?.name ?? '',
            b.invitee?.email ?? '',
            b.invitee?.phone ?? '',
            b.programSlug ?? 'session',
            isoDateTime(b.createdAt),
            isoDate(b.startTime),
            // Use enrollmentStatus when set; fall back to booking status
            b.enrollmentStatus || b.status || '',
            b.paymentStatus || '',
            amt != null ? amt / 100 : '',
            '', // currency — not tracked on bookings
            'Booking',
            '', // Details Completed N/A for bookings
            latest && latest.score != null ? latest.score : '',
            latest ? isoDateTime(latest.takenDate) : '',
            assessments.length > 0 ? 'Yes' : '',
            assessments.length || '',
            allScores,
            allDates,
            convs.map((s) => s.toUpperCase()).join(' | '),
            // Bookings have no shipping address — BookingInvitee is name/email/phone only.
            ...noShipCells,
            ...reachCells(exportReach.bookings.get(b.id)),
            ...noStayCells,
          ]);
          bookingRowCount += 1;
        }
      }

      // toCSV joins without checking width, so a builder that missed a column change would
      // corrupt the file silently. Fail loudly instead — this is the guard that makes adding
      // columns to three independent row builders safe.
      const badRow = rows.findIndex((r) => r.length !== headers.length);
      if (badRow !== -1) {
        console.error(
          `CSV column mismatch at row ${badRow}: ${rows[badRow].length} cells vs ${headers.length} headers`
        );
        toast.error('Export failed', 'The export is misconfigured — nothing was downloaded.');
        return;
      }

      const csv = toCSV(headers, rows);
      const scopeTag = exportScope === 'all' ? 'all' : activeTab;
      downloadCSV(`enrollments-${scopeTag}-${todayISO()}.csv`, csv);

      // 4. Audit log — staging + region-aware, metadata only (no PHI).
      if (db && user) {
        const collections = getRegionCollections(activeRegion);
        addDoc(fsCollection(db, collections.adminExports), {
          adminId: user.uid,
          adminEmail: user.email ?? '',
          action: 'enrollments_export',
          filters: { status: statusParam ?? 'all', paymentGateway: methodParam ?? 'all' },
          region: activeRegion,
          rowCount: rows.length,
          buyerRowCount: all.length,
          partnerRowCount,
          bookingRowCount,
          exportedAt: serverTimestamp(),
          userAgent: navigator.userAgent,
        }).catch((err) => console.error('admin export audit log failed', err));
      }

      toast.success('Export complete', `${rows.length} row(s) — ${all.length} buyer(s), ${partnerRowCount} partner(s), ${bookingRowCount} booking(s)`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Export failed';
      // If Firestore complains about a missing index, surface that.
      if (/index/i.test(message)) {
        toast.error('Export failed', 'Missing Firestore index for the assessment query. Deploy firestore.indexes.json and wait for the index to build.');
      } else {
        toast.error('Export failed', message);
      }
    } finally {
      setExporting(false);
      setExportProgress(null);
    }
  }, [exporting, exportScope, activeTab, filterMethod, fetchAssessmentsForUserIds, toast, user, activeRegion, bookings, conversionMap]);

  const formatAmount = (cents: number, currency?: string) => {
    const amount = cents / 100;
    return currency === 'inr' ? `₹${amount.toLocaleString('en-IN')}` : `$${amount.toFixed(2)}`;
  };

  /**
   * The "Ship to" cell, and whether this kit is actually going anywhere.
   *
   * `requiresShipping === undefined` counts as shipping: 4 legacy DYH enrolments predate the
   * flag, and a truthy-only test hides exactly the ones no automatic path can reach. Likewise
   * the address test is present-and-non-empty rather than `detailsCompleted === false`, because
   * equality never matches an ABSENT field and legacy docs have neither.
   */
  const shipInfo = (e: ProgramEnrollment) => {
    const ships = e.requiresShipping === true || e.requiresShipping === undefined;
    const addr = e.shippingAddress;
    const hasAddress = !!(addr?.street || '').trim();
    const queued = !!(e as ProgramEnrollment & { shipStationOrderId?: number }).shipStationOrderId;
    const tracking = (e.shipments || []).find((sh) => sh?.trackingNumber)?.trackingNumber;
    return {
      ships,
      hasAddress,
      // Compact for the cell; the full address goes in the title attribute. A full address
      // inline blows out a table that already scrolls horizontally.
      short: hasAddress ? [addr?.city, addr?.state].filter(Boolean).join(', ') || addr?.street || '—' : '',
      full: hasAddress
        ? [addr?.street, [addr?.city, addr?.state, addr?.zipCode].filter(Boolean).join(' '), addr?.country]
            .filter(Boolean)
            .join(', ')
        : '',
      needsAddress: ships && !hasAddress,
      notQueued: ships && hasAddress && !queued,
      tracking,
      queued,
    };
  };

  /** Convert any date-like field (ISO string, Date, or Firestore Timestamp shape) to a sort key. */
  const sortTime = (v: unknown): number => {
    const iso = isoDateTime(v as Parameters<typeof isoDateTime>[0]);
    return iso ? new Date(iso).getTime() : 0;
  };

  // A column heading that puts the table in order: the first click gives the natural order of
  // that column, the next click turns it round.
  const sortHeading = (key: EnrollmentSortKey, label: string, align: 'left' | 'right') => {
    const isActive = tableView.sortKey === key;
    const SortIcon = !isActive ? ArrowUpDown : tableView.sortDir === 'asc' ? ArrowUp : ArrowDown;
    return (
      <th
        aria-sort={isActive ? (tableView.sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
        className={`${align === 'right' ? 'text-right' : 'text-left'} px-4 py-3 font-medium text-gray-600 dark:text-gray-400`}
      >
        <button
          type="button"
          onClick={() => setTableView((view) => ({ ...view, ...nextEnrollmentSort(view, key) }))}
          title={`Sort by ${label.toLowerCase()}`}
          className={`inline-flex items-center gap-1 whitespace-nowrap hover:text-gray-900 dark:hover:text-gray-100 ${isActive ? 'text-gray-900 dark:text-gray-100' : ''}`}
        >
          {label}
          <SortIcon aria-hidden="true" className={`w-3.5 h-3.5 ${isActive ? '' : 'opacity-50'}`} />
        </button>
      </th>
    );
  };

  // The rows of the table (before the Reach filters): enrollments + bookings, program and date
  // range applied, in the chosen order. The table and the Reach summary both read this list.
  const buildTableRows = (items: ProgramEnrollment[]) => {
              // Merge enrollments + bookings into one chronologically-sorted list.
              // Each row carries a sortKey based on its createdAt; we render in date-desc order.
              type Item = { sortKey: number } & ({ kind: 'enrollment'; e: ProgramEnrollment } | { kind: 'booking'; b: Booking });
              // Skip programEnrollments with programSlug='kyh' — the matching booking row already
              // displays them (with more lifecycle info). Prevents duplicate display of the same guest.
              const enrollmentItems = items
                .filter((e) => activeTab !== 'active' || e.programSlug !== 'kyh')
                .filter((e) => !hideTestData || !isTestRow({
                  name: e.userName, email: e.userEmail, phone: e.userPhone,
                  amountCents: e.currencyPaid === 'inr' && e.amountPaidLocal ? e.amountPaidLocal : e.amountPaid,
                  programSlug: e.programSlug,
                }))
                .map<Item>((e) => ({ kind: 'enrollment', e, sortKey: sortTime(e.createdAt || e.enrolledAt) }));
              // Bookings are excluded while filtering for shipping problems. A KYH booking has
              // no shipping address concept at all, so it can never BE a shipping problem —
              // and leaving 51 of them in the list buries the 16 rows that need attention,
              // which is the whole point of the filter.
              const bookingItems = activeTab === 'active' && !shippingOnly
                ? bookings
                    .filter((b) => !hideTestData || !isTestRow({
                      name: b.invitee?.name, email: b.invitee?.email, phone: b.invitee?.phone,
                      amountCents: typeof b.finalPriceInCents === 'number' ? b.finalPriceInCents : (b.amountPaid ?? null),
                      programSlug: b.programSlug,
                    }))
                    .map<Item>((b) => ({ kind: 'booking', b, sortKey: sortTime(b.createdAt) }))
                : [];
              // What each row shows in the Program, Start Date, Amount and Date columns.
              const factsOf = (row: Item): EnrollmentRowFacts => row.kind === 'booking'
                ? {
                    program: row.b.programSlug || 'session',
                    startTime: sortTime(row.b.startTime),
                    amountCents: typeof row.b.finalPriceInCents === 'number' ? row.b.finalPriceInCents : typeof row.b.amountPaid === 'number' ? row.b.amountPaid : 0,
                    createdTime: row.sortKey,
                  }
                : {
                    program: row.e.programSlug,
                    startTime: sortTime(row.e.scheduleStartDate),
                    amountCents: (row.e.currencyPaid === 'inr' && row.e.amountPaidLocal ? row.e.amountPaidLocal : row.e.amountPaid) || 0,
                    createdTime: row.sortKey,
                  };
              // With nothing chosen this is the list as before: every row, newest first.
              const refined: Item[] = refineEnrollmentRows([...enrollmentItems, ...bookingItems], factsOf, tableView);
    return refined;
  };

  /** Reach of a table row for the summary and the Reach filters: null while it is still loading. */
  const reachOfRow = (row: ReturnType<typeof buildTableRows>[number]): Reach | 'failed' | null => {
    const state = row.kind === 'booking' ? getReach('booking', row.b.id) : getReach('enrollment', row.e.id);
    return state.status === 'ready' ? state.reach : state.status === 'failed' ? 'failed' : null;
  };

  // Rows and summary are rebuilt only when their inputs change, not on every Reach answer or keystroke elsewhere.
  const [rowsShown, setRowsShown] = useState(TABLE_ROW_STEP);
  const tableData = useMemo(() => {
    const refined = buildTableRows(enrollments);
    const merged = refined.filter((row) => matchesReachFilter(reachOfRow(row), reachFilter));
    const summary = summarizeReach(refined.map<ReachSummaryRow>((row) => row.kind === 'booking'
      ? {
          reach: reachOfRow(row),
          amountCents: typeof row.b.finalPriceInCents === 'number' ? row.b.finalPriceInCents : typeof row.b.amountPaid === 'number' ? row.b.amountPaid : 0,
        }
      : {
          reach: reachOfRow(row),
          amountCents: row.e.amountPaid || 0,
          currency: row.e.currencyPaid || row.e.currency,
          refunded: row.e.status === 'refunded',
        }));
    return { merged, summary };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enrollments, bookings, activeTab, hideTestData, shippingOnly, tableView, reachFilter, getReach]);
  // A new filter or tab starts from the first rows again.
  useEffect(() => { setRowsShown(TABLE_ROW_STEP); }, [activeTab, hideTestData, shippingOnly, tableView, reachFilter]);

  const renderTable = (_items: ProgramEnrollment[]) => {
    const { merged, summary } = tableData;
    const shownRows = merged.slice(0, rowsShown);
    return (
    <>
    <ReachSummaryBox summary={summary} from={tableView.from} to={tableView.to} status={bookingsLoadingMore || loadingMore || loading ? 'loading' : hasMore || (activeTab === 'active' && bookingsFailed) ? 'incomplete' : activeTab === 'active' && hasMoreBookings && bookingsRead >= BOOKINGS_CAP && !(tableView.from && bookings.length > 0 && sortTime(bookings[bookings.length - 1].createdAt) < new Date(`${tableView.from}T00:00:00`).getTime()) ? 'capped' : 'complete'} />
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
              <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Customer</th>
              {sortHeading('program', 'Program', 'left')}
              {sortHeading('start', 'Start Date', 'left')}
              <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Method</th>
              {sortHeading('amount', 'Amount', 'right')}
              <th
                className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400"
                title="Care Partner or Organic. Website checkouts and KYH bookings only — most sales are logged in the app and are not on this page."
              >
                Reach
              </th>
              <th className="text-center px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Assessment</th>
              {/* Inserted BEFORE the conditional Status column so both tab widths stay
                  consistent automatically. Must be mirrored at the same ordinal in all three
                  row variants (booking, buyer, partner). The empty state's colSpan below must
                  track the column count. */}
              <th className="text-left px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Ship to</th>
              {activeTab === 'active' && (
                <th className="text-center px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Status</th>
              )}
              {sortHeading('date', 'Date', 'left')}
              {activeTab === 'active' && (
                <th className="text-right px-4 py-3 font-medium text-gray-600 dark:text-gray-400">Actions</th>
              )}
            </tr>
          </thead>
          <tbody>
            {(() => {

              // The page-level empty state tests the RAW arrays, so it stays silent whenever the
              // server returned rows that a client-side filter then removed — leaving a bare
              // header above nothing, which reads as a broken page rather than an empty result.
              // Handled here instead, where the actual rendered count is known, so it holds for
              // every filter combination. This is the file's only colSpan; the count must track
              // the header (11 columns on Active, 9 on Pending).
              if (merged.length === 0) {
                return [(
                  <tr key="empty">
                    <td
                      colSpan={activeTab === 'active' ? 11 : 9}
                      className="px-4 py-12 text-center text-sm text-gray-500 dark:text-gray-400"
                    >
                      {/* Never claim "nothing needs attention" while a filter is hiding rows —
                          that is the same false reassurance this whole feature exists to end. */}
                      {shippingOnly && !hideTestData
                        ? 'Nothing needs attention — every paid enrolment that ships has an address and a queued kit.'
                        : shippingOnly
                          ? 'Nothing needs attention among real enrolments. Test data is hidden — untick “Hide test data” to include test records.'
                          : hideTestData
                            ? 'No rows match these filters. Test data is hidden — untick it to see everything.'
                            : 'No rows match these filters.'}
                    </td>
                  </tr>
                )];
              }

              return shownRows.flatMap((row) => {
                if (row.kind === 'booking') {
                  const b = row.b;
                  const assessment = b.enrolledUserId ? assessmentMap.get(b.enrolledUserId) : undefined;
                  const conversions = b.enrolledUserId ? conversionMap.get(b.enrolledUserId) : undefined;
                  const amt = typeof b.finalPriceInCents === 'number' ? b.finalPriceInCents
                            : typeof b.amountPaid === 'number' ? b.amountPaid
                            : 0;
                  const bookingStatusLabel =
                    b.enrollmentStatus === 'failed' ? 'Enroll failed' :
                    b.enrollmentStatus === 'pending' ? 'Auto-enrolling' :
                    b.status === 'pending_payment' ? 'Pending payment' :
                    b.status === 'confirmed' ? 'Booked' :
                    b.status || 'Booked';
                  const bookingStatusColor =
                    b.enrollmentStatus === 'failed' ? 'text-red-700 bg-red-50 dark:text-red-300 dark:bg-red-900/30' :
                    b.enrollmentStatus === 'pending' ? 'text-yellow-700 bg-yellow-50 dark:text-yellow-300 dark:bg-yellow-900/30' :
                    'text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-900/30';
                  return [
                    <tr key={`booking-${b.id}`} className="border-b border-gray-100 dark:border-gray-800 bg-blue-50/20 dark:bg-blue-900/10 hover:bg-blue-50/40 dark:hover:bg-blue-900/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="font-medium text-gray-900 dark:text-gray-100">{b.invitee?.name || '—'}</div>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-blue-700 bg-blue-100 dark:text-blue-200 dark:bg-blue-900/40">
                            <Calendar className="w-3 h-3" />
                            Booking
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">{b.invitee?.email}</div>
                        {b.invitee?.phone && (
                          <div className="text-[10px] text-gray-400 dark:text-gray-500">{b.invitee.phone}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                        <div className="flex flex-col gap-1">
                          <span>{b.programSlug || 'session'}</span>
                          {conversions && conversions.length > 0 && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-fuchsia-700 bg-fuchsia-50 dark:text-fuchsia-300 dark:bg-fuchsia-900/30 self-start" title={`Converted: this user later enrolled in ${conversions.join(', ').toUpperCase()}`}>
                              → {conversions.map((s) => s.toUpperCase()).join(', ')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400 text-xs whitespace-nowrap">
                        {isoDate(b.startTime) || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-gray-400 dark:text-gray-500">{b.paymentStatus || '—'}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900 dark:text-gray-100">
                        {amt > 0 ? formatAmount(amt) : <span className="text-xs text-gray-400">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <ReachCell state={getReach('booking', b.id)} />
                      </td>
                      <td className="px-4 py-3">
                        {assessment && assessment.length > 0 ? (
                          <div className="flex flex-col gap-0.5">
                            {assessment.slice(0, 4).map((a, i) => (
                              <span
                                key={i}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${i === 0 ? 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-900/30' : 'text-emerald-600/80 bg-emerald-50/60 dark:text-emerald-400/80 dark:bg-emerald-900/20'}`}
                                title={a.takenDate ? `Taken ${a.takenDate.toLocaleString()}` : undefined}
                              >
                                <Heart className="w-3 h-3 flex-shrink-0" />
                                <span className="tabular-nums">{a.score != null ? a.score.toFixed(2) : '—'}</span>
                                {a.takenDate && (
                                  <span className="text-emerald-500/70 dark:text-emerald-500/60 text-[10px] ml-0.5">
                                    {a.takenDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                  </span>
                                )}
                              </span>
                            ))}
                            {assessment.length > 4 && (
                              <span className="text-[10px] text-gray-500 dark:text-gray-400 pl-1">+{assessment.length - 4} more</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                        )}
                      </td>
                      {/* Bookings carry no address — BookingInvitee is name/email/phone only. */}
                      <td className="px-4 py-3 text-xs text-gray-400 dark:text-gray-500">—</td>
                      {activeTab === 'active' && (
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${bookingStatusColor}`}>{bookingStatusLabel}</span>
                        </td>
                      )}
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400 text-xs">
                        {formatDate(b.createdAt)}
                      </td>
                      {activeTab === 'active' && <td className="px-4 py-3 text-right" />}
                    </tr>
                  ];
                }

                const e = row.e;
              const method = METHOD_DISPLAY[e.paymentGateway || 'stripe'];
              const MethodIcon = method?.icon || CreditCard;
              const status = STATUS_DISPLAY[e.status] || STATUS_DISPLAY.active;
              const StatusIcon = status.icon;
              const assessment = assessmentMap.get(e.userId);
              const buyerAmount = e.currencyPaid === 'inr' && e.amountPaidLocal ? e.amountPaidLocal : e.amountPaid;
              const buyerName = e.userName || e.userEmail || '—';

              const rows: React.ReactNode[] = [];

              // Buyer row.
              const displayName = (e as ProgramEnrollment & { displayName?: string }).displayName || e.userName || '';
              const awaitingCapture = (e as ProgramEnrollment & { awaitingCapture?: boolean }).awaitingCapture === true;
              const isEditingName = editingId === e.id && editingField === 'displayName';
              const isEditingStart = editingId === e.id && editingField === 'scheduleStartDate';
              rows.push(
                <tr key={`${e.id}-buyer`} className={`border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/30 transition-colors ${awaitingCapture ? 'bg-orange-50/30 dark:bg-orange-900/10' : ''}`}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {isEditingName ? (
                        <>
                          <input
                            autoFocus
                            value={editingValue}
                            onChange={(ev) => setEditingValue(ev.target.value)}
                            onKeyDown={(ev) => { if (ev.key === 'Enter') commitEdit(); if (ev.key === 'Escape') cancelEdit(); }}
                            disabled={savingEdit}
                            placeholder={e.userName || 'Display name'}
                            className="px-2 py-1 text-sm border border-primary-400 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-primary-500"
                          />
                          <button onClick={commitEdit} disabled={savingEdit} className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded">
                            {savingEdit ? <Loader className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                          </button>
                          <button onClick={cancelEdit} disabled={savingEdit} className="p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
                            <X className="w-3 h-3" />
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="font-medium text-gray-900 dark:text-gray-100">{displayName || '—'}</div>
                          {!isReadOnly && (
                            <button
                              onClick={() => startEdit(e.id, 'displayName', displayName)}
                              className="opacity-0 group-hover:opacity-100 hover:opacity-100 p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                              title="Edit display name"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          )}
                          {e.isPartnerEnrollment && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-900/30">
                              Buyer
                            </span>
                          )}
                          {awaitingCapture && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-orange-700 bg-orange-100 dark:text-orange-200 dark:bg-orange-900/40">
                              <AlertTriangle className="w-3 h-3" />
                              Awaiting capture
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">{e.userEmail}</div>
                    {(e as ProgramEnrollment & { displayName?: string }).displayName && e.userName && (e as ProgramEnrollment & { displayName?: string }).displayName !== e.userName && (
                      <div className="text-[10px] text-gray-400 dark:text-gray-500">Stripe: {e.userName}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{e.programSlug}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400 text-xs whitespace-nowrap">
                    {isEditingStart ? (
                      <div className="flex items-center gap-1">
                        <input
                          autoFocus
                          type="date"
                          value={editingValue}
                          onChange={(ev) => setEditingValue(ev.target.value)}
                          onKeyDown={(ev) => { if (ev.key === 'Enter') commitEdit(); if (ev.key === 'Escape') cancelEdit(); }}
                          disabled={savingEdit}
                          className="px-2 py-1 text-xs border border-primary-400 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                        />
                        <button onClick={commitEdit} disabled={savingEdit} className="p-0.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded">
                          {savingEdit ? <Loader className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                        </button>
                        <button onClick={cancelEdit} disabled={savingEdit} className="p-0.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => !isReadOnly && startEdit(e.id, 'scheduleStartDate', typeof e.scheduleStartDate === 'string' ? e.scheduleStartDate.slice(0, 10) : '')}
                        disabled={isReadOnly}
                        className={`text-left ${isReadOnly ? '' : 'hover:text-primary-600 dark:hover:text-primary-400 cursor-pointer'}`}
                        title={isReadOnly ? '' : 'Click to edit'}
                      >
                        {formatStartDate(e.scheduleStartDate)}
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium ${method?.color || ''}`}>
                      <MethodIcon className="w-3.5 h-3.5" />
                      {method?.label || e.paymentGateway || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-gray-900 dark:text-gray-100">
                    {formatAmount(buyerAmount, e.currencyPaid || e.currency)}
                    {e.stay && (
                      <div className="mt-1 space-y-0.5 text-xs font-normal text-gray-600 dark:text-gray-400">
                        <div>Total {formatAmount(e.stay.totalCents)}</div>
                        <div>Paid {formatAmount(e.stay.paidCents)}</div>
                        <div className={e.stay.balanceDueCents > 0 ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}>
                          {e.stay.balanceDueCents > 0 ? `Owed ${formatAmount(e.stay.balanceDueCents)}` : 'Paid in full'}
                        </div>
                        {e.stay.occupancy === 'pair' && !e.partnerEnrollee && (
                          <div className="inline-block rounded bg-red-50 px-1.5 py-0.5 font-medium text-red-700 dark:bg-red-900/20 dark:text-red-400">
                            Second guest missing
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <ReachCell
                      state={getReach('enrollment', e.id)}
                      isAdmin={e.enrolledByAdmin === true && e.enrolledByAssociate !== true}
                    />
                  </td>
                  <td className="px-4 py-3">
                    {assessment && assessment.length > 0 ? (
                      <div className="flex flex-col gap-0.5">
                        {assessment.slice(0, 4).map((a, i) => (
                          <span
                            key={i}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium ${i === 0 ? 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-900/30' : 'text-emerald-600/80 bg-emerald-50/60 dark:text-emerald-400/80 dark:bg-emerald-900/20'}`}
                            title={a.takenDate ? `Taken ${a.takenDate.toLocaleString()}` : undefined}
                          >
                            <Heart className="w-3 h-3 flex-shrink-0" />
                            <span className="tabular-nums">{a.score != null ? a.score.toFixed(2) : '—'}</span>
                            {a.takenDate && (
                              <span className="text-emerald-500/70 dark:text-emerald-500/60 text-[10px] ml-0.5">
                                {a.takenDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                              </span>
                            )}
                          </span>
                        ))}
                        {assessment.length > 4 && (
                          <span className="text-[10px] text-gray-500 dark:text-gray-400 pl-1">
                            +{assessment.length - 4} more
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <ShipCell enrollment={e} info={shipInfo(e)} onPushed={fetchEnrollments} />
                  </td>
                  {activeTab === 'active' && (
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${status.color}`}>
                        <StatusIcon className="w-3 h-3" />
                        {status.label}
                      </span>
                    </td>
                  )}
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400 text-xs">
                    {formatDate(e.enrolledAt || e.createdAt)}
                  </td>
                  {activeTab === 'active' && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {awaitingCapture && !isReadOnly && (
                          <>
                            <button
                              onClick={() => handleCapture(e)}
                              disabled={capturingId === e.id}
                              className="text-xs text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 font-medium disabled:opacity-50"
                            >
                              {capturingId === e.id ? <Loader className="w-3.5 h-3.5 animate-spin inline" /> : 'Capture'}
                            </button>
                            <button
                              onClick={() => handleVoid(e)}
                              disabled={capturingId === e.id}
                              className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 font-medium disabled:opacity-50"
                            >
                              Void
                            </button>
                          </>
                        )}
                        {e.stay && e.stay.balanceDueCents > 0 && e.status === 'active' && !awaitingCapture && !isReadOnly && (
                          balanceRowId === e.id ? (
                            <span className="inline-flex items-center gap-1.5 text-xs">
                              {collectingId === e.id ? (
                                <Loader className="w-3.5 h-3.5 animate-spin inline" />
                              ) : (
                                <>
                                  <span className="text-gray-500 dark:text-gray-400">Paid by</span>
                                  {(['cash', 'card', 'zelle'] as const).map((method) => (
                                    <button
                                      key={method}
                                      onClick={() => handleCollectBalance(e, method)}
                                      className="rounded border border-emerald-600 px-1.5 py-0.5 font-medium capitalize text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/20"
                                    >
                                      {method}
                                    </button>
                                  ))}
                                  <button
                                    onClick={() => setBalanceRowId(null)}
                                    className="font-medium text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
                                  >
                                    Cancel
                                  </button>
                                </>
                              )}
                            </span>
                          ) : (
                            <button
                              onClick={() => setBalanceRowId(e.id)}
                              className="text-xs text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 font-medium"
                            >
                              Mark balance paid
                            </button>
                          )
                        )}
                        {e.enrolledByAdmin && e.status === 'active' && !awaitingCapture && !isReadOnly && (
                          <button
                            onClick={() => handleRefund(e)}
                            disabled={refundingId === e.id}
                            className="text-xs text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 font-medium disabled:opacity-50"
                          >
                            {refundingId === e.id ? <Loader className="w-3.5 h-3.5 animate-spin inline" /> : 'Refund'}
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );

              // Partner row — only for 1+1 enrollments. $0 amount (the buyer paid for both).
              if (e.isPartnerEnrollment && e.partnerEnrollee) {
                rows.push(
                  <tr key={`${e.id}-partner`} className="border-b border-gray-100 dark:border-gray-800 bg-purple-50/30 dark:bg-purple-900/10 hover:bg-purple-50/60 dark:hover:bg-purple-900/20 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="font-medium text-gray-900 dark:text-gray-100">{e.partnerEnrollee.name || '—'}</div>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide text-purple-700 bg-purple-100 dark:text-purple-200 dark:bg-purple-900/40">
                          <Users className="w-3 h-3" />
                          Partner
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">{e.partnerEnrollee.email}</div>
                      <div className="text-[10px] text-purple-600 dark:text-purple-400 mt-0.5">via {buyerName}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{e.programSlug}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400 text-xs whitespace-nowrap">
                      {formatStartDate(e.scheduleStartDate)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    </td>
                    <td className="px-4 py-3 text-right text-gray-500 dark:text-gray-400 text-xs">
                      {formatAmount(0, e.currencyPaid || e.currency)}
                    </td>
                    <td className="px-4 py-3">
                      <ReachCell state={getReach('enrollment', e.id)} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    </td>
                    {/* The companion's kit. When usePrimaryAddress is set the backend copied
                        the buyer's address in, so this is populated either way. */}
                    <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-400">
                      {(() => {
                        const pa = e.partnerEnrollee?.shippingAddress ?? e.shippingAddress;
                        const line = [pa?.city, pa?.state].filter(Boolean).join(', ');
                        if (!pa?.street) return <span className="text-gray-400 dark:text-gray-500">—</span>;
                        return (
                          <span title={[pa.street, [pa.city, pa.state, pa.zipCode].filter(Boolean).join(' '), pa.country].filter(Boolean).join(', ')}>
                            {line || pa.street}
                          </span>
                        );
                      })()}
                    </td>
                    {activeTab === 'active' && (
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium ${status.color}`}>
                          <StatusIcon className="w-3 h-3" />
                          {status.label}
                        </span>
                      </td>
                    )}
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-400 text-xs">
                      {formatDate(e.enrolledAt || e.createdAt)}
                    </td>
                    {activeTab === 'active' && <td className="px-4 py-3 text-right" />}
                  </tr>
                );
              }

              return rows;
              });
            })()}
          </tbody>
        </table>
      </div>

      {merged.length > rowsShown && (
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 text-center">
          <button
            onClick={() => setRowsShown((n) => n + TABLE_ROW_STEP)}
            className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-800 font-medium"
          >
            Show more (showing {rowsShown} of {merged.length})
          </button>
        </div>
      )}
      {hasMore && (
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 text-center">
          <button
            onClick={() => fetchEnrollments(true)}
            disabled={loadingMore}
            className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-800 font-medium disabled:opacity-50"
          >
            {loadingMore ? <Loader className="w-4 h-4 animate-spin inline" /> : 'Load more enrollments'}
          </button>
        </div>
      )}
      {activeTab === 'active' && hasMoreBookings && (
        <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 text-center bg-blue-50/30 dark:bg-blue-900/10">
          <button
            onClick={() => {
              fetchBookings(true);
            }}
            className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 font-medium"
          >
            Load more bookings (currently {bookings.length} shown)
          </button>
        </div>
      )}
    </div>
    </>
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg">
            <GraduationCap className="w-5 h-5 text-primary-600 dark:text-primary-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Enrollments</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Program enrollments across payment methods</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Export scope: tab (active/pending) or all (all statuses incl. refunded/expired/cancelled). */}
          <div className="relative">
            <select
              value={exportScope}
              onChange={(e) => setExportScope(e.target.value as 'tab' | 'all')}
              disabled={exporting}
              className="appearance-none rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-3 pr-8 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50"
              title="Choose whether export respects the current status tab or includes every status"
            >
              <option value="tab">Export: current tab</option>
              <option value="all">Export: all statuses</option>
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exporting ? (
              <>
                <Loader className="w-4 h-4 animate-spin" />
                {exportProgress ? `Exporting… ${exportProgress.loaded}` : 'Exporting…'}
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                Export CSV
              </>
            )}
          </button>
          <button
            onClick={() => { setShowBackfillModal(true); setBackfillRun(null); }}
            disabled={isReadOnly}
            title="Find users in the users collection who paid but don't have an enrollment doc"
            className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            <Database className="w-4 h-4" />
            Backfill
          </button>
          <button
            onClick={() => { setShowTypoModal(true); setTypoRun(null); }}
            disabled={isReadOnly}
            title="Scan enrollments + leads for known email typos"
            className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            <Wrench className="w-4 h-4" />
            Fix Typos
          </button>
          <button
            onClick={() => navigate('/admin/enrollments/new')}
            disabled={isReadOnly}
            title={isReadOnly ? 'Switch to a specific region to create enrollments' : undefined}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            New Enrollment
          </button>
        </div>
      </div>

      {/* Backfill modal */}
      {showBackfillModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowBackfillModal(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col" onClick={(ev) => ev.stopPropagation()}>
            <div className="p-5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-primary-600" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Backfill missing enrollments</h2>
              </div>
              <button onClick={() => setShowBackfillModal(false)} className="p-1 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 overflow-y-auto text-sm text-gray-700 dark:text-gray-300">
              <p>Scans the <code>users</code> collection for users with <code>programs.&#123;dyh,tyh,syh,kyh&#125;.purchased == true</code> who have <strong>no matching</strong> enrollment doc in <code>lifeline_program_enrollments</code>. These are typically historical buyers from before the standard checkout flow existed.</p>
              <p className="mt-2 text-xs text-gray-500">Dry-run by default — preview the changes before applying.</p>
              <div className="mt-4 flex items-center gap-2">
                <button onClick={() => runBackfill(false)} disabled={backfillBusy} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">
                  {backfillBusy ? <Loader className="w-4 h-4 animate-spin inline" /> : 'Run dry-run'}
                </button>
                {backfillRun && backfillRun.dryRun && backfillRun.wouldCreate > 0 && (
                  <button onClick={() => runBackfill(true)} disabled={backfillBusy} className="px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50">
                    {backfillBusy ? <Loader className="w-4 h-4 animate-spin inline" /> : `Apply (create ${backfillRun.wouldCreate})`}
                  </button>
                )}
              </div>
              {backfillRun && (
                <div className="mt-4 p-3 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs">
                  <div>Scanned <strong>{backfillRun.scannedUsers}</strong> users · Slugs: {backfillRun.slugs.join(', ')}</div>
                  <div>{backfillRun.dryRun ? `Would create ${backfillRun.wouldCreate}` : `Created ${backfillRun.created}`}</div>
                  {backfillRun.details && backfillRun.details.length > 0 && (
                    <ul className="mt-2 space-y-1 max-h-48 overflow-y-auto">
                      {backfillRun.details.slice(0, 50).map((d, i) => (
                        <li key={i} className="font-mono text-[11px]">
                          {d.action === 'would_create' || d.action === 'created' ? '➕ ' : '— '}
                          {d.programSlug} · {d.email} {d.purchaseDate ? `· ${d.purchaseDate}` : ''}
                        </li>
                      ))}
                      {backfillRun.details.length > 50 && <li className="text-gray-400">+{backfillRun.details.length - 50} more</li>}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Typo fix modal */}
      {showTypoModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowTypoModal(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden flex flex-col" onClick={(ev) => ev.stopPropagation()}>
            <div className="p-5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-primary-600" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Fix email typos</h2>
              </div>
              <button onClick={() => setShowTypoModal(false)} className="p-1 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 overflow-y-auto text-sm text-gray-700 dark:text-gray-300">
              <p>Scans <code>lifeline_program_enrollments</code> + <code>lifeline_leads</code> for known email typos (yahho→yahoo, lgmail→gmail, .com.com→.com, etc.). Conservative — only fixes patterns we're highly confident about.</p>
              <div className="mt-4 flex items-center gap-2">
                <button onClick={() => runTypoFix(false)} disabled={typoBusy} className="px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50">
                  {typoBusy ? <Loader className="w-4 h-4 animate-spin inline" /> : 'Run dry-run'}
                </button>
                {typoRun && typoRun.dryRun && typoRun.count > 0 && (
                  <button onClick={() => runTypoFix(true)} disabled={typoBusy} className="px-3 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50">
                    {typoBusy ? <Loader className="w-4 h-4 animate-spin inline" /> : `Apply (${typoRun.count} fixes)`}
                  </button>
                )}
              </div>
              {typoRun && (
                <div className="mt-4 p-3 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs">
                  <div>{typoRun.dryRun ? `Would fix ${typoRun.count}` : `Fixed ${typoRun.count}`} email(s)</div>
                  {typoRun.hits && typoRun.hits.length > 0 && (
                    <ul className="mt-2 space-y-1 max-h-48 overflow-y-auto">
                      {typoRun.hits.map((h, i) => (
                        <li key={i} className="font-mono text-[11px]">
                          [{h.collection}] {h.from} → {h.to} <span className="text-gray-400">({h.reason})</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── Stats section ─────────────────────────────────────────────────── */}
      <div className="mb-6 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
        {/* Stats filters row */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
            {([['today', 'Today'], ['7d', '7d'], ['30d', '30d'], ['90d', '90d'], ['year', 'Year'], ['all', 'All time'], ['custom', 'Custom']] as Array<[RangePreset, string]>).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setStatsPreset(key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${statsPreset === key
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {statsPreset === 'custom' && (
            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
              <input type="date" value={statsStart} onChange={(ev) => setStatsStart(ev.target.value)} className="px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100" />
              <span>→</span>
              <input type="date" value={statsEnd} onChange={(ev) => setStatsEnd(ev.target.value)} className="px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100" />
            </div>
          )}
          <div className="relative">
            <select
              value={statsCpId}
              onChange={(ev) => setStatsCpId(ev.target.value)}
              disabled={statsLoading}
              className="appearance-none rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-3 pr-8 py-1.5 text-xs focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-50"
            >
              <option value="all">All CPs</option>
              {cpProfiles.map((cp) => (
                <option key={cp.id} value={cp.id}>{cp.name}{cp.isDev ? ' (dev)' : ''}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
          </div>
          {statsLoading && (
            <Loader className="w-4 h-4 animate-spin text-primary-600" />
          )}
        </div>

        {/* Paid enrolments whose kit never got queued. Shown only when there are some, so a
            clean day is silent — and stated in plain words, because "detailsCompleted: false"
            told nobody anything for five months. */}
        {shippingCount !== null && shippingCount > 0 && !shippingOnly && (
          <button
            type="button"
            onClick={() => setShippingOnly(true)}
            className="w-full text-left rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 p-4 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-amber-800 dark:text-amber-300">
                  {shippingCount} paid enrolment{shippingCount === 1 ? '' : 's'} {shippingCount === 1 ? 'has' : 'have'} no kit on the way
                </div>
                <p className="text-sm text-amber-700 dark:text-amber-400 mt-0.5">
                  Either we never collected a shipping address, or we have one and it was never
                  sent to ShipStation. Show them to see which, and what to do about each.
                </p>
              </div>
            </div>
          </button>
        )}

        {/* Stats cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* DYH Revenue */}
          <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/40 dark:bg-gray-800/40 p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                DYH Revenue
              </div>
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">
              {statsError ? '—' : statsLoading && !stats ? <span className="inline-block w-20 h-7 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" /> : `$${(stats?.dyhRevenue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1" title={statsCpId !== 'all' ? 'Includes self-enrolled DYH users who first booked KYH with this CP' : undefined}>
              {stats ? `${stats.dyhCount} enrollment${stats.dyhCount === 1 ? '' : 's'} · USD only` : ''}
              {stats && stats.dyhInrExcluded > 0 ? ` · ${stats.dyhInrExcluded} INR excluded` : ''}
            </div>
          </div>

          {/* KYH Revenue */}
          <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/40 dark:bg-gray-800/40 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              KYH Revenue
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">
              {statsError ? '—' : statsLoading && !stats ? <span className="inline-block w-20 h-7 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" /> : `$${(stats?.kyhRevenue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
              {stats ? `${stats.kyhCount} booking${stats.kyhCount === 1 ? '' : 's'}` : ''}
            </div>
          </div>

          {/* Conversions */}
          <div className="rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50/40 dark:bg-gray-800/40 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">
              <ArrowRightCircle className="w-3.5 h-3.5 text-fuchsia-600" />
              KYH → DYH
            </div>
            <div className="text-2xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">
              {statsError ? '—' : statsLoading && !stats ? <span className="inline-block w-20 h-7 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" /> : (stats?.conversions ?? 0)}
              <span className="ml-2 text-base font-normal text-gray-500 dark:text-gray-400">
                {stats && stats.conversionRate !== null ? `· ${(stats.conversionRate * 100).toFixed(1)}% rate` : stats ? '· — rate' : ''}
              </span>
            </div>
            <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1">
              {stats ? `of ${stats.kyhCount > 0 ? stats.kyhCount : 0} KYH guest${stats.kyhCount === 1 ? '' : 's'} in range` : ''}
            </div>
          </div>
        </div>

        {/* Caveat row */}
        <div className="mt-3 text-[10px] text-gray-400 dark:text-gray-500 flex items-center justify-between">
          <span>Stats span all statuses · independent of Active/Pending tab below</span>
          {stats && stats.reachUnchecked > 0 && (
            <span className="text-amber-600 dark:text-amber-400">⚠ {stats.reachUnchecked} rows couldn't be checked for this CP — reload to retry</span>
          )}
          {stats?.scanCapHit && (
            <span className="text-amber-600 dark:text-amber-400">⚠ 1500+ rows scanned — narrow the range for guaranteed accuracy</span>
          )}
          {statsError && (
            <span className="text-red-600 dark:text-red-400">⚠ {statsError}</span>
          )}
        </div>
      </div>

      {/* Filters row */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <Filter className="w-4 h-4 text-gray-400" />
          <div className="relative">
            <select
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value)}
              className="appearance-none rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-3 pr-8 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              {PAYMENT_METHOD_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
          <div className="relative">
            <select
              aria-label="Program"
              value={tableView.program}
              onChange={(e) => setTableView((view) => ({ ...view, program: e.target.value }))}
              className="appearance-none rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-3 pr-8 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">All Programs</option>
              {programOptions.map((program) => (
                <option key={program} value={program}>{program}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
          {([
            ['Care Partner', 'All Care Partners', reachFilter.cpId, (v: string) => setReachFilter((f) => ({ ...f, cpId: v })), reachOptions.cps.map((c) => [c.id, c.label])],
            ['Camp', 'All camps', reachFilter.camp, (v: string) => setReachFilter((f) => ({ ...f, camp: v })), reachOptions.camps.map((c) => [c.key, c.label])],
            ['Reach', 'Organic / CP', reachFilter.kind, (v: string) => setReachFilter((f) => ({ ...f, kind: v as ReachFilter['kind'] })),
              [['care_partner', 'Care Partner'], ['organic', 'Organic'], ['unknown', 'Unknown']]],
          ] as Array<[string, string, string, (v: string) => void, string[][]]>).map(([label, allLabel, value, onChange, options]) => (
            <div key={label} className="relative">
              <select
                aria-label={label}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="appearance-none max-w-[14rem] rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 pl-3 pr-8 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="">{allLabel}</option>
                {options.map(([id, text]) => (
                  <option key={id} value={id}>{text}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          ))}
          <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
            From
            <input
              type="date"
              value={tableView.from}
              max={tableView.to || undefined}
              onChange={(e) => setTableView((view) => ({ ...view, from: e.target.value }))}
              className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 py-1.5 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
            To
            <input
              type="date"
              value={tableView.to}
              min={tableView.from || undefined}
              onChange={(e) => setTableView((view) => ({ ...view, to: e.target.value }))}
              className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-2 py-1.5 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </label>
          {isTableRefined && (
            <button
              type="button"
              onClick={() => { setTableView(DEFAULT_ENROLLMENT_VIEW); setReachFilter(NO_REACH_FILTER); }}
              className="text-xs font-medium text-primary-600 dark:text-primary-400 hover:underline"
            >
              Clear
            </button>
          )}
          <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideTestData}
              onChange={(e) => setHideTestData(e.target.checked)}
              className="rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-primary-500"
            />
            Hide test data
          </label>
          <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={shippingOnly}
              onChange={(e) => setShippingOnly(e.target.checked)}
              className="rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-primary-500"
            />
            Shipping needs attention
          </label>
        </div>

        {/* Status tabs — subtle, right-aligned */}
        <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
          <button
            onClick={() => setActiveTab('active')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === 'active'
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <CheckCircle className="w-3 h-3 inline mr-1" />
            Active
          </button>
          <button
            onClick={() => setActiveTab('pending')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeTab === 'pending'
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <Clock className="w-3 h-3 inline mr-1" />
            Pending
          </button>
        </div>
      </div>

      {/* A program, a date range or an order must not look complete while rows are still missing. */}
      {isTableRefined && hasMore && !loading && (
        <p role="status" className="mb-2 text-xs text-amber-700 dark:text-amber-400">
          {loadingMore
            ? 'Loading the rest of the enrollments…'
            : 'Not every enrollment is loaded. The filter and the order cover the loaded rows only. Use “Load more enrollments” under the table.'}
        </p>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader className="w-6 h-6 animate-spin text-primary-600" />
        </div>
      ) : (enrollments.length === 0 && bookings.length === 0) ? (
        <div className="text-center py-16 text-gray-500 dark:text-gray-400">
          <GraduationCap className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">
            {shippingOnly
              ? 'Nothing needs attention — every paid enrolment that ships has an address and a queued kit.'
              : activeTab === 'pending'
                ? 'No pending enrollments'
                : 'No enrollments or bookings found'}
          </p>
        </div>
      ) : (
        renderTable(enrollments)
      )}
    </div>
  );
}
