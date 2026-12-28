import { Link } from "react-router-dom";
import { UserCog, Pencil, Trash2, XCircle, ExternalLink } from "lucide-react";
import type { Customer360Response, C360Enrollment, C360Lead, C360Booking } from "@/types/dataFix";
import { centsMoney } from "./FixModal";

interface Props {
  data: Customer360Response;
  onReassignCp: () => void;
  onEditEnrollment: (e: C360Enrollment) => void;
  onCancelBooking: (b: C360Booking) => void;
  onDeleteLead: (l: C360Lead) => void;
}

const card = "bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border";
const cardHead = "flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-dark-border";
const headTitle = "text-sm font-semibold text-brand-text dark:text-dark-text";
const th = "px-3 py-2 font-medium text-left text-xs uppercase tracking-wide text-gray-400";
const td = "px-3 py-2 text-gray-600 dark:text-gray-300";
const actionBtn = "inline-flex items-center gap-1 text-xs font-medium text-brand-primary hover:underline";

function fmtWhen(v: unknown): string {
  if (!v) return "—";
  if (typeof v === "string") {
    const d = new Date(v);
    return isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
  }
  const obj = v as { toDate?: () => Date; _seconds?: number; seconds?: number };
  if (typeof obj.toDate === "function") return obj.toDate().toLocaleDateString();
  const secs = obj._seconds ?? obj.seconds;
  return secs ? new Date(secs * 1000).toLocaleDateString() : "—";
}

