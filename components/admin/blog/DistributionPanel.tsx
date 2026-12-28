import React, { useEffect, useState } from 'react';
import { Copy, Download, ArrowUpRight, Mail, Linkedin, BookOpen, Save } from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { blogLocalApi, isLocalBlog } from '@/services/blogLocalApi';
import type { BlogChannelText, BlogDistribution, BlogPost } from '@/types/blog';

interface Props { post: BlogPost; actorId: string; canWrite: boolean; onDirtyChange: (dirty: boolean) => void }
function channelFields(pack: BlogDistribution): BlogChannelText {
  return { linkedinText: pack.linkedinText, emailSubject: pack.emailSubject, emailPreview: pack.emailPreview, emailText: pack.emailText };
}
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export default function DistributionPanel({ post, actorId, canWrite, onDirtyChange }: Props) {
  const [pack, setPack] = useState<BlogDistribution | null>(null), [failure, setFailure] = useState('');
  const [savedFields, setSavedFields] = useState(''), [isSaving, setIsSaving] = useState(false), [saveError, setSaveError] = useState('');
  const isDirty = Boolean(pack && JSON.stringify(channelFields(pack)) !== savedFields);
  const toast = useToast();
  useEffect(() => { onDirtyChange(isDirty || isSaving); }, [isDirty, isSaving, onDirtyChange]);
  useEffect(() => {
    let active = true;
    setPack(null); setFailure('');
    if (post.published) blogLocalApi.distribution(post.id, actorId).then(data => { if (active) { setPack(data); setSavedFields(JSON.stringify(channelFields(data))); } }).catch(error => { if (active) setFailure(error instanceof Error ? error.message : 'Could not prepare exports.'); });
    return () => { active = false; };
  // Reload only when the article or its live version changes, never over an edit in progress.
  }, [post.id, post.published?.revisionId]);
  async function copy(content: string) {
    try { await navigator.clipboard.writeText(content); toast.success('Copied to clipboard'); } catch { toast.error('Could not copy', 'Select the text and copy it manually.'); }
  }
  async function save() {
    if (!pack || !canWrite || isSaving) return;
    setIsSaving(true); setSaveError('');
    try {
      const saved = await blogLocalApi.saveDistribution(post.id, actorId, pack.revisionId, pack.draftVersion, channelFields(pack));
      setPack({ ...pack, ...saved.fields, draftVersion: saved.version });
      setSavedFields(JSON.stringify(saved.fields));
      toast.dismissAll(); toast.success('Channel drafts saved');
    } catch (error) { const message = error instanceof Error ? error.message : 'Try again.'; setSaveError(message); toast.error('Could not save channel drafts', message); }
    finally { setIsSaving(false); }
  }
  if (!post.published) return <div className="panel-empty"><BookOpen size={32} /><h2>One story. A few thoughtful versions.</h2><p>Publish this article to prepare Medium, LinkedIn, and newsletter drafts.</p></div>;
  if (failure) return <p role="alert" className="inline-note">{failure}</p>;
  if (!pack) return <p className="muted">Preparing your share drafts…</p>;
  return <div className="distribution-panel"><p className="eyebrow">From the live article</p><h2>Let the story travel.</h2><p className="muted">These are editable starting points. Downloads stay on your computer; nothing is sent to an external account.</p>
    {saveError && <p role="alert" className="inline-note">{saveError}</p>}
    {isDirty && <p className="field-hint">Save these drafts before closing this panel or switching tabs.</p>}
    {canWrite ? <div className="button-row"><button className="button primary" disabled={!isDirty || isSaving} onClick={() => void save()}><Save size={16} />{isSaving ? 'Saving…' : 'Save channel drafts'}</button><span className="field-hint">{isDirty ? 'You have unsaved channel edits.' : 'Channel drafts saved.'}</span></div> : null}
    {isLocalBlog && <div className="inline-note">This package contains localhost links. Medium cannot import a localhost URL. Use it to test the workflow; live distribution needs a public Lifeline URL.</div>}
    {post.published.revisionId !== post.current.id && <p className="inline-note">These drafts use the live article, not your newer unpublished edits.</p>}
    <section className="channel-card"><div className="channel-heading"><BookOpen size={21} /><h3>Medium</h3><span className="channel-state">Manual import</span></div><p>Stories → Import a story → paste the public URL → check the canonical and formatting → publish.</p><div className="button-row"><button className="button" onClick={() => copy(pack.originalUrl)}>Copy article URL</button><button className="button" onClick={() => download(`${post.published!.content.slug}-medium.html`, pack.mediumHtml, 'text/html')}><Download size={16} />Download article HTML</button><a className="text-button" href="https://help.medium.com/hc/en-us/articles/214550207-Importing-a-post-to-Medium" target="_blank" rel="noreferrer">Import instructions <ArrowUpRight size={15} /></a></div></section>
    <section className="channel-card"><div className="channel-heading"><Linkedin size={21} /><h3>LinkedIn</h3><span className="channel-state">Copy & adapt</span></div><label>LinkedIn draft<textarea rows={8} readOnly={!canWrite || isSaving} maxLength={10000} value={pack.linkedinText} onChange={event => setPack({ ...pack, linkedinText: event.target.value })} /></label><button className="button" onClick={() => copy(pack.linkedinText)}><Copy size={16} />Copy LinkedIn draft</button></section>
    <section className="channel-card"><div className="channel-heading"><Mail size={21} /><h3>Email newsletter</h3><span className="channel-state">Draft export</span></div><label>Subject<input readOnly={!canWrite || isSaving} maxLength={200} value={pack.emailSubject} onChange={event => setPack({ ...pack, emailSubject: event.target.value })} /></label><label>Preview text<input readOnly={!canWrite || isSaving} maxLength={320} value={pack.emailPreview} onChange={event => setPack({ ...pack, emailPreview: event.target.value })} /></label><label>Newsletter draft<textarea rows={8} readOnly={!canWrite || isSaving} maxLength={20000} value={pack.emailText} onChange={event => setPack({ ...pack, emailText: event.target.value })} /></label><div className="button-row"><button className="button" onClick={() => copy(`Subject: ${pack.emailSubject}\nPreview: ${pack.emailPreview}\n\n${pack.emailText}`)}><Copy size={16} />Copy newsletter draft</button><button className="button" onClick={() => download(`${post.published!.content.slug}-newsletter.json`, JSON.stringify({ subject: pack.emailSubject, preview: pack.emailPreview, body: pack.emailText, revisionId: pack.revisionId, originalUrl: pack.originalUrl }, null, 2), 'application/json')}><Download size={16} />Download draft</button></div><p className="field-hint">Add the final content to the existing email composer, including its unsubscribe footer. Audience selection and sending come later.</p></section>
  </div>;
}
