/**
 * Engagement Tab — Post-enrollment app engagement analytics.
 * Shows program health, weekly retention, and per-user drill-down.
 */
import { useMemo } from 'react';
import { Activity, Users, Target, Flame, Award, ArrowLeft, ChevronRight, Calendar } from 'lucide-react';
import AnalyticsCard from '@/components/admin/analytics/AnalyticsCard';
import type { ProgramEngagement, UserEngagement } from '@/services/firestoreJourneyAnalytics';

interface EngagementTabProps {
  programEngagement: ProgramEngagement[];
  isLoading: boolean;
  onDrillDown: (programSlug: string) => void;
  userEngagement?: UserEngagement[];
  selectedProgram?: string;
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      {/* Table skeleton */}
      <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-6">
        <div className="h-4 w-32 bg-gray-200 dark:bg-dark-border rounded animate-pulse mb-4" />
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex gap-4">
              <div className="h-4 w-40 bg-gray-200 dark:bg-dark-border rounded animate-pulse" />
              <div className="h-4 w-16 bg-gray-100 dark:bg-dark-border/60 rounded animate-pulse" />
              <div className="h-4 w-16 bg-gray-100 dark:bg-dark-border/60 rounded animate-pulse" />
              <div className="h-4 w-16 bg-gray-100 dark:bg-dark-border/60 rounded animate-pulse" />
              <div className="h-4 w-16 bg-gray-100 dark:bg-dark-border/60 rounded animate-pulse" />
              <div className="h-4 w-16 bg-gray-100 dark:bg-dark-border/60 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
      {/* Chart skeleton */}
      <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-6">
        <div className="h-4 w-40 bg-gray-200 dark:bg-dark-border rounded animate-pulse mb-4" />
        <div className="space-y-2">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-6 bg-gray-100 dark:bg-dark-border/60 rounded animate-pulse" style={{ width: `${90 - i * 10}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Active-rate color helper
// ---------------------------------------------------------------------------

function activeRateColor(active: number, total: number): string {
  if (total === 0) return 'text-gray-400 dark:text-gray-500';
  const pct = active / total;
  if (pct > 0.6) return 'text-green-600 dark:text-green-400';
  if (pct >= 0.3) return 'text-amber-600 dark:text-amber-400';
  return 'text-red-500 dark:text-red-400';
}

// ---------------------------------------------------------------------------
// Retention bar color (gradient from green to red)
// ---------------------------------------------------------------------------

function retentionBarColor(pct: number): string {
  if (pct >= 70) return 'bg-green-500';
  if (pct >= 50) return 'bg-green-400';
  if (pct >= 35) return 'bg-amber-400';
  if (pct >= 20) return 'bg-amber-500';
  return 'bg-red-500';
}

// ---------------------------------------------------------------------------
// Status badge for user roster
// ---------------------------------------------------------------------------

function StatusBadge({ isActive, daysCompleted, totalDays }: { isActive: boolean; daysCompleted: number; totalDays: number }) {
  // NOTE: Completed state hidden for now — re-enable when per-program metrics are defined
  // const completed = daysCompleted >= totalDays;
  // if (completed) {
  //   return (
  //     <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400">
  //       <span aria-hidden="true">&#10003;</span> Completed
  //     </span>
  //   );
  // }

  if (isActive) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" /> Active
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-gray-800/40 text-gray-600 dark:text-gray-400">
      <span className="w-1.5 h-1.5 rounded-full bg-gray-400 dark:bg-gray-500 inline-block" /> Inactive
    </span>
  );
}

// ---------------------------------------------------------------------------
// Format helpers
// ---------------------------------------------------------------------------

function formatDate(dateStr: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function daysAgo(dateStr: string): string {
  if (!dateStr) return '-';
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24));
  if (diff === 0) return 'Today';
  if (diff === 1) return '1 day ago';
  return `${diff} days ago`;
}

// ---------------------------------------------------------------------------
// Program Engagement Summary Table
// ---------------------------------------------------------------------------