export default function Customer360View({ data, onReassignCp, onEditEnrollment, onCancelBooking, onDeleteLead }: Props) {
  const { appUser, leads, enrollments, bookings, conversion } = data;

  return (
    <div className="space-y-4">
      {/* App user / Care Partner */}
      <div className={card}>
        <div className={cardHead}>
          <h3 className={headTitle}>App account &amp; Care Partner</h3>
          {appUser && (
            <button type="button" className={actionBtn} onClick={onReassignCp}>
              <UserCog className="w-3.5 h-3.5" /> Reassign Care Partner
            </button>
          )}
        </div>
        {appUser ? (
          <div className="px-4 py-3 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <Field label="Name" value={appUser.name || "—"} />
            <Field label="Email" value={appUser.email || "—"} />
            <Field label="Care Partner" value={appUser.assignedApName || "Direct (none)"} highlight />
            <Field
              label="Program (live app access)"
              value={String((appUser.programConfig as Record<string, unknown> | null)?.registeredProgramUuid || "—").toUpperCase()}
            />
            <Field label="Referral linked to" value={appUser.referralTreeCpId ? (data.cpDirectory.find(c => c.id === appUser.referralTreeCpId)?.name || appUser.referralTreeCpId) : "—"} />
            <Field label="Paid-user mirror" value={appUser.hasPaidUserDoc ? (appUser.paidUserAssignedAp ? "synced" : "no CP") : "none"} />
            <Field label="Referral node root" value={appUser.referralNodeRootCp ? (data.cpDirectory.find(c => c.id === appUser.referralNodeRootCp)?.name || appUser.referralNodeRootCp) : "—"} />
            <Field label="Conversion" value={conversion.converted ? `KYH → ${conversion.paidPrograms.join("/").toUpperCase()}` : conversion.hasKyhBooking ? "KYH only" : conversion.paidPrograms.length > 0 ? conversion.paidPrograms.join("/").toUpperCase() : "—"} />
          </div>
        ) : (
          <div className="px-4 py-4 text-sm text-gray-400">
            No app account found for this person — Care Partner reassignment unavailable. CRM logs below are still editable.
          </div>
        )}
      </div>

      {/* Enrollments */}
      <div className={card}>
        <div className={cardHead}>
          <h3 className={headTitle}>Program enrollments (logs)</h3>
          <Link to="/admin/enrollments/new" className={actionBtn}>
            <ExternalLink className="w-3.5 h-3.5" /> Record a missing enrollment
          </Link>
        </div>
        {enrollments.length === 0 ? (
          <Empty text="No enrollment records." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-dark-border">
                <th className={th}>Program</th><th className={th}>Amount</th><th className={th}>Payment</th>
                <th className={th}>Status</th><th className={th}>Date</th><th className={th}>Region</th><th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((e) => (
                <tr key={`${e.region}:${e.id}`} className="border-b border-gray-50 dark:border-dark-border/40">
                  <td className={`${td} font-medium`}>{e.programName || e.programSlug.toUpperCase()}</td>
                  <td className={td}>{centsMoney(e.currency, e.amountPaid)}</td>
                  <td className={td}>{e.paymentGateway || "—"}{e.isOnlinePaid ? " (online)" : ""}</td>
                  <td className={`${td} ${e.status === "cancelled" ? "text-red-500" : ""}`}>{e.status}</td>
                  <td className={td}>{fmtWhen(e.enrolledAt)}</td>
                  <td className={`${td} uppercase text-[10px]`}>{e.region}</td>
                  <td className="px-3 py-2 text-right">
                    <button type="button" className={actionBtn} onClick={() => onEditEnrollment(e)}>
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Bookings */}
      <div className={card}>
        <div className={cardHead}><h3 className={headTitle}>KYH bookings</h3></div>
        {bookings.length === 0 ? (
          <Empty text="No bookings." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-dark-border">
                <th className={th}>Camp</th><th className={th}>Date</th><th className={th}>Care Partner</th>
                <th className={th}>Status</th><th className={th}>Payment</th><th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id} className="border-b border-gray-50 dark:border-dark-border/40">
                  <td className={`${td} font-medium`}>{b.eventTypeName || "KYH"}</td>
                  <td className={td}>{b.startTime ? new Date(b.startTime).toLocaleDateString() : "—"}</td>
                  <td className={td}>{b.associateName || "Direct"}</td>
                  <td className={`${td} ${b.status === "cancelled" ? "text-red-500" : ""}`}>{b.status}</td>
                  <td className={td}>{b.finalPriceInCents != null ? centsMoney("usd", b.finalPriceInCents) : b.paymentStatus}</td>
                  <td className="px-3 py-2 text-right">
                    {b.status !== "cancelled" && (
                      <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-red-500 hover:underline" onClick={() => onCancelBooking(b)}>
                        <XCircle className="w-3.5 h-3.5" /> Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Leads */}
      <div className={card}>
        <div className={cardHead}><h3 className={headTitle}>CRM leads</h3></div>
        {leads.length === 0 ? (
          <Empty text="No CRM leads." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 dark:border-dark-border">
                <th className={th}>Name</th><th className={th}>Email / Phone</th><th className={th}>Stage</th>
                <th className={th}>Revenue</th><th className={th}>Matched by</th><th className={th}>Region</th><th className={th}></th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => (
                <tr key={`${l.region}:${l.id}`} className="border-b border-gray-50 dark:border-dark-border/40">
                  <td className={`${td} font-medium`}>{l.name || "—"}</td>
                  <td className={td}>{l.email || l.phone || "—"}</td>
                  <td className={td}>{l.stage || "—"}</td>
                  <td className={td}>{l.revenue ? `${l.revenue} ${l.revenueCurrency?.toUpperCase()}` : "—"}</td>
                  <td className={`${td} text-[10px]`}>{l.matchedBy}</td>
                  <td className={`${td} uppercase text-[10px]`}>{l.region}</td>
                  <td className="px-3 py-2 text-right">
                    <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-red-500 hover:underline" onClick={() => onDeleteLead(l)}>
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-gray-400">{label}</div>
      <div className={`text-sm ${highlight ? "font-semibold text-brand-primary" : "text-brand-text dark:text-dark-text"}`}>{value}</div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="px-4 py-6 text-center text-xs text-gray-400">{text}</div>;
}
