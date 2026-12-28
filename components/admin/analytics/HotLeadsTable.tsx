/**
 * Hot leads table showing top-scored leads with their recent activity.
 */
import { Link } from 'react-router-dom';
import {
  Eye,
  Mail,
  MousePointerClick,
  FileText,
  ShoppingCart,
  User,
  Globe,
} from 'lucide-react';

interface LeadActivity {
  eventType: string;
  timestamp: string;
  pageUrl?: string;
}

interface HotLeadRow {
  id: string;
  name: string;
  email: string;
  score: number;
  temperature: string;
  stage: string;
  source: string;
  lastActivity?: LeadActivity;
}

interface Props {
  leads: HotLeadRow[];
  onViewJourney?: (lead: HotLeadRow) => void;
}

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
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

function getEventIcon(eventType: string) {
  switch (eventType) {
    case 'email_opened':
    case 'email_sent':
      return <Mail className="w-3.5 h-3.5" />;
    case 'email_clicked':
      return <MousePointerClick className="w-3.5 h-3.5" />;
    case 'page_viewed':
      return <Globe className="w-3.5 h-3.5" />;
    case 'form_submitted':
      return <FileText className="w-3.5 h-3.5" />;
    case 'checkout_started':
    case 'order_placed':
      return <ShoppingCart className="w-3.5 h-3.5" />;
    case 'user_signed_up':
      return <User className="w-3.5 h-3.5" />;
    default:
      return <Eye className="w-3.5 h-3.5" />;
  }
}

function formatEventType(eventType: string): string {
  return eventType
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getScoreColor(temperature: string): string {
  switch (temperature) {
    case 'hot':
      return 'text-red-500 dark:text-red-400';
    case 'warm':
      return 'text-amber-500 dark:text-amber-400';
    case 'cold':
    default:
      return 'text-blue-500 dark:text-blue-400';
  }
}

function getStageBadgeClasses(stage: string): string {
  switch (stage) {
    case 'new':
      return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300';
    case 'contacted':
      return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300';
    case 'qualified':
      return 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300';
    case 'enrolled':
      return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300';
    case 'lost':
      return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300';
    default:
      return 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300';
  }
}

export default function HotLeadsTable({ leads, onViewJourney }: Props) {
  if (leads.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-gray-400 dark:text-gray-500 text-sm">
        No hot leads found
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-dark-border">
            <th className="text-left pb-3 font-medium">Lead</th>
            <th className="text-right pb-3 font-medium">Score</th>
            <th className="text-left pb-3 font-medium">Stage</th>
            <th className="text-left pb-3 font-medium">Source</th>
            <th className="text-left pb-3 font-medium">Last Activity</th>
            <th className="text-right pb-3 font-medium"></th>
          </tr>
        </thead>
        <tbody className="text-sm">
          {leads.map((lead) => (
            <tr
              key={lead.id}
              onClick={onViewJourney ? () => onViewJourney(lead) : undefined}
              className={`border-b border-gray-100 dark:border-dark-border last:border-0
                hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors
                ${onViewJourney ? 'cursor-pointer' : ''}`}
            >
              {/* Name + email */}
              <td className="py-3">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{lead.name}</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-[180px]">
                    {lead.email}
                  </p>
                </div>
              </td>

              {/* Score */}
              <td className="py-3 text-right">
                <span className={`font-mono tabular-nums font-bold ${getScoreColor(lead.temperature)}`}>
                  {lead.score}
                </span>
              </td>

              {/* Stage badge */}
              <td className="py-3">
                <span
                  className={`inline-block px-2 py-0.5 rounded text-xs font-medium capitalize
                    ${getStageBadgeClasses(lead.stage)}`}
                >
                  {lead.stage}
                </span>
              </td>

              {/* Source */}
              <td className="py-3 text-gray-600 dark:text-gray-400 capitalize">
                {lead.source.replace(/_/g, ' ')}
              </td>

              {/* Last activity */}
              <td className="py-3">
                {lead.lastActivity ? (
                  <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
                    {getEventIcon(lead.lastActivity.eventType)}
                    <span className="text-xs">
                      {formatEventType(lead.lastActivity.eventType)}
                    </span>
                    <span className="text-xs text-gray-400 dark:text-gray-500">
                      {formatRelativeTime(lead.lastActivity.timestamp)}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-gray-400 dark:text-gray-500">
                    No activity
                  </span>
                )}
              </td>

              {/* Action */}
              <td className="py-3 text-right">
                {onViewJourney ? (
                  <button
                    onClick={(e) => { e.stopPropagation(); onViewJourney(lead); }}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Journey
                  </button>
                ) : (
                  <Link
                    to={`/admin/crm/leads/${lead.id}`}
                    className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    View
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
