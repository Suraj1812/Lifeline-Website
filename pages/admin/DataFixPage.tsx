import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, Wrench } from "lucide-react";
import { dataFixApi } from "@/services/dataFixApi";
import type { Customer360Response, C360Enrollment, C360Lead, C360Booking } from "@/types/dataFix";
import { useToast } from "@/contexts/ToastContext";
import Customer360View from "@/components/admin/datafix/Customer360View";
import ReassignCpDialog from "@/components/admin/datafix/ReassignCpDialog";
import EditEnrollmentDialog from "@/components/admin/datafix/EditEnrollmentDialog";
import CancelBookingDialog from "@/components/admin/datafix/CancelBookingDialog";
import DeleteLeadDialog from "@/components/admin/datafix/DeleteLeadDialog";
import AuditTrailPanel from "@/components/admin/datafix/AuditTrailPanel";

type Dialog =
  | { kind: "reassign" }
  | { kind: "edit"; enrollment: C360Enrollment }
  | { kind: "cancelBooking"; booking: C360Booking }
  | { kind: "deleteLead"; lead: C360Lead }
  | null;

export default function DataFixPage() {
  const { error } = useToast();
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [searched, setSearched] = useState("");
  const [data, setData] = useState<Customer360Response | null>(null);
  const [loading, setLoading] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [auditRefresh, setAuditRefresh] = useState(0);
  const autoSearched = useRef(false);

  // Arriving from a Status-page drill (?q=email) → search immediately.
  useEffect(() => {
    const q = searchParams.get("q");
    if (q && !autoSearched.current) {
      autoSearched.current = true;
      setQuery(q);
      void search(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const search = async (q: string) => {
    const term = q.trim();
    if (term.length < 4) {
      error("Enter an email or phone", "At least 4 characters.");
      return;
    }
    setLoading(true);
    try {
      const result = await dataFixApi.customer360(term);
      setData(result);
      setSearched(term);
    } catch (err: unknown) {
      setData(null);
      error("Search failed", err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const refetch = async () => {
    setDialog(null);
    setAuditRefresh((n) => n + 1);
    if (searched) {
      try {
        setData(await dataFixApi.customer360(searched));
      } catch {
        // person may have been deleted entirely — clear the view
        setData(null);
      }
    }
  };

  const auditTargets = useMemo(() => {
    if (!data) return [];
    const targets: string[] = [];
    if (data.appUser) targets.push(data.appUser.uid);
    data.leads.forEach((l) => targets.push(l.id));
    data.enrollments.forEach((e) => targets.push(e.id));
    return targets.slice(0, 10);
  }, [data]);

  const hasResults = data && (data.appUser || data.leads.length > 0 || data.enrollments.length > 0 || data.bookings.length > 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-brand-text dark:text-dark-text flex items-center gap-2">
          <Wrench className="w-5 h-5" /> Data Fix — Customer 360
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Search a person, see their complete picture across the app and CRM, and correct the data with safe,
          audited cascades. Super-admin only.
        </p>
      </div>

      <form
        className="flex gap-2 max-w-xl"
        onSubmit={(e) => { e.preventDefault(); void search(query); }}
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bgSecondary text-sm text-brand-text dark:text-dark-text focus:outline-none focus:ring-2 focus:ring-brand-primary/40"
            placeholder="Email or phone (e.g. jane@gmail.com or +1 555 123 4567)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-lg bg-brand-primary text-white text-sm font-medium hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {data && !hasResults && (
        <div className="text-sm text-gray-400 py-8 text-center">No records found for “{data.query}”.</div>
      )}

      {hasResults && data && (
        <>
          <Customer360View
            data={data}
            onReassignCp={() => setDialog({ kind: "reassign" })}
            onEditEnrollment={(enrollment) => setDialog({ kind: "edit", enrollment })}
            onCancelBooking={(booking) => setDialog({ kind: "cancelBooking", booking })}
            onDeleteLead={(lead) => setDialog({ kind: "deleteLead", lead })}
          />
          <AuditTrailPanel targets={auditTargets} refreshKey={auditRefresh} />
          <p className="text-[11px] text-gray-400 max-w-3xl">{data.defaultCpNote}</p>
        </>
      )}

      {dialog?.kind === "reassign" && data?.appUser && (
        <ReassignCpDialog data={data} onClose={() => setDialog(null)} onDone={() => void refetch()} />
      )}
      {dialog?.kind === "edit" && data && (
        <EditEnrollmentDialog
          enrollment={dialog.enrollment}
          pointedAtByLead={data.leads.some((l) => l.enrollmentId === dialog.enrollment.id)}
          onClose={() => setDialog(null)}
          onDone={() => void refetch()}
        />
      )}
      {dialog?.kind === "cancelBooking" && (
        <CancelBookingDialog booking={dialog.booking} onClose={() => setDialog(null)} onDone={() => void refetch()} />
      )}
      {dialog?.kind === "deleteLead" && (
        <DeleteLeadDialog lead={dialog.lead} onClose={() => setDialog(null)} onDone={() => void refetch()} />
      )}
    </div>
  );
}
