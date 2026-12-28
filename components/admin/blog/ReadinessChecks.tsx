import React from 'react';
import { Check, CircleAlert, Lightbulb } from 'lucide-react';
import type { ReadinessCheck } from '@/components/admin/blog/readiness';

// Suggestions only: none of these stop an article from being published.
export default function ReadinessChecks({ checks }: { checks: ReadinessCheck[] }) {
  const required = checks.filter(check => !check.hintOnly), ready = required.filter(check => check.passed).length;
  return <details className="readiness" open>
    <summary><span className="readiness-title">Search & AI readiness</span><span className="readiness-score">{ready} of {required.length} ready</span></summary>
    <ul>{checks.map(check => <li key={check.id} className={check.passed ? 'is-ready' : check.hintOnly ? 'is-hint' : 'is-missing'} data-check={check.id}>
      {check.passed ? <Check size={16} aria-hidden="true" /> : check.hintOnly ? <Lightbulb size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
      <div><strong>{check.label}<span className="visually-hidden">{check.passed ? ': ready' : check.hintOnly ? ': tip' : ': needs work'}</span></strong>{!check.passed && check.fix && <p>{check.fix}</p>}{!check.passed && check.items?.length ? <ul className="check-items">{check.items.map(item => <li key={item}>{item}</li>)}</ul> : null}</div>
    </li>)}</ul>
    <p className="field-hint">These help the article show up in Google and AI answers. They never stop you from publishing.</p>
  </details>;
}
