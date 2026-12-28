/**
 * Actionable leads table — shows leads with high-intent behavioral signals,
 * grouped by urgency (Act Now / Follow Up / Nurture), with compact mode
 * and inline quick-action buttons.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CreditCard,
  ShoppingCart,
  RefreshCw,
  BookOpen,
  Calendar,
  FileText,
  Heart,
  MousePointerClick,
  AlertTriangle,
  Globe,
  MailOpen,
  Clock,
  Phone,
  Mail,
  MessageCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type { ActionableLead, ActionableSignal, ActionableSignalTag } from '@/services/firestoreJourneyAnalytics';

interface Props {
  leads: ActionableLead[];
  compact?: boolean;
  maxItems?: number;
  onViewJourney?: (lead: ActionableLead) => void;
  onNavigateToLead?: (leadId: string) => void;
}

// ---------------------------------------------------------------------------
// Urgency group definitions
// ---------------------------------------------------------------------------

type UrgencyGroup = 'act_now' | 'follow_up' | 'nurture';

const URGENCY_TAGS: Record<UrgencyGroup, ActionableSignalTag[]> = {
  act_now: ['abandoned_checkout', 'pending_checkout', 'payment_issue', 'cart_abandoned'],
  follow_up: ['repeat_program_view', 'visited_enroll_page'],
  nurture: [
    'form_enquiry', 'email_engaged', 'selfcare_assessment', 'health_page_views',
    'email_opens', 'repeat_workshop_reg', 'overdue_followup',
  ],
};

const URGENCY_CONFIG: Record<UrgencyGroup, {
  label: string;
  badgeBg: string;
  badgeText: string;
  dotColor: string;
}> = {
  act_now: {
    label: 'Act Now',
    badgeBg: 'bg-red-100 dark:bg-red-900/30',
    badgeText: 'text-red-600 dark:text-red-400',
    dotColor: 'bg-red-500',
  },
  follow_up: {
    label: 'Follow Up',
    badgeBg: 'bg-amber-100 dark:bg-amber-900/30',
    badgeText: 'text-amber-600 dark:text-amber-400',
    dotColor: 'bg-amber-500',
  },
  nurture: {
    label: 'Nurture',
    badgeBg: 'bg-blue-100 dark:bg-blue-900/30',
    badgeText: 'text-blue-600 dark:text-blue-400',
    dotColor: 'bg-blue-500',
  },
};

function getLeadUrgencyGroup(lead: ActionableLead): UrgencyGroup {
  // Classify by the highest-priority signal
  for (const signal of lead.signals) {
    if (URGENCY_TAGS.act_now.includes(signal.tag)) return 'act_now';
  }
  for (const signal of lead.signals) {
    if (URGENCY_TAGS.follow_up.includes(signal.tag)) return 'follow_up';
  }
  return 'nurture';
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatRelativeTime(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function isWithin48Hours(dateStr: string): boolean {
  const date = new Date(dateStr);
  const now = new Date();
  return now.getTime() - date.getTime() < 48 * 60 * 60 * 1000;
}

// ---------------------------------------------------------------------------
// Signal display config
// ---------------------------------------------------------------------------

const SIGNAL_CONFIG: Record<ActionableSignalTag, {
  icon: typeof AlertCircle;
  colorClass: string;
  badgeBg: string;
}> = {
  abandoned_checkout:  { icon: CreditCard,      colorClass: 'text-red-500 dark:text-red-400',    badgeBg: 'bg-red-100 dark:bg-red-900/30' },
  pending_checkout:    { icon: AlertCircle,      colorClass: 'text-red-500 dark:text-red-400',    badgeBg: 'bg-red-100 dark:bg-red-900/30' },
  cart_abandoned:      { icon: ShoppingCart,      colorClass: 'text-red-500 dark:text-red-400',    badgeBg: 'bg-red-100 dark:bg-red-900/30' },
  repeat_program_view: { icon: RefreshCw,         colorClass: 'text-orange-500 dark:text-orange-400', badgeBg: 'bg-orange-100 dark:bg-orange-900/30' },
  visited_enroll_page: { icon: BookOpen,          colorClass: 'text-orange-500 dark:text-orange-400', badgeBg: 'bg-orange-100 dark:bg-orange-900/30' },
  repeat_workshop_reg: { icon: Calendar,          colorClass: 'text-orange-500 dark:text-orange-400', badgeBg: 'bg-orange-100 dark:bg-orange-900/30' },
  form_enquiry:        { icon: FileText,          colorClass: 'text-amber-500 dark:text-amber-400',   badgeBg: 'bg-amber-100 dark:bg-amber-900/30' },
  selfcare_assessment: { icon: Heart,             colorClass: 'text-amber-500 dark:text-amber-400',   badgeBg: 'bg-amber-100 dark:bg-amber-900/30' },
  email_engaged:       { icon: MousePointerClick, colorClass: 'text-amber-500 dark:text-amber-400',   badgeBg: 'bg-amber-100 dark:bg-amber-900/30' },
  payment_issue:       { icon: AlertTriangle,     colorClass: 'text-red-500 dark:text-red-400',       badgeBg: 'bg-red-100 dark:bg-red-900/30' },
  health_page_views:   { icon: Globe,             colorClass: 'text-gray-500 dark:text-gray-400',     badgeBg: 'bg-gray-100 dark:bg-gray-800' },
  email_opens:         { icon: MailOpen,           colorClass: 'text-gray-500 dark:text-gray-400',     badgeBg: 'bg-gray-100 dark:bg-gray-800' },
  overdue_followup:    { icon: Clock,             colorClass: 'text-gray-500 dark:text-gray-400',     badgeBg: 'bg-gray-100 dark:bg-gray-800' },
};

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function SignalBadge({ signal, compactMode }: { signal: ActionableSignal; compactMode?: boolean }) {
  const config = SIGNAL_CONFIG[signal.tag];
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${config.badgeBg} ${config.colorClass}`}>
        <Icon className="w-3 h-3 flex-shrink-0" />
        <span className="truncate">{signal.label}</span>
      </span>
      {!compactMode && signal.detail && (
        <span className="text-xs text-gray-400 dark:text-gray-500 truncate">
          {signal.detail}
        </span>
      )}
      <span className="text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap ml-auto">
        {formatRelativeTime(signal.timestamp)}
      </span>
    </div>
  );
}

function QuickActions({ lead }: { lead: ActionableLead }) {
  return (
    <div className="flex items-center gap-1">
      {lead.phone && (
        <a
          href={`tel:${lead.phone}`}
          onClick={(e) => e.stopPropagation()}
          className="p-1 rounded hover:bg-gray-100 dark:hover:bg-dark-bg text-gray-400 dark:text-gray-500
            hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          title={`Call ${lead.phone}`}
        >
          <Phone className="w-3.5 h-3.5" />
        </a>
      )}
      <a
        href={`mailto:${lead.email}`}
        onClick={(e) => e.stopPropagation()}
        className="p-1 rounded hover:bg-gray-100 dark:hover:bg-dark-bg text-gray-400 dark:text-gray-500
          hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
        title={`Email ${lead.email}`}
      >
        <Mail className="w-3.5 h-3.5" />
      </a>
      {lead.whatsappOptIn && lead.phone && (
        <a
          href={`https://wa.me/${lead.phone.replace(/[^\d+]/g, '')}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="p-1 rounded hover:bg-gray-100 dark:hover:bg-dark-bg text-green-500 dark:text-green-400
            hover:text-green-600 dark:hover:text-green-300 transition-colors"
          title="WhatsApp"
        >
          <MessageCircle className="w-3.5 h-3.5" />
        </a>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lead row component
// ---------------------------------------------------------------------------

function LeadRow({
  lead,
  isCompact,
  onViewJourney,
  onNavigateToLead,
}: {
  lead: ActionableLead;
  isCompact: boolean;
  onViewJourney?: (lead: ActionableLead) => void;
  onNavigateToLead?: (leadId: string) => void;
}) {
  const isRecentlyContacted = lead.lastContactedAt && isWithin48Hours(lead.lastContactedAt);

  const handleClick = () => {
    if (onNavigateToLead) {
      onNavigateToLead(lead.id);
    } else if (onViewJourney) {
      onViewJourney(lead);
    }
  };

  return (
    <tr
      onClick={handleClick}
      className={`border-b border-gray-100 dark:border-dark-border last:border-0
        hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors
        ${(onViewJourney || onNavigateToLead) ? 'cursor-pointer' : ''}`}
    >
      {/* Lead name + email + contacted indicator */}
      <td className="py-3 pr-4 align-top min-w-[160px]">
        <div>
          <p className="font-medium text-gray-900 dark:text-white">{lead.name}</p>
          <p className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-[180px]">
            {lead.email}
          </p>
          {isRecentlyContacted && (
            <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded text-xs
              bg-blue-50 dark:bg-blue-900/20 text-blue-500 dark:text-blue-400">
              <Phone className="w-2.5 h-2.5" />
              Contacted {formatRelativeTime(lead.lastContactedAt!)}
            </span>
          )}
        </div>
      </td>

      {/* Signals — compact shows only top signal, expanded shows all */}
      <td className="py-3 pr-4 align-top min-w-[220px]">
        <div className="flex flex-col gap-1.5">
          {isCompact ? (
            <SignalBadge signal={lead.topSignal} compactMode />
          ) : (
            lead.signals.map((signal, i) => (
              <SignalBadge key={`${signal.tag}-${i}`} signal={signal} />
            ))
          )}
        </div>
      </td>

      {/* Program */}
      <td className="py-3 pr-4 align-top text-gray-600 dark:text-gray-400">
        {lead.programTitle ? (
          <span className="text-sm">{lead.programTitle}</span>
        ) : (
          <span className="text-xs text-gray-400 dark:text-gray-500">-</span>
        )}
      </td>

      {/* Quick actions + nav */}
      <td className="py-3 text-right align-top whitespace-nowrap">
        <div className="flex items-center gap-1.5 justify-end">
          <QuickActions lead={lead} />
          {onViewJourney && (
            <button
              onClick={(e) => { e.stopPropagation(); onViewJourney(lead); }}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline ml-1"
            >
              Journey
            </button>
          )}
          <Link
            to={`/admin/crm/leads/${lead.id}`}
            onClick={(e) => e.stopPropagation()}
            className="text-xs font-medium text-gray-500 dark:text-gray-400 hover:underline"
          >
            CRM
          </Link>
        </div>
      </td>
    </tr>
  );
}

