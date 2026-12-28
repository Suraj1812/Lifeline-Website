import React from 'react';
import {
  Users,
  PhoneCall,
  UserCheck,
  DollarSign,
  Clock,
  ChevronDown,
  TrendingUp,
  TrendingDown,
  Mail,
  MessageCircle,
  ArrowRight,
  Calendar,
  Target,
  Send,
  Eye,
  MousePointerClick,
  AlertCircle,
  CheckCircle2,
  MessageSquare,
  UserPlus,
  CreditCard,
  Milestone,
  FileText,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

// ──────────────────────────────────────────────
// Hard-coded data
// ──────────────────────────────────────────────

const KPI_CARDS = [
  { label: 'Total Leads', value: '127', sub: '↑23% vs last month', trend: 'up' as const, icon: Users },
  { label: 'Contacted', value: '89', sub: '70% contact rate', trend: 'up' as const, icon: PhoneCall },
  { label: 'Qualified', value: '52', sub: '58% qualification rate', trend: 'up' as const, icon: Target },
  { label: 'Enrolled', value: '47', sub: '90% close rate', trend: 'up' as const, icon: UserCheck },
  { label: 'Revenue', value: '$12,500', sub: 'This month', trend: 'up' as const, icon: DollarSign },
  { label: 'Avg Response Time', value: '2.4 hrs', sub: '↓18% improvement', trend: 'down-good' as const, icon: Clock },
];

type Temperature = 'hot' | 'warm' | 'cold';

interface LeadCard {
  name: string;
  program: string;
  temp: Temperature;
  time: string;
}

interface PipelineColumn {
  stage: string;
  count: number;
  color: string;
  leads: LeadCard[];
}

const PIPELINE: PipelineColumn[] = [
  {
    stage: 'New',
    count: 18,
    color: '#6366F1',
    leads: [
      { name: 'David Kim', program: 'KYH', temp: 'hot', time: '2h ago' },
      { name: 'Sophie Laurent', program: 'TYH', temp: 'warm', time: '5h ago' },
      { name: 'Arjun Mehta', program: 'KYH', temp: 'cold', time: '1d ago' },
    ],
  },
  {
    stage: 'Contacted',
    count: 24,
    color: '#3B82F6',
    leads: [
      { name: 'James Rodriguez', program: 'KYH', temp: 'hot', time: '1d ago' },
      { name: 'Rachel Green', program: 'SYH', temp: 'warm', time: '2d ago' },
    ],
  },
  {
    stage: 'Qualified',
    count: 12,
    color: '#F59E0B',
    leads: [
      { name: 'Omar Hassan', program: 'KYH', temp: 'hot', time: '3h ago' },
      { name: 'Ananya Patel', program: 'TYH', temp: 'warm', time: '1d ago' },
      { name: 'Lisa Thompson', program: 'SYH', temp: 'cold', time: '2d ago' },
    ],
  },
  {
    stage: 'Proposal Sent',
    count: 8,
    color: '#8B5CF6',
    leads: [
      { name: 'Emily Watson', program: 'KYH', temp: 'hot', time: '4h ago' },
      { name: 'Jennifer Adams', program: 'SYH', temp: 'warm', time: '1d ago' },
    ],
  },
  {
    stage: 'Enrolled',
    count: 47,
    color: '#2D8B6F',
    leads: [
      { name: 'Priya Sharma', program: 'KYH', temp: 'hot', time: '2h ago' },
      { name: 'Michael Chen', program: 'KYH', temp: 'hot', time: '8h ago' },
      { name: 'Sarah Mitchell', program: 'TYH', temp: 'warm', time: '1d ago' },
    ],
  },
  {
    stage: 'Lost',
    count: 18,
    color: '#EF4444',
    leads: [
      { name: 'Robert Taylor', program: 'SYH', temp: 'cold', time: '3d ago' },
      { name: 'Maria Garcia', program: 'KYH', temp: 'cold', time: '5d ago' },
    ],
  },
];

const FUNNEL_DATA = [
  { name: 'Website Visits', value: 2340, pct: '100%' },
  { name: 'Booking Page', value: 890, pct: '38%' },
  { name: 'Bookings', value: 127, pct: '14.3%' },
  { name: 'Payments', value: 52, pct: '41%' },
  { name: 'Enrolled', value: 47, pct: '90.4%' },
];

const FUNNEL_COLORS = ['#2D8B6F', '#34A180', '#3BB891', '#4ECBA3', '#6FD9B6'];

const EMAIL_CAMPAIGNS = [
  { campaign: 'Follow-up: Assessment Reminder', sent: 45, open: '82%', click: '34%', date: 'Apr 14' },
  { campaign: 'Welcome to KYH Program', sent: 52, open: '91%', click: '45%', date: 'Apr 12' },
  { campaign: 'Session Booking Confirmation', sent: 38, open: '96%', click: '52%', date: 'Apr 10' },
  { campaign: 'Weekly Health Tips', sent: 127, open: '68%', click: '22%', date: 'Apr 8' },
  { campaign: 'Re-engagement: Inactive Users', sent: 80, open: '55%', click: '15%', date: 'Apr 5' },
];

const WHATSAPP_TEMPLATES = [
  { template: 'Session Reminder', sent: 89, read: '94%', reply: '72%', date: 'Apr 14' },
  { template: 'Enrollment Confirmation', sent: 47, read: '100%', reply: '85%', date: 'Apr 13' },
  { template: 'Assessment Follow-up', sent: 34, read: '88%', reply: '58%', date: 'Apr 11' },
  { template: 'Program Progress Check', sent: 28, read: '82%', reply: '45%', date: 'Apr 9' },
  { template: 'Referral Invite', sent: 20, read: '75%', reply: '35%', date: 'Apr 6' },
];

type ActivityType = 'enrollment' | 'email' | 'whatsapp' | 'lead' | 'call' | 'payment' | 'milestone' | 'form';

interface ActivityItem {
  type: ActivityType;
  text: string;
  time: string;
}

const ACTIVITY_FEED: ActivityItem[] = [
  { type: 'enrollment', text: 'Priya Sharma enrolled in KYH Program', time: '2h ago' },
  { type: 'email', text: 'Email sent to James Rodriguez: Assessment Reminder', time: '3h ago' },
  { type: 'whatsapp', text: "WhatsApp reply from Sarah Mitchell: 'Confirmed for tomorrow'", time: '4h ago' },
  { type: 'lead', text: 'New lead: David Kim from website booking page', time: '5h ago' },
  { type: 'call', text: 'Call logged with Ananya Patel (12 min)', time: '6h ago' },
  { type: 'payment', text: 'Payment received: Michael Chen — $250 (KYH)', time: '8h ago' },
  { type: 'whatsapp', text: "WhatsApp campaign 'Session Reminder' sent to 89 contacts", time: '10h ago' },
  { type: 'lead', text: 'New lead: Sophie Laurent from referral (Emily Watson)', time: '12h ago' },
  { type: 'email', text: 'Email opened by Rachel Green: Weekly Health Tips', time: '14h ago' },
  { type: 'enrollment', text: 'Omar Hassan moved to Qualified stage', time: '16h ago' },
  { type: 'whatsapp', text: 'WhatsApp delivered to 34 contacts: Assessment Follow-up', time: '18h ago' },
  { type: 'form', text: 'Form submission: Jennifer Adams — Program Interest (SYH)', time: '20h ago' },
  { type: 'email', text: 'Email clicked by Lisa Thompson: Welcome to KYH', time: '22h ago' },
  { type: 'milestone', text: 'Ravi Krishnan completed Day 60 milestone', time: '1d ago' },
  { type: 'lead', text: 'New lead: Arjun Mehta from care-partner page', time: '1d ago' },
];

const ACTIVITY_CONFIG: Record<ActivityType, { color: string; Icon: React.FC<{ className?: string; size?: number }> }> = {
  enrollment: { color: '#2D8B6F', Icon: CheckCircle2 },
  email: { color: '#3B82F6', Icon: Mail },
  whatsapp: { color: '#8B5CF6', Icon: MessageSquare },
  lead: { color: '#E8B44D', Icon: UserPlus },
  call: { color: '#3B82F6', Icon: PhoneCall },
  payment: { color: '#2D8B6F', Icon: CreditCard },
  milestone: { color: '#2D8B6F', Icon: Milestone },
  form: { color: '#E8B44D', Icon: FileText },
};

const TEMP_COLORS: Record<Temperature, string> = {
  hot: '#EF4444',
  warm: '#F59E0B',
  cold: '#3B82F6',
};

// ──────────────────────────────────────────────
// Custom funnel tooltip
// ──────────────────────────────────────────────

interface FunnelTooltipPayloadItem {
  payload?: { name?: string; value?: number; pct?: string };
}

const FunnelTooltip = ({ active, payload }: { active?: boolean; payload?: FunnelTooltipPayloadItem[] }) => {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0]?.payload;
  if (!d) return null;
  return (
    <div className="bg-white rounded-lg shadow-lg border border-gray-100 px-4 py-2.5 text-sm">
      <p className="font-semibold text-gray-900">{d.name}</p>
      <p className="text-gray-600">
        {d.value?.toLocaleString()} <span className="text-gray-400">({d.pct})</span>
      </p>
    </div>
  );
};

