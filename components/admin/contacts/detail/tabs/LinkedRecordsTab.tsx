/**
 * "Everything" — one person's whole history in one place.
 *
 * Read-only. Nothing here writes to a source record and nothing is merged: every row shows
 * the key that matched it, and a row reached only through a shared phone number is marked,
 * warned about above its table, and excluded from lifetime value — but never hidden. Rows
 * were briefly filtered into a separate section, which let a header read "1 phone-only"
 * above a table saying "No programs". Counting a record and then hiding it is worse than
 * either showing or omitting it.
 *
 * A failed section must never render as empty. An empty table reads as "this person has
 * none", which is a false statement staff will act on.
 */
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import OnSection from "@/components/admin/contacts/detail/purchases/OnSection";
import OnTable, { type OnColumn } from "@/components/admin/contacts/detail/purchases/OnTable";
import MatchChip from "@/components/admin/contacts/detail/linked/MatchChip";
import AppAccountCard from "@/components/admin/contacts/detail/linked/AppAccountCard";
import ConsentSection from "@/components/admin/contacts/detail/linked/ConsentSection";
import ShippingCard from "@/components/admin/contacts/detail/linked/ShippingCard";
import SuppressionBanner from "@/components/admin/contacts/detail/linked/SuppressionBanner";
import { contactLinkedApi } from "@/services/contactLinkedApi";
import type {
  ContactLinkedResponse,
  LinkedBooking,
  LinkedContact,
  LinkedEnrollment,
  LinkedOrder,
} from "@/types/contactLinked";
import type { Lead } from "@/types/lead";

const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const day = (iso: string | null) => (iso ? iso.slice(0, 10) : "—");

const EXCLUSION_LABEL: Record<string, string> = {
  "not-paid": "not paid",
  "phone-only-match": "phone-only match",
  "suspect-amount": "suspect amount",
  "no-amount": "no amount",
};

/** Rendered in place of a section whose data failed to load. */
function SectionFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex items-center gap-3 text-sm text-[var(--on-text-muted)]">
      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
      <span>Couldn&rsquo;t load this section.</span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1 text-[var(--on-blue)] hover:underline"
      >
        <RefreshCw className="w-3 h-3" aria-hidden="true" />
        Retry
      </button>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading linked records</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded p-4">
          <div className="h-3 w-40 bg-[var(--on-row-hover)] rounded animate-pulse" />
          <div className="mt-3 h-3 w-full bg-[var(--on-row-hover)] rounded animate-pulse" />
          <div className="mt-2 h-3 w-2/3 bg-[var(--on-row-hover)] rounded animate-pulse" />
        </div>
      ))}
    </div>
  );
}

/** Render-safe: never lets a non-primitive reach JSX. */
function safe(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return "";
}