// ---------------------------------------------------------------------------
// Urgency group section (collapsible)
// ---------------------------------------------------------------------------

function UrgencySection({
  group,
  leads,
  isExpanded,
  onToggle,
  isCompact,
  onViewJourney,
  onNavigateToLead,
}: {
  group: UrgencyGroup;
  leads: ActionableLead[];
  isExpanded: boolean;
  onToggle: () => void;
  isCompact: boolean;
  onViewJourney?: (lead: ActionableLead) => void;
  onNavigateToLead?: (leadId: string) => void;
}) {
  const config = URGENCY_CONFIG[group];
  if (leads.length === 0) return null;

  return (
    <div className="mb-2 last:mb-0">
      {/* Section header */}
      <button
        onClick={onToggle}
        className="flex items-center gap-2 w-full py-2 px-1 text-left hover:bg-gray-50 dark:hover:bg-dark-bg
          rounded transition-colors"
      >
        {isExpanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
        )}
        <span className={`w-2 h-2 rounded-full ${config.dotColor}`} />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {config.label}
        </span>
        <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium
          ${config.badgeBg} ${config.badgeText}`}>
          {leads.length}
        </span>
      </button>

      {/* Lead rows */}
      {isExpanded && (
        <table className="w-full">
          <tbody className="text-sm">
            {leads.map((lead) => (
              <LeadRow
                key={lead.id}
                lead={lead}
                isCompact={isCompact}
                onViewJourney={onViewJourney}
                onNavigateToLead={onNavigateToLead}
              />
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function ActionableLeadsTable({
  leads,
  compact = true,
  maxItems = 5,
  onViewJourney,
  onNavigateToLead,
}: Props) {
  const [isExpandedView, setIsExpandedView] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<UrgencyGroup, boolean>>({
    act_now: true,
    follow_up: false,
    nurture: false,
  });

  // Positive empty state
  if (leads.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 text-center px-4">
        <CheckCircle2 className="w-10 h-10 text-green-500 dark:text-green-400 mb-3" />
        <p className="text-green-600 dark:text-green-400 text-sm font-medium">
          No urgent actions today
        </p>
        <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">
          All leads are on track. Check back later for new high-intent signals.
        </p>
      </div>
    );
  }

  // Group leads by urgency
  const grouped: Record<UrgencyGroup, ActionableLead[]> = {
    act_now: [],
    follow_up: [],
    nurture: [],
  };

  for (const lead of leads) {
    const group = getLeadUrgencyGroup(lead);
    grouped[group].push(lead);
  }

  const toggleGroup = (group: UrgencyGroup) => {
    setExpandedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  // In compact mode, limit total visible leads across groups
  const isCompact = compact && !isExpandedView;
  let displayGroups = grouped;

  if (isCompact) {
    let remaining = maxItems;
    const limited: Record<UrgencyGroup, ActionableLead[]> = {
      act_now: [],
      follow_up: [],
      nurture: [],
    };
    for (const group of ['act_now', 'follow_up', 'nurture'] as UrgencyGroup[]) {
      if (remaining <= 0) break;
      limited[group] = grouped[group].slice(0, remaining);
      remaining -= limited[group].length;
    }
    displayGroups = limited;
  }

  const totalDisplayed = displayGroups.act_now.length + displayGroups.follow_up.length + displayGroups.nurture.length;
  const hasMoreToShow = totalDisplayed < leads.length;

  return (
    <div className="overflow-x-auto">
      {/* Column headers */}
      <div className="flex items-center gap-4 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400
        border-b border-gray-200 dark:border-dark-border pb-2 mb-1 px-1">
        <span className="flex-1 min-w-[160px] font-medium">Lead</span>
        <span className="flex-1 min-w-[220px] font-medium">Reason</span>
        <span className="w-[120px] font-medium">Program</span>
        <span className="w-[140px] text-right font-medium">Actions</span>
      </div>

      {/* Urgency sections */}
      {(['act_now', 'follow_up', 'nurture'] as UrgencyGroup[]).map((group) => (
        <UrgencySection
          key={group}
          group={group}
          leads={displayGroups[group]}
          isExpanded={expandedGroups[group]}
          onToggle={() => toggleGroup(group)}
          isCompact={isCompact}
          onViewJourney={onViewJourney}
          onNavigateToLead={onNavigateToLead}
        />
      ))}

      {/* Expand/collapse toggle in compact mode */}
      {compact && hasMoreToShow && !isExpandedView && (
        <button
          onClick={() => {
            setIsExpandedView(true);
            // Expand all groups when viewing all
            setExpandedGroups({ act_now: true, follow_up: true, nurture: true });
          }}
          className="w-full mt-2 py-2 text-center text-xs font-medium text-blue-600 dark:text-blue-400
            hover:bg-blue-50 dark:hover:bg-blue-900/10 rounded transition-colors"
        >
          View all {leads.length} leads
        </button>
      )}

      {compact && isExpandedView && (
        <button
          onClick={() => {
            setIsExpandedView(false);
            setExpandedGroups({ act_now: true, follow_up: false, nurture: false });
          }}
          className="w-full mt-2 py-2 text-center text-xs font-medium text-gray-500 dark:text-gray-400
            hover:bg-gray-50 dark:hover:bg-dark-bg rounded transition-colors"
        >
          Show fewer
        </button>
      )}
    </div>
  );
}
