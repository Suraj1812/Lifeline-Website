import { useMemo } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell,
} from "recharts";
import type { DialpadKpis, VolumeDay } from "@/types/dialpad";
import { OUTCOME_COLOR, shortDay } from "./format";

interface Props {
  volumeByDay: VolumeDay[];
  byHour: number[];
  kpis: DialpadKpis;
}

const cardClass = "rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-4";
const titleClass = "text-sm font-semibold text-gray-900 dark:text-white mb-3";

export default function DialpadCharts({ volumeByDay, byHour, kpis }: Props) {
  const volumeData = useMemo(
    () => volumeByDay.map((d) => ({ date: shortDay(d.date), Answered: d.answered, Voicemail: d.voicemail, Missed: d.missed })),
    [volumeByDay],
  );

  const outcomeData = useMemo(
    () => [
      { name: "Answered", value: kpis.answered, color: OUTCOME_COLOR.answered },
      { name: "Voicemail", value: kpis.voicemail, color: OUTCOME_COLOR.voicemail },
      { name: "Missed", value: kpis.missed, color: OUTCOME_COLOR.missed },
    ].filter((d) => d.value > 0),
    [kpis],
  );

  const hourData = useMemo(() => byHour.map((v, h) => ({ hour: h, calls: v })), [byHour]);
  const peakHour = useMemo(() => {
    let idx = -1, max = 0;
    byHour.forEach((v, h) => { if (v > max) { max = v; idx = h; } });
    return idx;
  }, [byHour]);

  const fmtHour = (h: number) => {
    const am = h < 12;
    const base = h % 12 === 0 ? 12 : h % 12;
    return `${base}${am ? "a" : "p"}`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Volume by day — stacked */}
      <div className={`${cardClass} lg:col-span-2`}>
        <div className={titleClass}>Call volume by day</div>
        {volumeData.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={volumeData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-gray-200 dark:text-gray-700" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="currentColor" className="text-gray-400" interval="preserveStartEnd" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="currentColor" className="text-gray-400" />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #e5e7eb" }}
                cursor={{ fill: "rgba(148,163,184,0.12)" }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Answered" stackId="a" fill={OUTCOME_COLOR.answered} radius={[0, 0, 0, 0]} />
              <Bar dataKey="Voicemail" stackId="a" fill={OUTCOME_COLOR.voicemail} />
              <Bar dataKey="Missed" stackId="a" fill={OUTCOME_COLOR.missed} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Outcome donut + by-hour */}
      <div className={`${cardClass} flex flex-col`}>
        <div className={titleClass}>Outcomes</div>
        {outcomeData.length === 0 ? (
          <EmptyChart />
        ) : (
          <ResponsiveContainer width="100%" height={150}>
            <PieChart>
              <Pie data={outcomeData} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} paddingAngle={2} stroke="none">
                {outcomeData.map((d) => <Cell key={d.name} fill={d.color} />)}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
            </PieChart>
          </ResponsiveContainer>
        )}
        <div className="flex justify-center gap-3 text-[11px] text-gray-500 dark:text-gray-400 mb-3">
          {outcomeData.map((d) => (
            <span key={d.name} className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ background: d.color }} /> {d.name} {d.value}
            </span>
          ))}
        </div>

        <div className="mt-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">By hour</span>
            {peakHour >= 0 && <span className="text-[11px] text-gray-400">peak {fmtHour(peakHour)}</span>}
          </div>
          <ResponsiveContainer width="100%" height={70}>
            <BarChart data={hourData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
              <XAxis dataKey="hour" tick={{ fontSize: 9 }} stroke="currentColor" className="text-gray-300" interval={3} tickFormatter={fmtHour} />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} labelFormatter={(h) => `${fmtHour(Number(h))} – ${fmtHour((Number(h) + 1) % 24)}`} />
              <Bar dataKey="calls" fill="#6366f1" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="h-[240px] flex items-center justify-center text-sm text-gray-400">No calls in this range</div>
  );
}