export default function LinkedRecordsTab({ lead }: { lead: Lead }) {
  const [data, setData] = useState<ContactLinkedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await contactLinkedApi.get(lead.id));
    } catch (e: unknown) {
      console.error("Failed to load linked records:", e);
      setError("Couldn't load linked records for this contact.");
    } finally {
      setLoading(false);
    }
  }, [lead.id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Skeleton />;

  if (data?.disabled) {
    return (
      <div className="py-16 text-center text-[var(--on-text-muted)]">
        <p className="text-sm">This view is temporarily switched off.</p>
        <p className="mt-1 text-[12px]">
          Every other tab on this contact still works as normal.
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="py-16 text-center">
        <p className="text-sm text-[var(--on-text-muted)]">{error || "No data."}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-3 inline-flex items-center gap-1 text-sm text-[var(--on-blue)] hover:underline"
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          Try again
        </button>
      </div>
    );
  }

  const failed = (name: string) => data.failures.includes(name);
  const isWeak = <T extends { confidence: string }>(r: T) => r.confidence === "weak";

  const nothingLinked =
    !data.appAccount &&
    data.otherContacts.length === 0 &&
    data.orders.length === 0 &&
    data.enrollments.length === 0 &&
    data.bookings.length === 0 &&
    data.appSubscriptions.length === 0;

  /**
   * Warning shown above any table containing a phone-only row.
   *
   * Rows are NOT hidden or moved elsewhere. An earlier version filtered them into a separate
   * collapsed section, which meant a header could read "1 phone-only" above a table saying
   * "No programs" — the record was counted and then made invisible, which is worse than
   * either showing or omitting it.
   */
  const WeakNote = ({ rows }: { rows: { confidence: string }[] }) =>
    rows.some(isWeak) ? (
      <div className="mb-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
        Rows marked <strong>Phone only</strong> were matched on phone number alone. Shared
        numbers are common within families, so they are excluded from lifetime value — confirm
        before acting on them.
      </div>
    ) : null;

  const contactCols: OnColumn<LinkedContact>[] = [
    { key: "name", label: "Name", render: (r) => r.name || "—" },
    { key: "email", label: "Email", render: (r) => r.email || "—" },
    { key: "stage", label: "Stage", render: (r) => r.stage || "—" },
    { key: "source", label: "Source", render: (r) => r.source || "—" },
    { key: "created", label: "Created", sortable: true, sortValue: (r) => r.createdAt || "", render: (r) => day(r.createdAt) },
    { key: "match", label: "Matched by", render: (r) => <MatchChip confidence={r.confidence} /> },
  ];

  const enrollmentCols: OnColumn<LinkedEnrollment>[] = [
    {
      key: "program",
      label: "Program",
      render: (r) => (
        <span>
          {(r.programSlug || "—").toUpperCase()}
          {(r.isResidential || r.isDigital) && (
            <span
              className="ml-1 rounded border border-[var(--on-border)] bg-[var(--on-row-hover)] px-1 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
              title={
                r.isResidential
                  ? "Residential placement — a different, higher-value programme than the digital course."
                  : "Digital course rather than a residential placement."
              }
            >
              {r.isResidential ? "Residential" : "Digital"}
              {r.batch ? ` · ${r.batch}` : ""}
            </span>
          )}
          {r.fromProgram && (
            <span className="text-[var(--on-text-muted)]"> (from {r.fromProgram.toUpperCase()})</span>
          )}
        </span>
      ),
    },
    {
      key: "where",
      label: "Recorded in",
      render: (r) => (r.source === "app" ? "App" : "CRM"),
    },
    { key: "status", label: "Status", render: (r) => r.status || "—" },
    {
      key: "amount",
      label: "Amount",
      align: "right",
      render: (r) => {
        if (!r.amountPaidCents) return "—";
        const amount =
          r.currency === "usd"
            ? money(r.amountPaidCents)
            : `${(r.amountPaidCents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })} ${r.currency.toUpperCase()}`;
        return (
          <span className="whitespace-nowrap">
            {amount}
            {r.currencyInferred && (
              <span
                title="Only card payments taken online record their own currency. This one was entered by hand, so the currency is inferred from the customer's location."
                className="ml-1 text-[var(--on-text-muted)] cursor-help"
              >
                *
              </span>
            )}
          </span>
        );
      },
    },
    { key: "date", label: "Enrolled", sortable: true, sortValue: (r) => r.enrolledAt || "", render: (r) => day(r.enrolledAt) },
    { key: "match", label: "Matched by", render: (r) => <MatchChip confidence={r.confidence} /> },
  ];

  const orderCols: OnColumn<LinkedOrder>[] = [
    { key: "number", label: "Order", render: (r) => r.orderNumber || r.id.slice(0, 8) },
    { key: "status", label: "Status", render: (r) => r.paymentStatus || "—" },
    { key: "total", label: "Total", align: "right", render: (r) => (r.totalDollars != null ? money(r.totalDollars * 100) : "—") },
    { key: "date", label: "Placed", sortable: true, sortValue: (r) => r.createdAt || "", render: (r) => day(r.createdAt) },
    { key: "match", label: "Matched by", render: (r) => <MatchChip confidence={r.confidence} /> },
  ];

  const bookingCols: OnColumn<LinkedBooking>[] = [
    { key: "program", label: "Session", render: (r) => (r.programSlug || "—").toUpperCase() },
    { key: "status", label: "Status", render: (r) => r.paymentStatus || "—" },
    { key: "amount", label: "Amount", align: "right", render: (r) => (r.amountPaidCents ? money(r.amountPaidCents) : "—") },
    { key: "date", label: "When", sortable: true, sortValue: (r) => r.startTime || "", render: (r) => day(r.startTime) },
    { key: "match", label: "Matched by", render: (r) => <MatchChip confidence={r.confidence} /> },
  ];

  const heading = (label: string, all: { confidence: string }[]) => {
    const weak = all.filter(isWeak).length;
    const confirmed = all.length - weak;
    return weak > 0 ? `${label} (${confirmed} confirmed · ${weak} phone-only)` : `${label} (${confirmed})`;
  };

  return (
    <div className="min-w-0">
      <SuppressionBanner suppression={data.suppression} />

      {data.truncated.length > 0 && (
        <p className="mb-3 text-[12px] text-[var(--on-text-muted)]">
          Showing a capped number of records for: {data.truncated.join(", ")}.
        </p>
      )}

      {nothingLinked && (
        <div className="mb-4 rounded border border-[var(--on-border)] bg-[var(--on-surface)] p-6 text-center">
          <p className="text-sm text-[var(--on-text)]">No other records found for this person.</p>
          <p className="mt-1 text-[12px] text-[var(--on-text-muted)]">
            Searched the app, programs, orders, sessions and subscriptions by app ID, email and
            phone number.
          </p>
        </div>
      )}

      <OnSection title="APP ACCOUNT">
        {failed("appAccount") ? (
          <SectionFailed onRetry={() => void load()} />
        ) : (
          <AppAccountCard account={data.appAccount} ambiguous={data.ambiguousAppAccounts} />
        )}
      </OnSection>

      <OnSection title="CONSENT" defaultOpen={Boolean(data.appAccount)}>
        <ConsentSection data={data} />
      </OnSection>

      {/* Defence in depth: the server already coerces these to primitives, but these
          documents come from the mobile app and their shapes are not what the field
          names suggest. Rendering an object as a React child throws error #31, and the
          ErrorBoundary takes down the WHOLE tab, not the one row — which is exactly what
          happened when assessmentDomain turned out to be an array of objects. */}
      {/* What they have actually DONE in the app. This lives in the app's own
          collections keyed on the Firebase uid, which the CRM never read — so a
          contact could look inert here while the person worked through their
          programme every week. */}
      <OnSection
        title={`APP ACTIVITY${data.appActivity?.total ? ` (${data.appActivity.total})` : ""}`}
        defaultOpen={Boolean(data.appActivity?.total)}
      >
        {failed("appActivity") ? (
          <SectionFailed onRetry={() => void load()} />
        ) : !data.appAccount ? (
          <p className="text-sm text-[var(--on-text-muted)]">
            No app account linked, so there is no app activity to show.
          </p>
        ) : !data.appActivity || data.appActivity.total === 0 ? (
          <p className="text-sm text-[var(--on-text-muted)]">
            This person has an app account but has not completed anything in it yet.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {(
                [
                  ["assessments", "Assessments"],
                  ["questionnaires", "Questionnaires"],
                  ["programAdmissions", "Programme intake"],
                  ["programInterests", "Programmes explored"],
                  ["programFeedback", "Programme feedback"],
                  ["journeyFeedback", "Journey feedback"],
                  ["attachments", "Uploads"],
                ] as const
              )
                .filter(([k]) => (data.appActivity!.counts as Record<string, number | undefined>)[k])
                .map(([k, label]) => (
                  <div key={k}>
                    <div className="text-lg font-semibold text-[var(--on-text)]">
                      {(data.appActivity!.counts as Record<string, number | undefined>)[k]}
                    </div>
                    <div className="text-xs text-[var(--on-text-muted)]">{label}</div>
                  </div>
                ))}
            </div>

            {(data.appActivity.recent.assessments?.length ?? 0) > 0 && (
              <div>
                <div className="mb-1 text-xs font-medium text-[var(--on-text-muted)]">
                  Recent assessments
                </div>
                <ul className="space-y-1 text-sm text-[var(--on-text)]">
                  {data.appActivity.recent.assessments!.map((a) => (
                    <li key={a.id} className="flex flex-wrap gap-x-2">
                      <span>{safe(a.domain) || "Assessment"}</span>
                      {a.subDomain && (
                        <span className="text-[var(--on-text-muted)]">· {safe(a.subDomain)}</span>
                      )}
                      {a.score != null && a.score !== "" && (
                        <span className="text-[var(--on-text-muted)]">· score {safe(a.score)}</span>
                      )}
                      <span className="text-[var(--on-text-muted)]">
                        · {a.completed ? "completed" : "in progress"}
                      </span>
                      {a.takenAt && (
                        <span className="text-[var(--on-text-muted)]">· {a.takenAt.slice(0, 10)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(data.appActivity.recent.admissions?.length ?? 0) > 0 && (
              <div>
                <div className="mb-1 text-xs font-medium text-[var(--on-text-muted)]">
                  Programme intake
                </div>
                <ul className="space-y-1 text-sm text-[var(--on-text)]">
                  {data.appActivity.recent.admissions!.map((a) => (
                    <li key={a.id} className="flex flex-wrap gap-x-2">
                      <span>{safe(a.programTitle) || "Programme"}</span>
                      {a.status && <span className="text-[var(--on-text-muted)]">· {safe(a.status)}</span>}
                      {a.riskScore != null && (
                        <span className="text-[var(--on-text-muted)]">· risk {safe(a.riskScore)}</span>
                      )}
                      {a.submittedAt && (
                        <span className="text-[var(--on-text-muted)]">· {a.submittedAt.slice(0, 10)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(data.appActivity.recent.interests?.length ?? 0) > 0 && (
              <div>
                <div className="mb-1 text-xs font-medium text-[var(--on-text-muted)]">
                  Programmes they looked at
                </div>
                <ul className="space-y-1 text-sm text-[var(--on-text)]">
                  {data.appActivity.recent.interests!.map((a) => (
                    <li key={a.id} className="flex flex-wrap gap-x-2">
                      <span>{safe(a.programTitle) || safe(a.programType) || "Programme"}</span>
                      {a.shownAt && (
                        <span className="text-[var(--on-text-muted)]">· {a.shownAt.slice(0, 10)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-xs text-[var(--on-text-muted)]">
              Counts are complete; the lists show the most recent few.
            </p>
          </div>
        )}
      </OnSection>

      <OnSection title="LIFETIME VALUE">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
          <div>
            <div className="text-2xl font-semibold text-[var(--on-text)]">
              {money(data.money.totalCents)}
            </div>
            <div className="text-[12px] text-[var(--on-text-muted)]">
              from {data.money.includedCount} paid record
              {data.money.includedCount === 1 ? "" : "s"}
            </div>
          </div>
          <div className="text-[12px] text-[var(--on-text-muted)]">
            {Object.entries(data.money.bySource).map(([src, cents]) => (
              <span key={src} className="mr-3 whitespace-nowrap">
                {src}: {money(cents as number)}
              </span>
            ))}
          </div>
        </div>
        {data.money.excluded.length > 0 && (
          <p className="mt-3 text-[12px] text-[var(--on-text-muted)]">
            Not counted:{" "}
            {data.money.excluded
              .map((e) => `${e.count} ${EXCLUSION_LABEL[e.reason] || e.reason}`)
              .join(" · ")}
            .
          </p>
        )}
        {data.moneyNotInUsd?.length > 0 && (
          <p className="mt-1 text-[12px] text-[var(--on-text-muted)]">
            Also not counted, recorded in another currency:{" "}
            {data.moneyNotInUsd
              .map(
                (p) =>
                  `${((p.amountCents || 0) / 100).toLocaleString("en-US")} ${p.currency.toUpperCase()}`
              )
              .join(" · ")}
            .
          </p>
        )}
      </OnSection>

      <OnSection title={heading("OTHER RECORDS FOR THIS PERSON", data.otherContacts)}>
        {failed("otherContacts") ? (
          <SectionFailed onRetry={() => void load()} />
        ) : (
          <div className="overflow-x-auto">
            <>
              <WeakNote rows={data.otherContacts} />
              <OnTable
                columns={contactCols}
                rows={data.otherContacts}
                emptyText="No duplicate contact records found"
                defaultSortKey="created"
                pageSize={5}
              />
            </>
          </div>
        )}
      </OnSection>

      <OnSection title={heading("PROGRAMS", data.enrollments)}>
        {failed("enrollments") ? (
          <SectionFailed onRetry={() => void load()} />
        ) : (
          <div className="overflow-x-auto">
            <>
              <WeakNote rows={data.enrollments} />
              <OnTable columns={enrollmentCols} rows={data.enrollments} emptyText="No programs" defaultSortKey="date" pageSize={5} />
            </>
          </div>
        )}
      </OnSection>

      {/*
        Sits right under PROGRAMS because it is derived from the same enrolment documents,
        and shares their failure state — there is no separate "shipping" query. Rendered as
        cards rather than an OnTable: an address is multi-line and OnTable's cells are built
        for narrow scannable values, with no expandable row.

        Only shown when the person has a programme that ships, so digital-only contacts do
        not get an empty section teaching staff to ignore it.
      */}
      {data.shipping.length > 0 && (
        <OnSection title={heading("SHIPPING & COMPANION", data.shipping)}>
          {failed("enrollments") ? (
            <SectionFailed onRetry={() => void load()} />
          ) : (
            <ShippingCard rows={data.shipping} />
          )}
        </OnSection>
      )}

      <OnSection title={heading("ORDERS", data.orders)}>
        {failed("orders") ? (
          <SectionFailed onRetry={() => void load()} />
        ) : (
          <div className="overflow-x-auto">
            <>
              <WeakNote rows={data.orders} />
              <OnTable columns={orderCols} rows={data.orders} emptyText="No orders" defaultSortKey="date" pageSize={5} />
            </>
          </div>
        )}
      </OnSection>

      <OnSection title={heading("SESSIONS", data.bookings)}>
        {failed("bookings") ? (
          <SectionFailed onRetry={() => void load()} />
        ) : (
          <div className="overflow-x-auto">
            <>
              <WeakNote rows={data.bookings} />
              <OnTable columns={bookingCols} rows={data.bookings} emptyText="No sessions booked" defaultSortKey="date" pageSize={5} />
            </>
          </div>
        )}
      </OnSection>

      {data.appSubscriptions.length > 0 && (
        <OnSection title={`APP SUBSCRIPTION (${data.appSubscriptions.length})`}>
          <ul className="space-y-1 text-sm text-[var(--on-text)]">
            {data.appSubscriptions.map((s) => (
              <li key={s.id}>
                {s.isActive ? "Active" : "Inactive"} · {day(s.startDate)} → {day(s.endDate)}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12px] text-[var(--on-text-muted)]">
            Managed by the WellM app, so it is not included in lifetime value.
          </p>
        </OnSection>
      )}

      <OnSection title="CHANNELS" defaultOpen={false}>
        <ul className="text-sm text-[var(--on-text)] space-y-1">
          <li>Emails sent: {failed("email") ? "couldn't load" : data.channels.emailLogCount}</li>
          <li>
            WhatsApp:{" "}
            {failed("whatsapp")
              ? "couldn't load"
              : data.channels.whatsappConversationId
              ? "conversation on file for the current number"
              : "no conversation"}
          </li>
          <li>Recent activity entries: {failed("activity") ? "couldn't load" : data.activity.length}</li>
        </ul>
      </OnSection>
    </div>
  );
}
