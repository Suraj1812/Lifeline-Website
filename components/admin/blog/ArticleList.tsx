import React, { useState } from 'react';
import { ArrowUpRight, FileText, PenLine, Search, Trash2, RotateCcw, Upload, Users } from 'lucide-react';
import type { BlogPost, BlogStats } from '@/types/blog';
import useArticleStats from '@/components/admin/blog/useArticleStats';

interface Props { posts: BlogPost[]; trash: BlogPost[]; canWrite: boolean; busy: boolean; onSelect: (post: BlogPost) => void; onCreate: () => void; onImport: () => void; onAuthors: () => void; onMove: (post: BlogPost, restore?: boolean) => void }
const filters = ['all', 'draft', 'published', 'trash'] as const;
const FILTER_LABELS: Record<typeof filters[number], string> = { all: 'All stories', draft: 'Drafts', published: 'Published', trash: 'Trash' };
// "Published" means a version is live, even when newer edits are still a draft.
const matches = (post: BlogPost, filter: typeof filters[number]) => filter === 'all' || filter === 'trash' || (filter === 'published' ? Boolean(post.published) : !post.published);
function rowState(post: BlogPost): { label: string; tone: string } {
  if (post.published && post.published.revisionId !== post.current.id) return { label: 'Live · unpublished edits', tone: 'pending' };
  if (post.published) return { label: 'Published', tone: 'published' };
  if (post.status === 'scheduled') return { label: 'Scheduled', tone: 'scheduled' };
  return { label: 'Draft', tone: 'draft' };
}
const conversions = (stats: BlogStats) => Object.values(stats.conversions).reduce((total, value) => total + value, 0);
export default function ArticleList({ posts, trash, canWrite, busy, onSelect, onCreate, onImport, onAuthors, onMove }: Props) {
  const [search, setSearch] = useState(''), [filter, setFilter] = useState<typeof filters[number]>('all');
  const inTrash = filter === 'trash';
  const filtered = (inTrash ? trash : posts).filter(post => matches(post, filter) && `${post.current.content.title} ${post.current.content.authorName}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const stats = useArticleStats(inTrash ? [] : filtered.filter(post => post.published).map(post => post.id));
  const figure = (post: BlogPost, pick: (stats: BlogStats) => number) => { const value = post.published ? stats[post.id] : null; return value ? pick(value).toLocaleString() : '–'; };
  return <div className="article-list">
    <div className="page-intro"><div><h1>Your stories.</h1><p>Write, import and publish articles for the Lifeline Blog.</p></div>
      {canWrite && <div className="page-actions"><button className="button primary" disabled={busy} onClick={onCreate}><PenLine size={17} />New story</button><button className="button" disabled={busy} onClick={onImport}><Upload size={17} />Import HTML</button><button className="button" disabled={busy} onClick={onAuthors}><Users size={17} />Authors</button></div>}
    </div>
    <div className="list-controls"><div className="list-filters">{filters.map(item => <button key={item} className={filter === item ? 'active' : ''} aria-pressed={filter === item} onClick={() => setFilter(item)}>{FILTER_LABELS[item]}<span>{item === 'trash' ? trash.length : posts.filter(post => matches(post, item)).length}</span></button>)}</div><label className="search-box"><Search size={16} /><input aria-label="Search articles" placeholder="Search your stories" value={search} onChange={event => setSearch(event.target.value)} /></label></div>
    {inTrash && <p className="trash-note">Drafts here are hidden from your stories. Restore one to continue editing.</p>}
    {filtered.length ? <div className="post-table">{filtered.map(post => {
      const title = post.current.content.title || 'Untitled story', state = rowState(post);
      const canTrash = !post.published && post.status !== 'scheduled';
      return <article className="post-row" key={post.id}>
        <button className="post-open-story" disabled={busy || inTrash} onClick={() => onSelect(post)} aria-label={`Edit ${title}`}>
          <div className="post-copy"><div className="post-meta"><span className={`status status-${inTrash ? 'trash' : state.tone}`}>{inTrash ? 'In trash' : state.label}</span><span>{post.current.content.sourceHtml !== undefined ? 'HTML design' : 'Written story'}</span></div><h2>{title}</h2><p className="post-excerpt">{post.current.content.excerpt || 'Your story is waiting to be written.'}</p><div className="post-footer"><span>{post.current.content.authorName || 'No author yet'}</span><span>Edited {new Date(post.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div></div>
          {post.current.content.coverUrl && <img className="post-cover" src={post.current.content.coverUrl} alt="" loading="lazy" />}
        </button>
        <div className="post-side">
          {!inTrash && <dl className="post-stats"><div><dt>Views</dt><dd>{figure(post, value => value.views)}</dd></div><div><dt>Conversions</dt><dd>{figure(post, conversions)}</dd></div></dl>}
          <div className="post-actions">
            {!inTrash && post.published && <a className="text-button" href={`/blog/${post.published.content.slug}`} target="_blank" rel="noreferrer" aria-label={`View live: ${title}`}>View live<ArrowUpRight size={15} /></a>}
            {canWrite && inTrash && <button className="text-button" disabled={busy} aria-label={`Restore ${title}`} onClick={() => onMove(post, true)}><RotateCcw size={15} />Restore</button>}
            {canWrite && !inTrash && canTrash && <button className="text-button danger" disabled={busy} aria-label={`Delete draft: ${title}`} onClick={() => onMove(post)}><Trash2 size={15} />Delete draft</button>}
          </div>
        </div>
      </article>;
    })}</div> : <div className="list-empty"><FileText size={30} /><h2>{inTrash ? 'Your trash is empty.' : posts.length ? 'No stories found.' : 'It starts with a story.'}</h2><p>{inTrash ? 'Deleted drafts will appear here.' : posts.length ? 'Try another search or filter.' : 'Write something new, or bring an existing design with Import HTML.'}</p>{!inTrash && !posts.length && canWrite && <button className="button" disabled={busy} onClick={onCreate}><PenLine size={16} />Write your first story</button>}</div>}
  </div>;
}
