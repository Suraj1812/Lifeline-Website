/**
 * One line per wave for campaigns sent in waves (email health guards).
 * Renders nothing for ordinary campaigns.
 */
import type { EmailCampaign } from '../../../types/emailCampaign';

const pct = (v?: number) => (typeof v === 'number' ? `${(v * 100).toFixed(2)}%` : '');

export default function CampaignWaves({ campaign }: { campaign: Pick<EmailCampaign, 'waveState' | 'waveCount'> }) {
  const ws = campaign.waveState;
  if (!ws || !campaign.waveCount) return null;
  const keys = Object.keys(ws).sort((a, b) => Number(a) - Number(b));
  return (
    <div className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
      {keys.map((k) => {
        const w = ws[k];
        const label =
          w.status === 'sent' ? 'sent ✓' :
          w.status === 'sending' ? `sending (${Math.min(w.processed, w.leadCount)}/${w.leadCount})` :
          w.status === 'stopped' ? 'stopped' :
          w.check && !w.check.passed ? `held: ${w.check.rule} ${pct(w.check.value)}` : 'waiting';
        return (
          <div key={k} className="flex items-center justify-between gap-3">
            <span>Wave {Number(k) + 1} of {keys.length} · {w.leadCount} people</span>
            <span className={w.check && !w.check.passed ? 'text-amber-700 dark:text-amber-400 font-medium' : ''}>{label}</span>
          </div>
        );
      })}
    </div>
  );
}
