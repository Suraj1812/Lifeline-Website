import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { blogLocalApi } from '@/services/blogLocalApi';
import type { BlogPost, BlogStats } from '@/types/blog';

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const number = (value: number) => value.toLocaleString();
const CTA_LABELS: Record<keyof BlogStats['ctaClicks'], string> = { kyh: 'Book KYH', program: 'Program', quiz: 'Quiz', workshop: 'Workshop', product: 'Store', share: 'Shared' };
const AI_LABELS: Record<keyof BlogStats['aiVisits'], string> = { chatgpt: 'ChatGPT', perplexity: 'Perplexity', gemini: 'Gemini', copilot: 'Copilot', claude: 'Claude' };
function breakdown<K extends string>(values: Record<K, number>, labels: Record<K, string>): string {
  return (Object.keys(labels) as K[]).filter(key => values[key] > 0).map(key => `${labels[key]} ${number(values[key])}`).join(' · ');
}
function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="stat"><dt>{label}</dt><dd>{value}</dd>{detail && <dd className="stat-detail">{detail}</dd>}</div>;
}
// Views per day for the last 30 days, as a small line chart.
function Sparkline({ series }: { series: BlogStats['series'] }) {
  const days = series.slice(-30), peak = Math.max(1, ...days.map(day => day.views));
  if (days.length < 2) return <p className="field-hint">The 30-day chart appears after a few nightly updates.</p>;
  const points = days.map((day, index) => `${(index / (days.length - 1)) * 300},${56 - (day.views / peak) * 52}`).join(' ');
  const best = days.reduce((top, day) => day.views > top.views ? day : top, days[0]);
  return <figure className="sparkline">
    <svg viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label={`Views over the last ${days.length} days: ${number(sum(days.map(day => day.views)))} in total, most on ${best.date} (${number(best.views)}).`}>
      <polygon points={`0,60 ${points} 300,60`} className="sparkline-area" /><polyline points={points} className="sparkline-line" />
    </svg>
    <figcaption><span>{days[0].date}</span><span>Views per day</span><span>{days.at(-1)!.date}</span></figcaption>
  </figure>;
}
// Per-article numbers from GET /api/blog/posts/:id/stats (rolled up nightly; "today" is live).
export default function PerformancePanel({ post }: { post: BlogPost }) {
  const [stats, setStats] = useState<BlogStats | null>(null), [error, setError] = useState('');
  const isLive = Boolean(post.published);
  useEffect(() => {
    if (!isLive) return;
    let active = true;
    setStats(null); setError('');
    blogLocalApi.stats(post.id).then(data => { if (active) setStats(data); }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'The numbers could not be loaded.'); });
    return () => { active = false; };
  }, [post.id, isLive]);
  if (!isLive) return <div className="panel-empty"><BarChart3 size={30} /><h2>No numbers yet.</h2><p>Publish this article to see how many people read it and what they do next.</p></div>;
  if (error) return <p role="alert" className="inline-note">{error}</p>;
  if (!stats) return <p className="muted" role="status">Loading the numbers…</p>;
  const today = `Today so far: ${number(stats.today.views)} ${stats.today.views === 1 ? 'view' : 'views'}`;
  if (!stats.computedAt) return <div className="panel-empty"><BarChart3 size={30} /><h2>The first numbers arrive tonight.</h2><p>Numbers are updated nightly. {today}.</p></div>;
  const clicks = sum(Object.values(stats.ctaClicks)), ai = sum(Object.values(stats.aiVisits)), { conversions } = stats;
  return <div className="performance-panel">
    <p className="performance-updated">Updated nightly · last update {new Date(stats.computedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {today.charAt(0).toLowerCase() + today.slice(1)}</p>
    <Sparkline series={stats.series} />
    <section><h3>Reading</h3><dl className="stat-grid">
      <Stat label="People who read" value={number(stats.uniqueVisitors)} detail={`${number(stats.views)} page views`} />
      <Stat label="How far people read, on average" value={`${Math.round(stats.avgScrollPercent)}%`} />
      <Stat label="Visits from AI assistants" value={number(ai)} detail={breakdown(stats.aiVisits, AI_LABELS) || undefined} />
    </dl></section>
    <section><h3>What readers did next</h3><dl className="stat-grid">
      <Stat label="Clicked a call to action" value={number(clicks)} detail={breakdown(stats.ctaClicks, CTA_LABELS) || undefined} />
      <Stat label="Joined the email list" value={number(stats.emailSignups)} />
    </dl></section>
    <section><h3>Within 30 days of reading</h3><dl className="stat-grid">
      <Stat label="Booked KYH after reading" value={number(conversions.kyhBooking)} />
      <Stat label="Enrolled in a program" value={number(conversions.programEnrolled)} />
      <Stat label="Took the quiz" value={number(conversions.quizLead)} />
      <Stat label="Registered for a workshop" value={number(conversions.workshopRegistered)} />
      <Stat label="Bought from the store" value={number(conversions.orderPlaced)} />
    </dl></section>
  </div>;
}
