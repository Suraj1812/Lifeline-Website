/**
 * Market Signal — daily "what the market is telling us" findings.
 *
 * One Firestore doc per day (id = YYYY-MM-DD) in `lifeline_market_signal`.
 * Written by the local nightly job (functions/scripts/ops/marketSignalPull.cjs +
 * the `market-signal` skill); read by /admin/market-signal.
 *
 * CONTRACT: this doc must never contain PHI. Quotes keep the customer's words but
 * carry no name, email or phone — identity travels only as a `SignalRef` that the
 * UI turns into a deep link.
 */

/** Which detector produced a finding. */
export type SignalDetector = 'language' | 'money' | 'market';

/** How much the finding should be trusted, and why (see `basis`). */
export type SignalConfidence = 'high' | 'medium' | 'low';

/** `watch` = note it; `act` = it should change something this week. */
export type SignalSeverity = 'watch' | 'act';

/** `new` today, or a previously-reported pattern that is still true. */
export type SignalStatus = 'new' | 'ongoing';

/** A pointer to the underlying record. No PHI — the UI resolves it to an admin URL. */
export interface SignalRef {
  kind: 'lead' | 'order' | 'booking' | 'enrollment' | 'form' | 'whatsapp';
  id: string;
}

/** A number, with the baseline it is being compared against. */
export interface MetricReceipt {
  kind: 'metric';
  label: string;
  current: number;
  baseline: number;
  /** Optional preformatted display values (e.g. "$4,800", "46%"). */
  currentDisplay?: string;
  baselineDisplay?: string;
  /** Human window description, e.g. "last 7d vs prior 28d". */
  window: string;
}

/** A verbatim customer phrase, de-identified. */
export interface QuoteReceipt {
  kind: 'quote';
  text: string;
  ref: SignalRef;
  /** Where the phrase came from, e.g. "lead.goal", "whatsapp inbound". */
  field?: string;
}

/** An outside-market citation. Required on every `market` finding. */
export interface SourceReceipt {
  kind: 'source';
  url: string;
  title?: string;
  /** ISO date the claim was observed. */
  observedAt: string;
}

export type SignalReceipt = MetricReceipt | QuoteReceipt | SourceReceipt;

export interface MarketSignalFinding {
  id: string;
  detector: SignalDetector;
  /** Must name a CHANGE, not a state. "Revenue was $X" is not a finding. */
  pattern: string;
  receipts: SignalReceipt[];
  /** The product or GTM decision this should affect. */
  soWhat: string;
  confidence: SignalConfidence;
  /** Why that confidence level — sample size, source quality, alternative explanations. */
  basis: string;
  severity: SignalSeverity;
  /** Stable hash of the claim, used to dedup against the trailing 14 days. */
  fingerprint: string;
  status: SignalStatus;
  /** Set when status === 'ongoing': the date this pattern was first reported. */
  ongoingSinceDate?: string;
}

/** A check the collector ran, so a quiet day can prove it looked. */
export interface SignalCheck {
  label: string;
  detector: SignalDetector;
  /** True when the check ran successfully (whether or not it found anything). */
  ok: boolean;
  /** Populated when ok === false — why this check could not run. */
  error?: string;
  /** How many candidate items the check considered. */
  examined?: number;
}

export interface MarketSignalWindows {
  /** ISO date (inclusive) the current window starts. */
  currentStart: string;
  /** ISO date (inclusive) the current window ends. */
  currentEnd: string;
  currentDays: number;
  baselineStart: string;
  baselineEnd: string;
  baselineDays: number;
  timezone: string;
}

export interface MarketSignalDoc {
  /** YYYY-MM-DD — same as the doc id. */
  date: string;
  generatedAt: string;
  windows: MarketSignalWindows;
  findings: MarketSignalFinding[];
  /** Every check that ran, including ones that found nothing. */
  checks: SignalCheck[];
  /**
   * Sources that failed this run (e.g. expired ADC, unreachable API).
   * Non-empty means the report is incomplete and the UI must say so.
   */
  degraded: string[];
  /** Capture gaps worth knowing about (no subscription cancel reason, etc.). */
  blindSpots: string[];
}

export const DETECTOR_LABELS: Record<SignalDetector, string> = {
  language: 'Language drift',
  money: 'Money & churn',
  market: 'Outside market',
};
