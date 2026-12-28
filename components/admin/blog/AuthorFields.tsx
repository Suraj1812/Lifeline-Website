import React, { useState } from 'react';
import { blogLocalApi } from '@/services/blogLocalApi';
import type { BlogAuthor, BlogContent } from '@/types/blog';

interface Props { content: BlogContent; authors: BlogAuthor[]; actorId: string; disabled: boolean; onChange: (content: BlogContent) => void; onAuthorCreated: (author: BlogAuthor) => void }
const NEW_AUTHOR = '__new';
// The byline comes from an author profile; "Medically reviewed by" is optional and shown on the article only when set.
export default function AuthorFields({ content, authors, actorId, disabled, onChange, onAuthorCreated }: Props) {
  const [creating, setCreating] = useState(false), [draft, setDraft] = useState({ name: '', credentials: '', jobTitle: '' });
  const [saving, setSaving] = useState(false), [error, setError] = useState('');
  const chooseAuthor = (author: BlogAuthor | undefined) => onChange(author ? { ...content, authorId: author.id, authorName: author.name, authorCredentials: author.credentials } : { ...content, authorId: '' });
  async function create() {
    if (!draft.name.trim()) { setError('Add the author’s full name.'); return; }
    setSaving(true); setError('');
    try {
      const author = await blogLocalApi.createAuthor({ ...draft, bio: '', photoUrl: '', photoAlt: '', sameAs: [] }, actorId);
      onAuthorCreated(author); chooseAuthor(author); setCreating(false); setDraft({ name: '', credentials: '', jobTitle: '' });
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'The author could not be added.'); }
    finally { setSaving(false); }
  }
  const missing = (id: string) => id && !authors.some(author => author.id === id) ? <option value={id}>{id} (profile not found)</option> : null;
  return <>
    <label>Author<select value={creating ? NEW_AUTHOR : content.authorId} disabled={disabled} onChange={event => { if (event.target.value === NEW_AUTHOR) { setCreating(true); return; } setCreating(false); chooseAuthor(authors.find(author => author.id === event.target.value)); }}>
      <option value="">Choose an author…</option>{missing(content.authorId)}{authors.map(author => <option key={author.id} value={author.id}>{author.name}{author.credentials ? `, ${author.credentials}` : ''}</option>)}<option value={NEW_AUTHOR}>+ New author</option>
    </select></label>
    {!content.authorId && content.authorName && !creating && <p className="field-note">This article shows “{content.authorName}”. Pick an author profile so readers see their credentials and profile page.</p>}
    {creating && <div className="inline-form" role="group" aria-label="New author">
      <label>Full name<input autoFocus value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} placeholder="For example: Dr. Asha Rao" /></label>
      <div className="field-grid"><label>Credentials<input value={draft.credentials} onChange={event => setDraft({ ...draft, credentials: event.target.value })} placeholder="MD, RD" /></label><label>Job title<input value={draft.jobTitle} onChange={event => setDraft({ ...draft, jobTitle: event.target.value })} placeholder="Nutritionist" /></label></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="button-row"><button type="button" className="button primary" disabled={saving} onClick={() => void create()}>{saving ? 'Adding…' : 'Add author'}</button><button type="button" className="text-button" onClick={() => { setCreating(false); setError(''); }}>Cancel</button></div>
      <p className="field-hint">Add a photo, bio and profile links later under Authors.</p>
    </div>}
    <label>Medically reviewed by <span className="field-hint">Optional. Shown on the article only when set.</span><select value={content.reviewedById} disabled={disabled} onChange={event => onChange({ ...content, reviewedById: event.target.value, lastReviewedAt: event.target.value ? content.lastReviewedAt : '' })}>
      <option value="">No medical reviewer</option>{missing(content.reviewedById)}{authors.map(author => <option key={author.id} value={author.id}>{author.name}{author.credentials ? `, ${author.credentials}` : ''}</option>)}
    </select></label>
    {content.reviewedById && <label>Last reviewed<input type="date" value={content.lastReviewedAt} max={new Date().toISOString().slice(0, 10)} onChange={event => onChange({ ...content, lastReviewedAt: event.target.value })} /></label>}
  </>;
}