function ProgramHealthTable({
  data,
  onDrillDown,
}: {
  data: ProgramEngagement[];
  onDrillDown: (slug: string) => void;
}) {
  if (data.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-gray-400 dark:text-gray-500">
        No enrollment data yet
      </div>
    );
  }

  return (
    <div className="overflow-x-auto -mx-6 px-6">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-dark-border">
            <th className="pb-2 pr-4 font-medium">Program</th>
            <th className="pb-2 pr-4 font-medium text-right">
              <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" /> Enrolled</span>
            </th>
            <th className="pb-2 pr-4 font-medium text-right">
              <span className="inline-flex items-center gap-1"><Activity className="w-3 h-3" /> Active in App</span>
            </th>
            <th className="pb-2 font-medium text-right">
              <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> Last Login</span>
            </th>
            {/* HIDDEN: Re-enable when per-program metrics are defined
            <th className="pb-2 pr-4 font-medium text-right">
              <span className="inline-flex items-center gap-1"><Target className="w-3 h-3" /> Completed</span>
            </th>
            <th className="pb-2 pr-4 font-medium text-right">Avg Days</th>
            <th className="pb-2 pr-4 font-medium text-right">
              <span className="inline-flex items-center gap-1"><Flame className="w-3 h-3" /> Avg Streak</span>
            </th>
            <th className="pb-2 font-medium text-right">
              <span className="inline-flex items-center gap-1"><Award className="w-3 h-3" /> Avg Points</span>
            </th>
            */}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50 dark:divide-dark-border/50">
          {data.map((prog) => {
            const activePct = prog.totalEnrolled > 0 ? prog.activeCount / prog.totalEnrolled : 0;
            return (
              <tr
                key={prog.programSlug}
                onClick={() => onDrillDown(prog.programSlug)}
                className="cursor-pointer hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors group"
              >
                <td className="py-3 pr-4 font-medium text-gray-900 dark:text-white">
                  <div className="flex items-center gap-2">
                    <span>{prog.programName}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-gray-300 dark:text-gray-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </td>
                <td className="py-3 pr-4 text-right font-mono tabular-nums text-gray-700 dark:text-gray-300">
                  {prog.totalEnrolled}
                </td>
                <td className={`py-3 pr-4 text-right font-mono tabular-nums font-medium ${activeRateColor(prog.activeCount, prog.totalEnrolled)}`}>
                  {prog.activeCount}
                  <span className="text-xs ml-1 font-normal">
                    ({prog.totalEnrolled > 0 ? `${(activePct * 100).toFixed(0)}%` : '-'})
                  </span>
                </td>
                <td className="py-3 text-right text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                  {prog.lastLoginDate ? daysAgo(prog.lastLoginDate) : '-'}
                </td>
                {/* HIDDEN: Re-enable when per-program metrics are defined
                <td className="py-3 pr-4 text-right font-mono tabular-nums text-gray-700 dark:text-gray-300">
                  {prog.completedCount}
                </td>
                <td className="py-3 pr-4 text-right font-mono tabular-nums text-gray-700 dark:text-gray-300">
                  {prog.avgDaysCompleted.toFixed(1)}
                </td>
                <td className="py-3 pr-4 text-right font-mono tabular-nums text-gray-700 dark:text-gray-300">
                  {prog.avgStreak.toFixed(1)}
                </td>
                <td className="py-3 text-right font-mono tabular-nums text-gray-700 dark:text-gray-300">
                  {prog.avgWellnessPoints.toFixed(0)}
                </td>
                */}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Weekly Retention Chart (pure CSS horizontal bars)
// ---------------------------------------------------------------------------

function WeeklyRetentionChart({ retention, programName }: { retention: number[]; programName: string }) {
  if (retention.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-gray-400 dark:text-gray-500">
        No retention data available for {programName}.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
        Showing retention for <span className="font-medium text-gray-700 dark:text-gray-300">{programName}</span>
      </p>
      {retention.map((pct, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="text-xs text-gray-500 dark:text-gray-400 w-14 text-right font-mono tabular-nums shrink-0">
            Week {i + 1}
          </span>
          <div className="flex-1 h-6 bg-gray-100 dark:bg-dark-bg rounded overflow-hidden relative">
            <div
              className={`h-full ${retentionBarColor(pct)} rounded transition-all duration-500`}
              style={{ width: `${Math.max(pct, 2)}%` }}
            />
          </div>
          <span className="text-xs font-mono tabular-nums w-12 text-right font-medium text-gray-700 dark:text-gray-300 shrink-0">
            {pct.toFixed(0)}%
          </span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// User Drill-Down Roster
// ---------------------------------------------------------------------------

function UserRoster({
  users,
  programName,
  onBack,
}: {
  users: UserEngagement[];
  programName: string;
  onBack: () => void;
}) {
  const sorted = useMemo(
    () => [...users].sort((a, b) => new Date(b.lastActiveDate).getTime() - new Date(a.lastActiveDate).getTime()),
    [users],
  );

  return (
    <AnalyticsCard
      title={`${programName} - User Progress`}
      helpKey="engagementUserRoster"
      action={
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to summary
        </button>
      }
    >
      {sorted.length === 0 ? (
        <div className="py-12 text-center text-sm text-gray-400 dark:text-gray-500">
          No user engagement data for this program.
        </div>
      ) : (
        <div className="overflow-x-auto -mx-6 px-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-dark-border">
                <th className="pb-2 pr-4 font-medium">Name</th>
                <th className="pb-2 pr-4 font-medium">Enrolled Date</th>
                <th className="pb-2 pr-4 font-medium">Last App Login</th>
                <th className="pb-2 font-medium">Status</th>
                {/* HIDDEN: Re-enable when per-program metrics are defined
                <th className="pb-2 pr-4 font-medium">Progress</th>
                <th className="pb-2 pr-4 font-medium text-right">
                  <span className="inline-flex items-center gap-1"><Flame className="w-3 h-3" /> Streak</span>
                </th>
                <th className="pb-2 pr-4 font-medium text-right">
                  <span className="inline-flex items-center gap-1"><Award className="w-3 h-3" /> Points</span>
                </th>
                */}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-dark-border/50">
              {sorted.map((user) => {
                // NOTE: progressPct kept for when Progress column is re-enabled
                // const progressPct = user.totalDays > 0 ? (user.daysCompleted / user.totalDays) * 100 : 0;
                return (
                  <tr key={user.odspId} className="hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-gray-900 dark:text-white">{user.name || 'Unknown'}</div>
                      <div className="text-xs text-gray-400 dark:text-gray-500 truncate max-w-[180px]">{user.email}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-gray-600 dark:text-gray-400 whitespace-nowrap">
                      {formatDate(user.enrolledAt)}
                    </td>
                    <td className="py-3 pr-4 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      {daysAgo(user.lastActiveDate)}
                    </td>
                    <td className="py-3">
                      <StatusBadge
                        isActive={user.isActive}
                        daysCompleted={user.daysCompleted}
                        totalDays={user.totalDays}
                      />
                    </td>
                    {/* HIDDEN: Re-enable when per-program metrics are defined
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2 min-w-[140px]">
                        <div className="flex-1 h-2 bg-gray-100 dark:bg-dark-bg rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full transition-all duration-300"
                            style={{ width: `${Math.min(progressPct, 100)}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono tabular-nums text-gray-500 dark:text-gray-400 whitespace-nowrap">
                          {user.daysCompleted}/{user.totalDays}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-gray-700 dark:text-gray-300">
                      {user.currentStreak}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-gray-700 dark:text-gray-300">
                      {user.totalWellnessPoints.toLocaleString()}
                    </td>
                    */}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AnalyticsCard>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function EngagementTab({
  programEngagement,
  isLoading,
  onDrillDown,
  userEngagement,
  selectedProgram,
}: EngagementTabProps) {
  // Find the selected program data for retention chart
  const selectedProgramData = useMemo(() => {
    if (selectedProgram) {
      return programEngagement.find((p) => p.programSlug === selectedProgram);
    }
    return programEngagement.length > 0 ? programEngagement[0] : undefined;
  }, [programEngagement, selectedProgram]);

  // Find program name for user roster heading
  const selectedProgramName = useMemo(() => {
    if (!selectedProgram) return '';
    return (
      programEngagement.find((p) => p.programSlug === selectedProgram)?.programName ||
      selectedProgram
    );
  }, [programEngagement, selectedProgram]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  // When drill-down is active (userEngagement provided), show the user roster
  if (userEngagement && selectedProgram) {
    return (
      <div className="space-y-6">
        <UserRoster
          users={userEngagement}
          programName={selectedProgramName}
          onBack={() => onDrillDown('')}
        />

        {/* Still show retention for the selected program below the roster */}
        {selectedProgramData && selectedProgramData.retentionByWeek.length > 0 && (
          <AnalyticsCard title="Weekly Retention" helpKey="engagementRetention">
            <WeeklyRetentionChart
              retention={selectedProgramData.retentionByWeek}
              programName={selectedProgramData.programName}
            />
          </AnalyticsCard>
        )}
      </div>
    );
  }

  // Default: summary view
  return (
    <div className="space-y-6">
      {/* Program Health Table */}
      <AnalyticsCard
        title="Program Health"
        helpKey="engagementProgramHealth"
      >
        <ProgramHealthTable data={programEngagement} onDrillDown={onDrillDown} />
      </AnalyticsCard>

      {/* Weekly Retention Chart */}
      {selectedProgramData && selectedProgramData.retentionByWeek.length > 0 && (
        <AnalyticsCard title="Weekly Retention" helpKey="engagementRetention">
          <WeeklyRetentionChart
            retention={selectedProgramData.retentionByWeek}
            programName={selectedProgramData.programName}
          />
        </AnalyticsCard>
      )}
    </div>
  );
}
