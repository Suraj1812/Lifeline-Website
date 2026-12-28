import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Eye, Loader2, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { BlogApiError, blogLocalApi, isLocalBlog } from '@/services/blogLocalApi';
import { emptyContent, plainText, slugify, withImportedMetadata } from '@/blog/core/validation';
import { designChecks, importArticleHtml } from '@/blog/importHtml';
import { BLOG_NAME, BLOG_STATUS_LABELS, type BlogAction, type BlogActor, type BlogAuthor, type BlogContent, type BlogDestinations, type BlogPost } from '@/types/blog';
import ArticleList from '@/components/admin/blog/ArticleList';
import ArticleEditor from '@/components/admin/blog/ArticleEditor';
import HtmlArticleEditor from '@/components/admin/blog/HtmlArticleEditor';
import AuthorsScreen from '@/components/admin/blog/AuthorsScreen';
import StudioDialog from '@/components/admin/blog/StudioDialog';
import { clearBackup, readBackup, writeBackup, type DraftBackup } from '@/components/admin/blog/draftBackup';
import type { PublishExtra } from '@/components/admin/blog/PublishPanel';

import StoryPanel, { type StoryPanelTab } from '@/components/admin/blog/StoryPanel';
import AutoTextarea from '@/components/admin/blog/AutoTextarea';
const errorText = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback;
// 'channel' guards only the Share tab's drafts (closing the panel keeps article edits, which live on this page).
type LeaveScope = 'all' | 'channel';
export default function BlogStudioPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]), [actor, setActor] = useState<BlogActor | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [trash, setTrash] = useState<BlogPost[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null), [content, setContent] = useState<BlogContent>(emptyContent), [panelTab, setPanelTab] = useState<StoryPanelTab>('details');
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [failure, setFailure] = useState(''), [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [view, setView] = useState<'stories' | 'authors'>(() => new URLSearchParams(location.search).get('view') === 'authors' ? 'authors' : 'stories');
  const [authors, setAuthors] = useState<BlogAuthor[]>([]), [destinations, setDestinations] = useState<BlogDestinations | null>(null);
  const [restoreOffer, setRestoreOffer] = useState<DraftBackup | null>(null), [conflict, setConflict] = useState(false);
  // The rich editor is rebuilt only when this changes, so content replaced from outside (discard, restore, reload) shows up in it.
  const [editorEpoch, setEditorEpoch] = useState(0), [htmlSourceRequest, setHtmlSourceRequest] = useState(0);
  const [leaving, setLeaving] = useState<{ scope: LeaveScope; resolve: (ok: boolean) => void } | null>(null);
  const input = useRef<HTMLInputElement>(null), toast = useToast();
  const [panelOpen, setPanelOpen] = useState(false), [actionError, setActionError] = useState('');
  const selected = posts.find(post => post.id === selectedId), actorId = actor?.id ?? '';
  const [channelDirty, setChannelDirty] = useState(false);
  const articleDirty = Boolean(selected && JSON.stringify(content) !== JSON.stringify(selected.current.content));
  const dirty = articleDirty || channelDirty;
  const canWrite = Boolean(actor?.capabilities.includes('write'));
  const wordCount = plainText(content.document).trim().split(/\s+/).filter(Boolean).length;
  async function reload(initial = false) {
    try {
      const data = await blogLocalApi.bootstrap(); setActor(data.actors[0] ?? null); setPosts(data.posts); setTrash(data.trash); setFailure(''); setNextCursor(data.nextCursor ?? null);
      const id = initial ? new URLSearchParams(location.search).get('post') : selectedId;
      if (id) await openStory(id, data.posts);
    } catch (error) { setFailure(errorText(error, 'Could not load the studio.')); }
    finally { setLoading(false); }
  }
  // Deep links can name a story beyond the first page of the list, so a missing or summary-only story is fetched.
  async function openStory(id: string, list: BlogPost[]) {
    const listed = list.find(item => item.id === id);
    try {
      const post = listed && !listed.summaryOnly ? listed : await blogLocalApi.get(id);
      setPosts(current => current.some(item => item.id === post.id) ? current.map(item => item.id === post.id ? post : item) : [post, ...current]);
      show(post);
    } catch (error) { show(null); toast.error('Couldn\'t open that story', errorText(error, 'It may have been moved to trash.')); }
  }
  // Once per page, even when React's development mode runs effects twice (a failed deep link would toast twice).
  const started = useRef(false);
  useEffect(() => { if (started.current) return; started.current = true; void reload(true); }, []);
  useEffect(() => {
    if (!actor) return;
    blogLocalApi.authors().then(data => setAuthors(data.authors)).catch(error => toast.error('Couldn\'t load the authors', errorText(error, 'Reload the page to try again.')));
    blogLocalApi.destinations().then(setDestinations).catch(error => toast.error('Couldn\'t load programs and products', errorText(error, 'Reload the page to try again.')));
  }, [actor?.id]);
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', handler); return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);
  // Unsaved article edits are copied to this browser a second after typing stops, and dropped once saved or discarded.
  // An unanswered restore offer is kept (not cleared), but newer edits still replace it in storage.
  useEffect(() => {
    if (!selected) return;
    if (!articleDirty) { if (!restoreOffer) clearBackup(selected.id); return; }
    const timer = setTimeout(() => writeBackup(selected.id, { version: selected.version, savedAt: new Date().toISOString(), content }), 1000);
    return () => clearTimeout(timer);
  }, [content, selected?.id, selected?.version, articleDirty, restoreOffer]);
  // Resolves true when it's fine to leave: nothing unsaved, or the writer chose to save or discard in the dialog.
  function confirmLeave(scope: LeaveScope = 'all'): Promise<boolean> {
    if (!(scope === 'channel' ? channelDirty : dirty)) return Promise.resolve(true);
    return new Promise(resolve => setLeaving({ scope, resolve }));
  }
  async function finishLeave(choice: 'save' | 'discard' | 'stay') {
    if (!leaving) return;
    const { scope, resolve } = leaving;
    setLeaving(null);
    if (choice === 'stay') return resolve(false);
    if (choice === 'save') return resolve(await command('save'));
    if (scope === 'all' && selected) { setContent(selected.current.content); clearBackup(selected.id); setEditorEpoch(epoch => epoch + 1); }
    setChannelDirty(false); resolve(true);
  }
  function show(post: BlogPost | null) {
    setSelectedId(post?.id ?? null); setContent(post?.current.content ?? emptyContent()); setPanelOpen(false); setImportWarnings([]); setChannelDirty(false); setActionError(''); setEditorEpoch(epoch => epoch + 1);
    const backup = post ? readBackup(post.id) : null;
    setRestoreOffer(post && backup && JSON.stringify(backup.content) !== JSON.stringify(post.current.content) ? backup : null);
    history.replaceState(null, '', post ? `/admin/blog?post=${post.id}` : '/admin/blog');
  }
  async function select(post: BlogPost | null) {
    if (!(await confirmLeave())) return;
    if (post?.summaryOnly) {
      setBusy(true);
      try { post = await blogLocalApi.get(post.id); const loaded = post; setPosts(current => current.map(item => item.id === loaded.id ? loaded : item)); }
      catch (error) { toast.error('Could not open story', errorText(error, 'Try again.')); return; }
      finally { setBusy(false); }
    }
    setView('stories'); show(post);
  }
  function update(post: BlogPost) {
    setPosts(current => [post, ...current.filter(item => item.id !== post.id)]); setSelectedId(post.id); setContent(post.current.content);
    history.replaceState(null, '', `/admin/blog?post=${post.id}`);
  }
  async function create(initial = emptyContent(), warnings: string[] = []) {
    if (busy || !(await confirmLeave())) return;
    setBusy(true);
    try { update(await blogLocalApi.create(initial, actorId)); setView('stories'); setPanelOpen(false); setRestoreOffer(null); setChannelDirty(false); setImportWarnings(warnings); toast.dismissAll(); toast.success('Draft created'); }
    catch (error) { toast.error('Could not create article', errorText(error, 'Try again.')); }
    finally { setBusy(false); }
  }
  function announce(action: BlogAction, post: BlogPost) {
    if (action === 'save') toast.success('Draft saved', post.published && post.published.revisionId !== post.current.id ? 'Your changes aren’t live yet. Publish them from the Publish tab.' : undefined);
    else if (action === 'publish' && post.published) { const url = `/blog/${post.published.content.slug}`; toast.showToast({ type: 'success', title: 'Published', message: isLocalBlog ? 'It’s live on your local blog.' : 'It’s live on the website.', duration: 10000, action: { label: 'View live article ↗', onClick: () => window.open(url, '_blank', 'noopener') } }); }
    else if (action === 'schedule') toast.success('Scheduled', post.scheduledFor ? `It publishes on ${new Date(post.scheduledFor).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.` : undefined);
    else if (action === 'cancel_schedule') toast.success('Schedule cancelled');
    else if (action === 'unpublish') toast.success('Unpublished', 'Readers who open its address are told it was removed.');
  }
  async function command(action: BlogAction, extra?: PublishExtra): Promise<boolean> {
    if (!selected || busy) return false;
    setBusy(true); setActionError('');
    try {
      let nextContent = content, checks: string[] = [];
      // Edited HTML is re-read for the body; its title, description, byline and cover only fill fields the writer hasn't changed.
      if (action === 'save' && content.sourceHtml !== undefined && content.sourceHtml !== selected.current.content.sourceHtml) {
        const next = importArticleHtml(content.sourceHtml).content, saved = selected.current.content.sourceHtml;
        nextContent = { ...withImportedMetadata(content, next, saved !== undefined ? importArticleHtml(saved).content : null), document: next.document };
        checks = designChecks(content.sourceHtml);
      }
      const post = await blogLocalApi.command(selected.id, { action, expectedVersion: selected.version, ...(action === 'save' ? { content: nextContent } : {}), ...extra }, actorId);
      update(post); toast.dismissAll(); announce(action, post);
      // The edited design's own checks (scripts, embedded images, share links) show in the import notice.
      if (checks.length) setImportWarnings(checks);
      return true;
    } catch (error) {
      const message = errorText(error, 'Try again.'); setActionError(message);
      if (action === 'save') writeBackup(selected.id, { version: selected.version, savedAt: new Date().toISOString(), content });
      // A 409 is either a newer version saved elsewhere (offer to load it) or a taken URL (just explain).
      const stale = error instanceof BlogApiError && error.status === 409 && await blogLocalApi.get(selected.id).then(latest => latest.version !== selected.version, () => false);
      if (stale) toast.showToast({ type: 'error', title: 'This article changed somewhere else', message, duration: 20000, action: { label: 'Load latest', onClick: () => setConflict(true) } });
      else toast.error('Could not complete this action', message);
      return false;
    } finally { setBusy(false); }
  }
  async function loadLatest() {
    setConflict(false);
    if (!selected) return;
    try { const post = await blogLocalApi.get(selected.id); update(post); setChannelDirty(false); setActionError(''); clearBackup(post.id); setEditorEpoch(epoch => epoch + 1); toast.success('Loaded the latest version'); }
    catch (error) { toast.error('Couldn\'t load the latest version', errorText(error, 'Try again.')); }
  }
  async function importFile(file?: File) {
    if (input.current) input.current.value = '';
    if (!file) return;
    try {
      const result = importArticleHtml(await file.text()), byline = result.content.authorName.toLowerCase();
      // A byline that matches an author profile is linked to it; otherwise the writer is asked to pick one.
      const match = byline ? authors.find(author => [author.name, `${author.name}, ${author.credentials}`].some(name => name.toLowerCase() === byline)) : undefined;
      const warnings = match || !byline ? result.warnings : [...result.warnings, `The design names “${result.content.authorName}” as the author. Pick an author profile in Details & SEO so readers see their credentials.`];
      await create(match ? { ...result.content, authorId: match.id } : result.content, warnings);
    } catch (error) { toast.error('Could not import this file', errorText(error, 'Choose an HTML article.')); }
  }
  const setField = (key: keyof BlogContent, value: string) => setContent(current => ({ ...current, [key]: value }));
  async function moveDraft(post: BlogPost, restore = false) {
    if (busy || !(await confirmLeave())) return;
    setBusy(true);
    try {
      const moved = await blogLocalApi.moveDraft(post.id, post.version, actorId, restore);
      setPosts(current => restore ? [moved, ...current.filter(item => item.id !== post.id)] : current.filter(item => item.id !== post.id));
      setTrash(current => restore ? current.filter(item => item.id !== post.id) : [moved, ...current.filter(item => item.id !== post.id)]);
      toast.dismissAll();
      if (restore) toast.success('Draft restored', 'Find it under All stories or Drafts.');
      else toast.showToast({ type: 'success', title: 'Moved to trash', message: 'You can also restore it from the Trash tab.', duration: 10000, action: { label: 'Undo', onClick: () => void moveDraft(moved, true) } });
    } catch (error) { toast.error('Could not update this draft', errorText(error, 'Try again.')); }
    finally { setBusy(false); }
  }
  function convertHtml() {
    try {
      const imported = importArticleHtml(content.sourceHtml || '', false), saved = selected?.current.content.sourceHtml;
      const { sourceHtml: _source, ...current } = content;
      // Everything the writer set (URL, author, takeaways, sources, CTA, SEO) is kept; only untouched scraped fields follow the HTML.
      setContent({ ...withImportedMetadata(current, imported.content, saved !== undefined ? importArticleHtml(saved, false).content : null), document: imported.content.document });
      setImportWarnings(imported.warnings);
    } catch (error) { toast.error('Could not convert HTML', errorText(error, 'Check the article markup.')); }
  }
  function openPanel(tab: StoryPanelTab) { setPanelTab(tab); setPanelOpen(true); }
  async function closePanel() { if (await confirmLeave('channel')) setPanelOpen(false); }
  async function changePanel(tab: StoryPanelTab) { if (tab === panelTab || await confirmLeave('channel')) setPanelTab(tab); }
  async function openAuthors() { if (await confirmLeave()) { show(null); setView('authors'); history.replaceState(null, '', '/admin/blog?view=authors'); } }
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's' && selected) {
        event.preventDefault();
        if (canWrite && articleDirty && !busy) void command('save');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [selected, content, actorId, canWrite, articleDirty, busy]);
  const isHtml = content.sourceHtml !== undefined;
  const previewLink = (className: string) => <a className={`${className} ${dirty ? 'disabled-link' : ''}`} aria-disabled={dirty} href={`/admin/blog/preview/${selected?.id}`} target="_blank" rel="noreferrer" onClick={event => { if (dirty) { event.preventDefault(); toast.info('Save to preview', 'The preview shows the last saved version.'); } }}><Eye size={17} /><span>Preview</span></a>;
  return <div className={`studio-layout ${selected ? 'studio-writing' : ''}`}>
    <header className="studio-topbar">
      <div className="studio-identity"><a className="studio-brand" href="/admin/blog" onClick={event => { event.preventDefault(); void select(null); }}><img src="/logo-dark.png" alt="Lifeline Wellness Institute" width={600} height={273} /></a><span className="identity-divider" /><span className="workspace-name">{BLOG_NAME}</span>{selected && <span className={`save-state ${dirty ? 'is-unsaved' : ''}`} role="status" aria-live="polite">{busy ? 'Saving…' : dirty ? <><span className="label-long">Unsaved changes</span><span className="label-short">Unsaved</span></> : <><Check size={14} />Saved</>}</span>}</div>
      <div className="studio-actions">
        {selected ? <>
          {previewLink('text-button preview-button')}
          {canWrite && !panelOpen && <button className="button save-button" aria-label="Save draft" disabled={busy || !articleDirty} onClick={() => void command('save')}>Save<span className="label-long"> draft</span></button>}
          <button className="button primary publish-button" onClick={() => openPanel('publish')}>Publish</button>
          <button className="icon-button" aria-label="Details & SEO" title="Details & SEO" onClick={() => openPanel('details')}><SlidersHorizontal size={20} /></button>
        </> : <><a className="text-button website-link" href="/" target="_blank" rel="noreferrer">View website<ArrowUpRight size={15} /></a><a className="text-button" href="/blog" target="_blank" rel="noreferrer">View the blog<ArrowUpRight size={15} /></a></>}
      </div>
    </header>
    <input className="visually-hidden" aria-label="Import HTML article" type="file" accept=".html,.htm,text/html" ref={input} tabIndex={-1} onChange={event => void importFile(event.target.files?.[0])} />
    <main className="studio-content">
      {loading ? <div className="panel-empty"><Loader2 className="spinning" /><p>Opening your stories…</p></div> : failure ? <div className="panel-empty" role="alert"><h1>Couldn't open the workspace.</h1><p>{failure}</p><button className="button" onClick={() => void reload(true)}>Try again</button></div> : selected && actor ? <>
        <div className={`story-navigation ${isHtml ? 'wide' : ''}`}><button className="text-button" disabled={busy} onClick={() => void select(null)}><ArrowLeft size={16} />Your stories</button><div><span className={`status status-${selected.published && selected.published.revisionId !== selected.current.id ? 'pending' : selected.status}`}>{selected.published && selected.published.revisionId !== selected.current.id ? 'Live · unpublished edits' : BLOG_STATUS_LABELS[selected.status]}</span><span className="word-count">{isHtml ? 'HTML design' : `${wordCount} words`}</span>{previewLink('icon-button preview-compact')}<button className="icon-button" title="Reload saved version" aria-label="Reload saved version" disabled={busy} onClick={async () => { if (await confirmLeave()) void reload(); }}><RefreshCw size={16} /></button></div></div>
        {restoreOffer && <div className="restore-banner" role="status"><p><strong>This browser kept changes you hadn’t saved</strong> ({new Date(restoreOffer.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}).{restoreOffer.version !== selected.version ? ' The article has been saved elsewhere since then, so compare before you save.' : ''}</p><div className="button-row"><button className="button primary" onClick={() => { setContent(restoreOffer.content); setRestoreOffer(null); setEditorEpoch(epoch => epoch + 1); }}>Restore</button><button className="button" onClick={() => { clearBackup(selected.id); setRestoreOffer(null); }}>Discard</button></div></div>}
        {importWarnings.length > 0 && <details className="import-notice" open><summary>Check your imported design</summary><ul>{importWarnings.map(warning => <li key={warning}>{warning}</li>)}</ul><button className="text-button" onClick={() => setImportWarnings([])}>Dismiss</button></details>}
        <section className={`writing-panel ${isHtml ? 'html-writing-panel' : ''}`} aria-label="Story editor">
          <AutoTextarea className="article-title-input" aria-label="Article title" placeholder="Title" value={content.title} readOnly={!canWrite || busy} onChange={event => setContent(current => ({ ...current, title: event.target.value, slug: !selected.published && (!current.slug || current.slug === slugify(current.title)) ? slugify(event.target.value) : current.slug }))} />
          <AutoTextarea className="article-excerpt-input" aria-label="Short description" placeholder="Tell readers what your story is about…" value={content.excerpt} readOnly={!canWrite || busy} onChange={event => setField('excerpt', event.target.value)} />
          <div className="writing-byline"><span>{content.authorName || 'No author yet'}<button className="byline-edit" onClick={() => openPanel('details')}>{content.authorId ? 'Change author' : 'Choose author'}</button></span><span>{Math.max(1, Math.ceil(wordCount / 200))} min read</span></div>
          {content.coverUrl && !isHtml && <img className="writing-cover" src={content.coverUrl} alt={content.coverAlt} />}
          <React.Fragment key={selected.id}>{isHtml ? <HtmlArticleEditor content={content} postId={selected.id} actorId={actorId} editable={canWrite && !busy} sourceRequest={htmlSourceRequest} onChange={sourceHtml => setContent(current => ({ ...current, sourceHtml }))} onUpdate={setContent} onConvert={convertHtml} /> : <ArticleEditor document={content.document} postId={selected.id} resetKey={`${selected.id}:${selected.version}:${editorEpoch}`} editable={canWrite && !busy} onChange={document => setContent(current => ({ ...current, document }))} />}</React.Fragment>
        </section>
        {panelOpen && <StoryPanel open={panelOpen} tab={panelTab} post={selected} content={content} actor={actor} authors={authors} destinations={destinations} busy={busy} dirty={dirty} articleDirty={articleDirty} error={actionError} onClose={() => void closePanel()} onTab={tab => void changePanel(tab)} onContent={setContent} onUpdateContent={setContent} onAuthorCreated={author => setAuthors(current => [...current.filter(item => item.id !== author.id), author].sort((a, b) => a.name.localeCompare(b.name)))} onChannelDirty={setChannelDirty} onAction={(action, extra) => void command(action, extra)} onEditHtml={() => { setPanelOpen(false); setHtmlSourceRequest(request => request + 1); }} />}
      </> : view === 'authors' ? <AuthorsScreen authors={authors} actorId={actorId} canWrite={canWrite} onBack={() => { setView('stories'); history.replaceState(null, '', '/admin/blog'); }} onSaved={author => { setAuthors(current => [...current.filter(item => item.id !== author.id), author].sort((a, b) => a.name.localeCompare(b.name))); toast.success('Author saved'); }} />
        : <ArticleList posts={posts} trash={trash} canWrite={canWrite} busy={busy} onSelect={post => void select(post)} onMove={(post, restore) => void moveDraft(post, restore)} onCreate={() => void create()} onImport={() => input.current?.click()} onAuthors={() => void openAuthors()} />}
      {!selected && view === 'stories' && nextCursor && <button className="button load-more" disabled={busy} onClick={async () => { setBusy(true); try { const data = await blogLocalApi.bootstrap(nextCursor); setPosts(current => [...current, ...data.posts.filter(p => !current.some(existing => existing.id === p.id))]); setTrash(current => [...current, ...data.trash.filter(p => !current.some(existing => existing.id === p.id))]); setNextCursor(data.nextCursor ?? null); } catch (error) { toast.error('Could not load more stories', errorText(error, 'Try again.')); } finally { setBusy(false); } }}>Load more stories</button>}
    </main>
    <footer className="studio-footer"><span>{BLOG_NAME}{isLocalBlog ? ' · Local workspace' : ''}</span>{selected && <span className="shortcut-hint">⌘S / Ctrl+S to save</span>}</footer>
    <StudioDialog open={Boolean(leaving)} title="You have unsaved changes" onCancel={() => void finishLeave('stay')} actions={<>{leaving?.scope === 'all' && articleDirty && !channelDirty && <button className="button primary" onClick={() => void finishLeave('save')}>Save and continue</button>}<button className="button danger-button" onClick={() => void finishLeave('discard')}>Discard changes</button><button className="button" onClick={() => void finishLeave('stay')}>Keep editing</button></>}>
      <p>{channelDirty ? 'Your share drafts aren’t saved. Discard them, or keep editing and save them in the Share tab.' : 'Save your changes before you continue, or discard them.'}</p>
    </StudioDialog>
    <StudioDialog open={conflict} title="Load the latest version?" onCancel={() => setConflict(false)} actions={<><button className="button danger-button" onClick={() => void loadLatest()}>Load latest (discard my changes)</button><button className="button" onClick={() => setConflict(false)}>Keep my changes</button></>}>
      <p>This article was saved in another window or by someone else. Loading the latest version replaces what you see here and discards your unsaved changes.</p>
    </StudioDialog>
  </div>;
}
