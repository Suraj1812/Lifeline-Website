/**
 * CRM Playbook Page
 * Simplified single-page reference: UTM link builder, attribution guide,
 * and quick-reference tables for follow-up timing and lead temperature.
 */
import { useState, useMemo } from "react";
import type { ReactNode } from "react";
import {
  Link2,
  Clock,
  Copy,
  Check,
  Mail,
  Phone,
  MessageSquare,
  Flame,
  ThermometerSun,
  Snowflake,
  AlertTriangle,
  Globe,
  TrendingUp,
  FileText,
  UserCheck,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Shared UI helpers
// ---------------------------------------------------------------------------

function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
      {children}
    </h3>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6 ${className}`}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section 1 – UTM Link Builder
// ---------------------------------------------------------------------------

const CHANNEL_LINK_TEMPLATES = [
  {
    channel: "Email",
    icon: Mail,
    color: "text-blue-500",
    bg: "bg-blue-50 dark:bg-blue-500/10",
    note: "Automatic — no action needed. Email links are auto-tracked with UTM params.",
    template: null,
  },
  {
    channel: "WhatsApp",
    icon: MessageSquare,
    color: "text-emerald-500",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
    note: "Add UTMs manually — without them, WhatsApp traffic shows as \"direct\".",
    template: "https://atlifeline.org/programs/YOUR-PROGRAM?utm_source=whatsapp&utm_medium=messaging&utm_campaign=YOUR-CAMPAIGN",
  },
  {
    channel: "Facebook / Instagram",
    icon: Globe,
    color: "text-blue-600",
    bg: "bg-blue-50 dark:bg-blue-600/10",
    note: "Add UTMs to any link posted or used in ads.",
    template: "https://atlifeline.org/programs/YOUR-PROGRAM?utm_source=facebook&utm_medium=social&utm_campaign=YOUR-CAMPAIGN",
  },
  {
    channel: "Google Ads",
    icon: TrendingUp,
    color: "text-amber-500",
    bg: "bg-amber-50 dark:bg-amber-500/10",
    note: "Set UTMs in your ad destination URL.",
    template: "https://atlifeline.org/programs/YOUR-PROGRAM?utm_source=google&utm_medium=cpc&utm_campaign=YOUR-CAMPAIGN",
  },
  {
    channel: "SMS",
    icon: Phone,
    color: "text-green-500",
    bg: "bg-green-50 dark:bg-green-500/10",
    note: "Same pattern as WhatsApp — UTMs on every link.",
    template: "https://atlifeline.org/programs/YOUR-PROGRAM?utm_source=sms&utm_medium=text&utm_campaign=YOUR-CAMPAIGN",
  },
];

const QUICK_DOS = [
  "Always add UTMs to WhatsApp, social, and ad links",
  "Use lowercase, hyphens for campaign names (e.g. dyh-feb-2026)",
  "Keep utm_source consistent per channel (e.g. always \"whatsapp\", not \"wa\" or \"WhatsApp\")",
];

const QUICK_DONTS = [
  "Forget UTMs on WhatsApp links (they show as \"direct\" traffic)",
  "Use spaces or special characters in UTM values",
  "Change UTM source names between campaigns (breaks reporting)",
];

function UTMLinkBuilder() {
  const [baseUrl, setBaseUrl] = useState("https://atlifeline.org");
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [campaign, setCampaign] = useState("");
  const [content, setContent] = useState("");
  const [term, setTerm] = useState("");
  const [copied, setCopied] = useState(false);

  const generatedUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (source) params.set("utm_source", source);
    if (medium) params.set("utm_medium", medium);
    if (campaign) params.set("utm_campaign", campaign);
    if (content) params.set("utm_content", content);
    if (term) params.set("utm_term", term);
    const qs = params.toString();
    return qs ? `${baseUrl}?${qs}` : baseUrl;
  }, [baseUrl, source, medium, campaign, content, term]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: select text
    }
  };

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-primary/40";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Base URL
          </label>
          <input
            className={inputClass}
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://atlifeline.org"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Source *
          </label>
          <input
            className={inputClass}
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="e.g. mailgun"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Medium *
          </label>
          <input
            className={inputClass}
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
            placeholder="e.g. email"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Campaign *
          </label>
          <input
            className={inputClass}
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
            placeholder="e.g. spring-2026-enrollment"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Content (optional)
          </label>
          <input
            className={inputClass}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="e.g. hero-cta"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
            Term (optional)
          </label>
          <input
            className={inputClass}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="e.g. wellness-programs"
          />
        </div>
      </div>

      {/* Generated URL */}
      <div className="flex items-center gap-2 bg-gray-50 dark:bg-dark-bg rounded-lg border border-gray-200 dark:border-dark-border p-3">
        <code className="flex-1 text-sm font-mono text-gray-800 dark:text-gray-200 break-all">
          {generatedUrl}
        </code>
        <button
          onClick={handleCopy}
          className="shrink-0 p-2 rounded-lg hover:bg-gray-200 dark:hover:bg-dark-bgSecondary transition-colors"
          title="Copy URL"
        >
          {copied ? (
            <Check className="w-4 h-4 text-green-500" />
          ) : (
            <Copy className="w-4 h-4 text-gray-400" />
          )}
        </button>
      </div>
    </div>
  );
}

function CopyableTemplate({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* fallback: user can select manually */ }
  };
  return (
    <div className="flex items-center gap-2 bg-gray-50 dark:bg-dark-bg rounded-lg border border-gray-200 dark:border-dark-border p-2 mt-2">
      <code className="flex-1 text-xs font-mono text-gray-700 dark:text-gray-300 break-all">
        {value}
      </code>
      <button
        onClick={handleCopy}
        className="shrink-0 p-1.5 rounded hover:bg-gray-200 dark:hover:bg-dark-bgSecondary transition-colors"
        title="Copy template"
      >
        {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-gray-400" />}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Section 2 – How Attribution Works
// ---------------------------------------------------------------------------

const ATTRIBUTION_CARDS = [
  {
    icon: Link2,
    title: "Links with UTMs",
    description: "When you share a link with UTM params, we automatically record the source when they visit",
    color: "text-brand-primary",
    bg: "bg-brand-primary/10",
  },
  {
    icon: Mail,
    title: "Email links",
    description: "All email links are auto-tracked — no action needed. Opens and clicks are recorded too",
    color: "text-blue-500",
    bg: "bg-blue-50 dark:bg-blue-500/10",
  },
  {
    icon: FileText,
    title: "Form submissions",
    description: "When someone fills a form, we create a lead and link it to their browsing history",
    color: "text-emerald-500",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
  },
  {
    icon: UserCheck,
    title: "Returning visitors",
    description: "If a tracked user comes back later, we recognize them and continue their journey",
    color: "text-purple-500",
    bg: "bg-purple-50 dark:bg-purple-500/10",
  },
];

const COMMON_MISTAKES = [
  "WhatsApp/social links without UTMs show as \"direct\" — always add UTMs",
  "Inconsistent source names (e.g. \"whatsapp\" vs \"wa\") splits your data",
  "Shortened URLs (bit.ly) strip UTMs unless you configure them",
];

// ---------------------------------------------------------------------------
// Section 3 – Quick Reference
// ---------------------------------------------------------------------------

const FOLLOW_UP_TIMING = [
  { trigger: "New lead", action: "First contact", timing: "Within 24h" },
  { trigger: "After contact", action: "Follow up", timing: "3 days" },
  { trigger: "Program inquiry", action: "Respond", timing: "Within 2 days" },
  { trigger: "Dormant 30+ days", action: "Re-engage", timing: "Send check-in" },
];

const LEAD_TEMPERATURE = [
  {
    temp: "Hot",
    icon: Flame,
    color: "text-red-500",
    score: "70+",
    meaning: "Active in 7 days",
    action: "Call immediately",
  },
  {
    temp: "Warm",
    icon: ThermometerSun,
    color: "text-amber-500",
    score: "30–69",
    meaning: "Active in 30 days",
    action: "Email within 48h",
  },
  {
    temp: "Cold",
    icon: Snowflake,
    color: "text-blue-500",
    score: "<30",
    meaning: "Inactive 30+ days",
    action: "Nurture sequence",
  },
];

// ---------------------------------------------------------------------------
// Main Page
// ---------------------------------------------------------------------------

export default function CRMPlaybookPage() {
  return (
    <div className="space-y-10">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          CRM Playbook
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Quick reference for link tracking, attribution, and lead follow-up
        </p>
      </div>

      {/* ================================================================= */}
      {/* Section 1 — UTM Link Builder                                      */}
      {/* ================================================================= */}
      <section className="space-y-6">
        <div className="flex items-center gap-2">
          <Link2 className="w-5 h-5 text-brand-primary" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            UTM Link Builder
          </h2>
        </div>

        {/* Builder tool */}
        <Card>
          <SectionHeading>Build a Tracked Link</SectionHeading>
          <UTMLinkBuilder />
        </Card>

        {/* Channel templates */}
        <Card>
          <SectionHeading>Copy-Paste Link Templates</SectionHeading>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Replace <code className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-dark-border text-xs font-mono">YOUR-PROGRAM</code> and{" "}
            <code className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-dark-border text-xs font-mono">YOUR-CAMPAIGN</code> with your actual values.
          </p>
          <div className="space-y-4">
            {CHANNEL_LINK_TEMPLATES.map((ch) => {
              const Icon = ch.icon;
              return (
                <div
                  key={ch.channel}
                  className="rounded-lg border border-gray-200 dark:border-dark-border p-4"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <div className={`p-1.5 rounded-lg ${ch.bg}`}>
                      <Icon className={`w-4 h-4 ${ch.color}`} />
                    </div>
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                      {ch.channel}
                    </h4>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {ch.note}
                  </p>
                  {ch.template && <CopyableTemplate value={ch.template} />}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Quick Rules */}
        <Card>
          <SectionHeading>Quick Rules</SectionHeading>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-sm font-semibold text-green-600 dark:text-green-400 mb-3 flex items-center gap-1.5">
                <Check className="w-4 h-4" /> Do
              </h4>
              <ul className="space-y-2">
                {QUICK_DOS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300"
                  >
                    <Check className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-red-600 dark:text-red-400 mb-3 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Don't
              </h4>
              <ul className="space-y-2">
                {QUICK_DONTS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-red-500 mt-0.5 shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      </section>

      {/* ================================================================= */}
      {/* Section 2 — How Attribution Works                                 */}
      {/* ================================================================= */}
      <section className="space-y-6">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-brand-primary" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            How Attribution Works
          </h2>
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-400 -mt-2">
          How we know where a lead came from
        </p>

        {/* 2x2 attribution cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ATTRIBUTION_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.title}>
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${card.bg} shrink-0`}>
                    <Icon className={`w-5 h-5 ${card.color}`} />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">
                      {card.title}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {card.description}
                    </p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>

        {/* Common Mistakes callout */}
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/5 p-5">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <h4 className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              Common Mistakes
            </h4>
          </div>
          <ul className="space-y-2">
            {COMMON_MISTAKES.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300"
              >
                <span className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ================================================================= */}
      {/* Section 3 — Quick Reference                                       */}
      {/* ================================================================= */}
      <section className="space-y-6">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-brand-primary" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Quick Reference
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card A: Follow-Up Timing */}
          <Card>
            <SectionHeading>Follow-Up Timing</SectionHeading>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-dark-border">
                    <th className="pb-3 pr-4 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                      Trigger
                    </th>
                    <th className="pb-3 pr-4 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                      Action
                    </th>
                    <th className="pb-3 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 font-medium">
                      Timing
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-dark-border">
                  {FOLLOW_UP_TIMING.map((row) => (
                    <tr key={row.trigger}>
                      <td className="py-3 pr-4 text-gray-700 dark:text-gray-300 font-medium">
                        {row.trigger}
                      </td>
                      <td className="py-3 pr-4 text-gray-600 dark:text-gray-400">
                        {row.action}
                      </td>
                      <td className="py-3 text-gray-600 dark:text-gray-400">
                        {row.timing}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Card B: Lead Temperature */}
          <Card>
            <SectionHeading>Lead Temperature</SectionHeading>
            <div className="space-y-3">
              {LEAD_TEMPERATURE.map((t) => {
                const Icon = t.icon;
                return (
                  <div
                    key={t.temp}
                    className="flex items-center gap-4 p-3 rounded-lg bg-gray-50 dark:bg-dark-bg"
                  >
                    <Icon className={`w-5 h-5 ${t.color} shrink-0`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-sm font-semibold ${t.color}`}>
                          {t.temp}
                        </span>
                        <span className="text-xs font-mono text-gray-500 dark:text-gray-400">
                          Score {t.score}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {t.meaning}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-gray-700 dark:text-gray-300 shrink-0">
                      {t.action}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
