import React, { useEffect, useRef } from 'react';
import { X, Save } from 'lucide-react';
import ArticleSettings from '@/components/admin/blog/ArticleSettings';
import PublishPanel, { type PublishExtra } from '@/components/admin/blog/PublishPanel';
import PerformancePanel from '@/components/admin/blog/PerformancePanel';
import DistributionPanel from '@/components/admin/blog/DistributionPanel';
import { ToastOutlet } from '@/contexts/ToastContext';
import type { BlogAction, BlogActor, BlogAuditEntry, BlogAuthor, BlogContent, BlogDestinations, BlogPost } from '@/types/blog';

export type StoryPanelTab = 'details' | 'publish' | 'performance' | 'history' | 'share';
export const STORY_PANEL_TABS: Record<StoryPanelTab, string> = { details: 'Details & SEO', publish: 'Publish', performance: 'Performance', history: 'History', share: 'Share' };
interface Props {
  open: boolean; tab: StoryPanelTab; post: BlogPost; content: BlogContent; actor: BlogActor; authors: BlogAuthor[]; destinations: BlogDestinations | null;
  busy: boolean; dirty: boolean; articleDirty: boolean; error: string; onClose: () => void; onTab: (tab: StoryPanelTab) => void;
  onContent: (content: BlogContent) => void; onUpdateContent: (update: (current: BlogContent) => BlogContent) => void; onAuthorCreated: (author: BlogAuthor) => void; onChannelDirty: (dirty: boolean) => void;
  onAction: (action: BlogAction, extra?: PublishExtra) => void; onEditHtml: () => void;
}
// History in plain words. submit/approve/request_changes come from the retired review step.
const HISTORY_LABELS: Record<string, string> = { created: 'Created', save: 'Saved', publish: 'Published', schedule: 'Scheduled', cancel_schedule: 'Schedule cancelled', unpublish: 'Unpublished', moved_to_trash: 'Moved to trash', restored: 'Restored', submit: 'Marked ready', approve: 'Signed off', request_changes: 'Changes asked for' };
const historyLabel = (entry: BlogAuditEntry) => HISTORY_LABELS[entry.action] ?? entry.action.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase());
export default function StoryPanel({ open, tab, post, content, actor, authors, destinations, busy, dirty, articleDirty, error, onClose, onTab, onContent, onUpdateContent, onAuthorCreated, onChannelDirty, onAction, onEditHtml }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current?.close();
  }, [open]);
  const canWrite = actor.capabilities.includes('write');
  return <dialog ref={dialog} className="story-drawer" aria-labelledby="story-panel-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="drawer-shell"><header className="drawer-header"><div><span className="eyebrow drawer-story-title">{content.title || 'Untitled story'}</span><h2 id="story-panel-title">{STORY_PANEL_TABS[tab]}</h2></div><button className="icon-button" aria-label="Close panel" onClick={onClose}><X size={21} /></button></header>
      <div className="drawer-tabs" role="tablist" aria-label="Article settings">{(Object.keys(STORY_PANEL_TABS) as StoryPanelTab[]).map(item => <button role="tab" aria-selected={tab === item} key={item} onClick={() => onTab(item)}>{STORY_PANEL_TABS[item]}</button>)}</div>
      <div className="drawer-content">
        {error && <p role="alert" className="inline-note">{error}</p>}
        {tab === 'details' && <ArticleSettings content={content} postId={post.id} isLive={Boolean(post.published)} disabled={!canWrite || busy} authors={authors} destinations={destinations} actorId={actor.id} onChange={onContent} onUpdate={onUpdateContent} onAuthorCreated={onAuthorCreated} />}
        {tab === 'publish' && <PublishPanel post={post} dirty={dirty} busy={busy} onAction={onAction} onEditHtml={onEditHtml} />}
        {tab === 'performance' && <PerformancePanel post={post} />}
        {tab === 'history' && <div className="history-panel"><p className="muted">Everything that has happened to this article, newest first.</p><ol>{post.audit.map(entry => <li key={entry.id}><span className="history-dot" /><div><strong>{historyLabel(entry)}</strong><p>{entry.actorName} · {new Date(entry.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>{entry.note && <blockquote>{entry.note}</blockquote>}</div></li>)}</ol></div>}
        {tab === 'share' && open && <DistributionPanel post={post} actorId={actor.id} canWrite={canWrite} onDirtyChange={onChannelDirty} />}
      </div>
      <footer className="drawer-footer"><span className={`save-state ${articleDirty ? 'is-unsaved' : ''}`}>{articleDirty ? 'Unsaved changes' : 'All changes saved'}</span>{canWrite && <button className="button primary" disabled={busy || !articleDirty} onClick={() => onAction('save')}><Save size={15} />{busy ? 'Saving…' : 'Save draft'}</button>}</footer>
    </div>
    {/* Toasts show inside the open panel, above its footer so they never cover Save draft. */}
    <ToastOutlet active={open} bottom={88} />
  </dialog>;
}