// ──────────────────────────────────────────────
// Component
// ──────────────────────────────────────────────

const CpCrmDashboard: React.FC = () => {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div
      className="min-h-screen bg-gray-50"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      {/* ── Top Bar ── */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-sm"
              style={{ background: '#2D8B6F' }}
            >
              W
            </div>
            <div>
              <span className="font-bold text-gray-900 text-lg">WellM USA</span>
              <span className="text-gray-400 text-sm ml-2">Care Partner CRM</span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-lg text-sm text-gray-700 hover:bg-gray-200 transition-colors">
              <Calendar size={14} />
              Last 30 Days
              <ChevronDown size={14} />
            </button>
            <span className="text-sm text-gray-500">{today}</span>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto px-6 py-6 space-y-6">
        {/* ── Section 1: KPI Stats ── */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {KPI_CARDS.map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex flex-col gap-2 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                  {kpi.label}
                </span>
                <kpi.icon size={16} className="text-gray-400" />
              </div>
              <span className="text-3xl font-bold text-gray-900">{kpi.value}</span>
              <span
                className={`text-xs font-medium flex items-center gap-1 ${
                  kpi.trend === 'up'
                    ? 'text-emerald-600'
                    : kpi.trend === 'down-good'
                    ? 'text-emerald-600'
                    : 'text-red-500'
                }`}
              >
                {kpi.trend === 'up' && <TrendingUp size={12} />}
                {kpi.trend === 'down-good' && <TrendingDown size={12} />}
                {kpi.sub}
              </span>
            </div>
          ))}
        </section>

        {/* ── Section 2: Pipeline + Funnel ── */}
        <section className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Pipeline — 2 cols */}
          <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-semibold text-gray-900">Lead Pipeline</h2>
              <span className="text-xs text-gray-400">Drag-and-drop coming soon</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {PIPELINE.map((col) => (
                <div key={col.stage} className="flex flex-col">
                  {/* Column header */}
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-2 h-2 rounded-full" style={{ background: col.color }} />
                    <span className="text-xs font-semibold text-gray-700">{col.stage}</span>
                    <span
                      className="text-[10px] font-bold text-white rounded-full px-1.5 py-0.5 leading-none"
                      style={{ background: col.color }}
                    >
                      {col.count}
                    </span>
                  </div>
                  {/* Lead cards */}
                  <div className="space-y-2">
                    {col.leads.map((lead) => (
                      <div
                        key={lead.name}
                        className="bg-gray-50 border border-gray-100 rounded-lg p-2.5 hover:border-gray-200 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between">
                          <span className="text-xs font-medium text-gray-800 leading-tight">
                            {lead.name}
                          </span>
                          <div
                            className="w-2 h-2 rounded-full flex-shrink-0 mt-0.5"
                            style={{ background: TEMP_COLORS[lead.temp] }}
                            title={lead.temp}
                          />
                        </div>
                        <div className="flex items-center justify-between mt-1.5">
                          <span
                            className="text-[10px] font-medium px-1.5 py-0.5 rounded"
                            style={{
                              background: `${col.color}15`,
                              color: col.color,
                            }}
                          >
                            {lead.program}
                          </span>
                          <span className="text-[10px] text-gray-400">{lead.time}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Funnel — 1 col */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-5">Conversion Funnel</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={FUNNEL_DATA}
                layout="vertical"
                margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
                barCategoryGap="20%"
              >
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={100}
                  tick={{ fontSize: 11, fill: '#6B7280' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<FunnelTooltip />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} barSize={32}>
                  {FUNNEL_DATA.map((_entry, idx) => (
                    <Cell key={idx} fill={FUNNEL_COLORS[idx]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            {/* Conversion rates between steps */}
            <div className="mt-4 space-y-2">
              {FUNNEL_DATA.map((step, idx) => (
                <div key={step.name} className="flex items-center justify-between text-xs">
                  <span className="text-gray-600">{step.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">{step.value.toLocaleString()}</span>
                    {idx > 0 && (
                      <span className="text-gray-400 flex items-center gap-0.5">
                        <ArrowRight size={10} />
                        {step.pct}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Section 3: Email + WhatsApp ── */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Email Outreach */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-2 mb-5">
              <Mail size={18} style={{ color: '#2D8B6F' }} />
              <h2 className="text-lg font-semibold text-gray-900">Email Outreach</h2>
            </div>
            {/* Stats row */}
            <div className="grid grid-cols-4 gap-3 mb-5">
              {[
                { label: 'Sent', value: '342', icon: Send, color: '#6B7280' },
                { label: 'Opened', value: '256', sub: '74.8%', icon: Eye, color: '#2D8B6F' },
                { label: 'Clicked', value: '89', sub: '26%', icon: MousePointerClick, color: '#3B82F6' },
                { label: 'Bounced', value: '12', sub: '3.5%', icon: AlertCircle, color: '#EF4444' },
              ].map((s) => (
                <div key={s.label} className="bg-gray-50 rounded-lg p-3 text-center">
                  <s.icon size={14} className="mx-auto mb-1" style={{ color: s.color }} />
                  <div className="text-lg font-bold text-gray-900">{s.value}</div>
                  <div className="text-[10px] text-gray-500">
                    {s.label}
                    {s.sub && <span className="ml-1 font-medium" style={{ color: s.color }}>({s.sub})</span>}
                  </div>
                </div>
              ))}
            </div>
            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-xs font-medium text-gray-500 pb-2">Campaign</th>
                    <th className="text-right text-xs font-medium text-gray-500 pb-2">Sent</th>
                    <th className="text-right text-xs font-medium text-gray-500 pb-2">Open Rate</th>
                    <th className="text-right text-xs font-medium text-gray-500 pb-2">Click Rate</th>
                    <th className="text-right text-xs font-medium text-gray-500 pb-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {EMAIL_CAMPAIGNS.map((c) => (
                    <tr key={c.campaign} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="py-2.5 text-gray-800 font-medium">{c.campaign}</td>
                      <td className="py-2.5 text-right text-gray-600">{c.sent}</td>
                      <td className="py-2.5 text-right">
                        <span className="text-emerald-600 font-medium">{c.open}</span>
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="text-blue-600 font-medium">{c.click}</span>
                      </td>
                      <td className="py-2.5 text-right text-gray-400">{c.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* WhatsApp Outreach */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <div className="flex items-center gap-2 mb-5">
              <MessageCircle size={18} style={{ color: '#25D366' }} />
              <h2 className="text-lg font-semibold text-gray-900">WhatsApp Outreach</h2>
            </div>
            {/* Stats row */}
            <div className="grid grid-cols-4 gap-3 mb-5">
              {[
                { label: 'Sent', value: '218', icon: Send, color: '#6B7280' },
                { label: 'Delivered', value: '214', sub: '98.2%', icon: CheckCircle2, color: '#2D8B6F' },
                { label: 'Read', value: '187', sub: '85.8%', icon: Eye, color: '#3B82F6' },
                { label: 'Replied', value: '134', sub: '61.5%', icon: MessageSquare, color: '#8B5CF6' },
              ].map((s) => (
                <div key={s.label} className="bg-gray-50 rounded-lg p-3 text-center">
                  <s.icon size={14} className="mx-auto mb-1" style={{ color: s.color }} />
                  <div className="text-lg font-bold text-gray-900">{s.value}</div>
                  <div className="text-[10px] text-gray-500">
                    {s.label}
                    {s.sub && <span className="ml-1 font-medium" style={{ color: s.color }}>({s.sub})</span>}
                  </div>
                </div>
              ))}
            </div>
            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    <th className="text-left text-xs font-medium text-gray-500 pb-2">Template</th>
                    <th className="text-right text-xs font-medium text-gray-500 pb-2">Sent</th>
                    <th className="text-right text-xs font-medium text-gray-500 pb-2">Read Rate</th>
                    <th className="text-right text-xs font-medium text-gray-500 pb-2">Reply Rate</th>
                    <th className="text-right text-xs font-medium text-gray-500 pb-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {WHATSAPP_TEMPLATES.map((t) => (
                    <tr key={t.template} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                      <td className="py-2.5 text-gray-800 font-medium">{t.template}</td>
                      <td className="py-2.5 text-right text-gray-600">{t.sent}</td>
                      <td className="py-2.5 text-right">
                        <span className="text-emerald-600 font-medium">{t.read}</span>
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="text-purple-600 font-medium">{t.reply}</span>
                      </td>
                      <td className="py-2.5 text-right text-gray-400">{t.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── Section 4: Activity Feed ── */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-5">Recent Activity</h2>
          <div className="space-y-0">
            {ACTIVITY_FEED.map((item, idx) => {
              const cfg = ACTIVITY_CONFIG[item.type];
              return (
                <div key={idx} className="flex items-start gap-4 group relative">
                  {/* Timeline line */}
                  {idx < ACTIVITY_FEED.length - 1 && (
                    <div
                      className="absolute left-[15px] top-9 bottom-0 w-px"
                      style={{ background: '#E5E7EB' }}
                    />
                  )}
                  {/* Dot + icon */}
                  <div
                    className="relative z-10 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ background: `${cfg.color}15` }}
                  >
                    <cfg.Icon size={14} style={{ color: cfg.color }} />
                  </div>
                  {/* Content */}
                  <div className="flex-1 pb-5 border-b border-gray-50 group-last:border-0 group-last:pb-0">
                    <p className="text-sm text-gray-800">{item.text}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{item.time}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};

export default CpCrmDashboard;
