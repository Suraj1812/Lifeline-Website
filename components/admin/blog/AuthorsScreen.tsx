import React, { useState } from 'react';
import { ArrowLeft, PenLine, UserPlus, Users } from 'lucide-react';
import { blogLocalApi, type BlogAuthorInput } from '@/services/blogLocalApi';
import type { BlogAuthor } from '@/types/blog';
import ImageField from '@/components/admin/blog/ImageField';

interface Props { authors: BlogAuthor[]; actorId: string; canWrite: boolean; onBack: () => void; onSaved: (author: BlogAuthor) => void }
const blank: BlogAuthorInput = { name: '', credentials: '', jobTitle: '', bio: '', photoUrl: '', photoAlt: '', sameAs: [] };
function AuthorForm({ author, actorId, onCancel, onSaved }: { author: BlogAuthor | null; actorId: string; onCancel: () => void; onSaved: (author: BlogAuthor) => void }) {
  const [fields, setFields] = useState<BlogAuthorInput>(author ? { name: author.name, credentials: author.credentials, jobTitle: author.jobTitle, bio: author.bio, photoUrl: author.photoUrl, photoAlt: author.photoAlt, sameAs: author.sameAs } : blank);
  const [links, setLinks] = useState((author?.sameAs ?? []).join('\n')), [saving, setSaving] = useState(false), [error, setError] = useState('');
  const set = (key: keyof BlogAuthorInput, value: string) => setFields(current => ({ ...current, [key]: value }));
  async function save(event: React.FormEvent) {
    event.preventDefault();
    const sameAs = links.split('\n').map(link => link.trim()).filter(Boolean);
    if (!fields.name.trim()) { setError('Add the author’s full name.'); return; }
    if (sameAs.length > 6) { setError('Add up to six profile links.'); return; }
    if (sameAs.some(link => !link.startsWith('https://'))) { setError('Profile links need to start with https://'); return; }
    if (fields.photoUrl && !fields.photoAlt.trim()) { setError('Describe the author’s photo.'); return; }
    setSaving(true); setError('');
    try { onSaved(author ? await blogLocalApi.updateAuthor(author.id, { ...fields, sameAs }, actorId) : await blogLocalApi.createAuthor({ ...fields, sameAs }, actorId)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The author could not be saved.'); }
    finally { setSaving(false); }
  }
  return <form className="author-form" onSubmit={save} aria-label={author ? `Edit ${author.name}` : 'New author'}>
    <h2>{author ? `Edit ${author.name}` : 'New author'}</h2>
    {author && <p className="field-hint">Profile page: /blog/authors/{author.slug} (this address never changes).</p>}
    <label>Full name<input required value={fields.name} onChange={event => set('name', event.target.value)} placeholder="For example: Dr. Asha Rao" /></label>
    <div className="field-grid"><label>Credentials<input value={fields.credentials} onChange={event => set('credentials', event.target.value)} placeholder="MD, RD" /></label><label>Job title<input value={fields.jobTitle} onChange={event => set('jobTitle', event.target.value)} placeholder="Nutritionist" /></label></div>
    <label>Short bio <span className="field-hint">Two or three sentences about their experience. Shown on their profile and under their articles.</span><textarea rows={4} maxLength={1200} value={fields.bio} onChange={event => set('bio', event.target.value)} /></label>
    <fieldset className="author-photo"><legend>Photo</legend><ImageField label="Photo" url={fields.photoUrl} alt={fields.photoAlt} target="authors" disabled={saving} onChange={(photoUrl, photoAlt) => setFields(current => ({ ...current, photoUrl, photoAlt }))} /></fieldset>
    <label>Profile links <span className="field-hint">Up to 6 https:// links, one per line (LinkedIn, a clinic page, a publication).</span><textarea rows={3} value={links} onChange={event => setLinks(event.target.value)} placeholder="https://www.linkedin.com/in/…" /></label>
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="button-row"><button className="button primary" disabled={saving}>{saving ? 'Saving…' : author ? 'Save author' : 'Create author'}</button><button type="button" className="button" onClick={onCancel}>Cancel</button></div>
  </form>;
}
// Author profiles give every article a real byline (name, credentials, photo, profile page).
export default function AuthorsScreen({ authors, actorId, canWrite, onBack, onSaved }: Props) {
  const [editing, setEditing] = useState<BlogAuthor | 'new' | null>(null);
  return <div className="article-list authors-screen">
    <button className="text-button back-link" onClick={onBack}><ArrowLeft size={16} />Your stories</button>
    <div className="page-intro"><div><h1>Authors.</h1><p>Each author gets a profile page on the Lifeline Blog.</p></div>{canWrite && !editing && <div className="page-actions"><button className="button primary" onClick={() => setEditing('new')}><UserPlus size={17} />New author</button></div>}</div>
    {editing ? <AuthorForm key={editing === 'new' ? 'new' : editing.id} author={editing === 'new' ? null : editing} actorId={actorId} onCancel={() => setEditing(null)} onSaved={author => { onSaved(author); setEditing(null); }} />
      : authors.length ? <div className="post-table">{authors.map(author => <article className="author-row" key={author.id}>
        {author.photoUrl ? <img className="author-photo-thumb" src={author.photoUrl} alt="" /> : <span className="author-photo-thumb empty" aria-hidden="true">{author.name.charAt(0)}</span>}
        <div className="post-copy"><h2>{author.name}{author.credentials ? `, ${author.credentials}` : ''}</h2><p className="post-excerpt">{[author.jobTitle, author.bio].filter(Boolean).join(' · ') || 'No bio yet.'}</p><div className="post-footer"><span>/blog/authors/{author.slug}</span></div></div>
        {canWrite && <button className="button" aria-label={`Edit ${author.name}`} onClick={() => setEditing(author)}><PenLine size={15} />Edit</button>}
      </article>)}</div>
        : <div className="list-empty"><Users size={30} /><h2>No authors yet.</h2><p>Add the people who write or medically review your articles.</p>{canWrite && <button className="button" onClick={() => setEditing('new')}><UserPlus size={16} />Add the first author</button>}</div>}
  </div>;
}
