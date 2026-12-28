import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Check, CircleAlert, Clock3, Send } from 'lucide-react';
import type { BlogAction, BlogPost } from '@/types/blog';
import { publicationIssues } from '@/blog/core/validation';
import { isLocalBlog } from '@/services/blogLocalApi';
import StudioDialog from '@/components/admin/blog/StudioDialog';
import { designChecks, designOwnChrome } from '@/blog/importHtml';
import { listJoin } from '@/components/admin/blog/readiness';

export interface PublishExtra { scheduledFor?: string; significantUpdate?: boolean }
interface Props { post: BlogPost; dirty: boolean; busy: boolean; onAction: (action: BlogAction, extra?: PublishExtra) => void; onEditHtml: () => void }
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
// Writers publish their own articles; the only guard is a confirm naming the article and its address.
export default function PublishPanel({ post, dirty, busy, onAction, onEditHtml }: Props) {
  const [scheduledFor, setScheduledFor] = useState(''), [confirming, setConfirming] = useState(false), [significant, setSignificant] = useState(false), [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const saved = post.current.content, issues = publicationIssues(saved), live = post.published, currentIsLive = live?.revisionId === post.current.id;
  const title = saved.title || 'Untitled story', address = `${location.host.replace(/^www\./, '')}/blog/${saved.slug}`;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone, blocked = busy || dirty;
  // A warning only: the owner chose not to block publishing on the design's own header, menu or footer.
  const ownChrome = useMemo(() => saved.sourceHtml !== undefined ? designOwnChrome(saved.sourceHtml) : [], [saved.sourceHtml]);
  // Also warnings only: the design's scripts, embedded images and share links.
  const checks = useMemo(() => saved.sourceHtml !== undefined ? designChecks(saved.sourceHtml) : [], [saved.sourceHtml]);
  const status = live ? currentIsLive ? `Live since ${when(live.publishedAt)}` : 'Live · your latest edits aren’t published yet' : post.scheduledFor ? `Scheduled for ${when(post.scheduledFor)}` : 'Not published yet';
  return <div className="publish-panel">
    <ul className="checklist">
      <li className={dirty ? 'is-missing' : 'is-ready'}>{dirty ? <CircleAlert size={16} /> : <Check size={16} />}{dirty ? 'Unsaved changes. Save before publishing.' : 'All changes saved'}</li>
      <li className={issues.length ? 'is-missing' : 'is-ready'}>{issues.length ? <CircleAlert size={16} /> : <Check size={16} />}{issues.length ? `${issues.length} ${issues.length === 1 ? 'detail' : 'details'} to complete` : 'Article details complete'}</li>
      <li className={live ? 'is-ready' : ''}>{live ? <Check size={16} /> : <Clock3 size={16} />}{status}</li>
    </ul>
    {issues.length > 0 && <ul className="issue-list">{issues.map(issue => <li key={issue}>{issue}</li>)}</ul>}
    {!currentIsLive && <div className="publish-actions">
      <button className="button primary full" disabled={blocked || issues.length > 0} onClick={() => { setSignificant(false); setConfirming(true); }}><Send size={16} />{live ? 'Publish changes…' : 'Publish…'}</button>
      <label>Schedule for later <span className="field-hint">Time zone: {timeZone}</span><input type="datetime-local" value={scheduledFor} onChange={event => setScheduledFor(event.target.value)} /></label>
      <button className="button full" disabled={blocked || issues.length > 0 || !scheduledFor} onClick={() => onAction('schedule', { scheduledFor: new Date(scheduledFor).toISOString() })}><Clock3 size={16} />Schedule</button>
    </div>}
    {post.scheduledFor && <div className="inline-note">Scheduled for {when(post.scheduledFor)} ({timeZone}).<p>{isLocalBlog ? 'The local server must be running. Missed times publish when it restarts.' : 'It publishes automatically within a minute of that time.'}</p><button className="text-button" disabled={blocked} onClick={() => onAction('cancel_schedule')}>Cancel schedule</button></div>}
    {live && <div className="live-card">
      <a href={`/blog/${live.content.slug}`} target="_blank" rel="noreferrer">View live article<ArrowUpRight size={15} /></a>
      {!currentIsLive && <p>Your newest saved edits aren’t live yet. Choose Publish changes to update the article.</p>}
      {confirmUnpublish ? <div className="inline-confirm" role="group" aria-label="Confirm unpublish"><p>Unpublish “{live.content.title || title}”? Its URL will show ‘removed’ to readers.</p><div className="button-row"><button className="button danger-button" disabled={busy} onClick={() => { setConfirmUnpublish(false); onAction('unpublish'); }}>Unpublish</button><button className="button" onClick={() => setConfirmUnpublish(false)}>Keep it live</button></div></div>
        : <button className="text-button danger" disabled={blocked} onClick={() => setConfirmUnpublish(true)}>Unpublish…</button>}
    </div>}
    <div className="workflow-footnote"><p>Published articles appear on the blog page and in the homepage’s latest articles. After publishing, the Share tab prepares Medium, LinkedIn and newsletter drafts.</p><div className="footnote-links"><a href="/blog" target="_blank" rel="noreferrer">Blog page<ArrowUpRight size={14} /></a><a href="/#blogs" target="_blank" rel="noreferrer">Homepage’s latest articles<ArrowUpRight size={14} /></a></div></div>
    <StudioDialog open={confirming} title={`Publish “${title}”?`} onCancel={() => setConfirming(false)} actions={<><button className="button primary" disabled={busy} onClick={() => { setConfirming(false); onAction('publish', live ? { significantUpdate: significant } : undefined); }}>Publish now</button><button className="button" onClick={() => setConfirming(false)}>Cancel</button></>}>
      <p className="dialog-address">{address}</p>
      <p>{live ? 'Your saved changes replace the live article.' : 'It appears on the blog and in the homepage’s latest articles straight away.'}</p>
      {ownChrome.length > 0 && <p className="dialog-warning" role="status">This design has its own {listJoin(ownChrome)}, so readers will see them twice. <button type="button" className="link-button" onClick={() => { setConfirming(false); onEditHtml(); }}>Edit HTML</button></p>}
      {checks.map(check => <p key={check} className="dialog-warning">{check}</p>)}
      <p><a href={`/admin/blog/preview/${post.id}`} target="_blank" rel="noreferrer">Preview the saved version<ArrowUpRight size={14} /></a></p>
      {live && <label className="checkbox-field"><input type="checkbox" checked={significant} onChange={event => setSignificant(event.target.checked)} /><span>This is a significant update (changes the ‘Updated’ date)<small>Tick this for new advice or corrected facts, not for typos.</small></span></label>}
    </StudioDialog>
  </div>;
}
