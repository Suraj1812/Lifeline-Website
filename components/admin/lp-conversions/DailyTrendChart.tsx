/**
 * DailyTrendChart — 3-series line chart for /admin/lp-conversions.
 *
 * Series: Form Fills, Calls Done, Programs Enrolled (per day).
 */
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import type { TrendBucket } from "@/types/lpConversions";

interface Props {
  data: TrendBucket[];
  /** Optional Sessions-per-day series merged in by date. From the Traffic service. */
  sessionsByDate?: Record<string, number>;
  loading: boolean;
}

const COLORS = {
  sessions: "#F59E0B",  // amber-500 — top-of-funnel visits
  fills: "#0EA5E9",     // sky-500
  calls: "#8B5CF6",     // violet-500
  enrolled: "#10B981",  // emerald-500
};

function shortDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function DailyTrendChart({ data, sessionsByDate, loading }: Props) {
  // Merge sessions into the same daily buckets (zero if no traffic that day).
  const merged = data.map((b) => ({
    ...b,
    sessions: sessionsByDate ? (sessionsByDate[b.date] || 0) : 0,
  }));
  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Daily trend</h3>
          <div className="h-3 w-32 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
        </div>
        <div className="h-64 rounded bg-gray-100 dark:bg-gray-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-5">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Daily trend</h3>
        <p className="text-[11px] text-gray-500 dark:text-gray-400">Sessions · Form fills · Calls · Enrolled</p>
      </div>
      {merged.length === 0 ? (
        <div className="h-64 flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">
          No data in this range.
        </div>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={merged} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
              <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fontSize: 11, fill: "#94A3B8" }} interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
              <Tooltip
                contentStyle={{
                  background: "rgba(15, 23, 42, 0.92)",
                  border: "1px solid rgba(148,163,184,0.3)",
                  borderRadius: 8,
                  fontSize: 12,
                  color: "#fff",
                }}
                labelStyle={{ color: "#e2e8f0" }}
                labelFormatter={shortDate}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="sessions" name="Sessions" stroke={COLORS.sessions} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="fills" name="Form fills" stroke={COLORS.fills} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="calls" name="Calls done" stroke={COLORS.calls} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="enrolled" name="Enrolled" stroke={COLORS.enrolled} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
