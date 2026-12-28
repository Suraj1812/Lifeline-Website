import type { BlogAuthor, BlogPost } from '../../types/blog.ts';

// Pure planners behind scripts/blog-cloud-admin.mjs, so every dry run prints exactly what --apply does.
type PostRow = Pick<BlogPost, 'id' | 'version' | 'status' | 'published' | 'updatedAt'> & { current: { content: { title?: string } }; trashed?: boolean };
export interface DraftCleanupItem { id: string; version: number; title: string; reason: string }
export function planDraftCleanup(posts: PostRow[]): DraftCleanupItem[] {
  const candidates = posts.filter(post => !post.trashed && !post.published && post.status !== 'scheduled');
  const newest = new Map<string, PostRow>();
  for (const post of candidates) {
    const title = (post.current.content.title ?? '').trim();
    if (title && (!newest.has(title) || newest.get(title)!.updatedAt < post.updatedAt)) newest.set(title, post);
  }
  return candidates.flatMap(post => {
    const title = (post.current.content.title ?? '').trim();
    if (!title) return [{ id: post.id, version: post.version, title, reason: 'Untitled draft' }];
    const keep = newest.get(title)!;
    return keep.id === post.id ? [] : [{ id: post.id, version: post.version, title, reason: `Older copy of "${title}" (keeping ${keep.id})` }];
  });
}
export interface AuthorMigrationPlan { create: string[]; assign: Array<{ postId: string; authorName: string; authorId: string | null }> }
// One profile per distinct byline (trimmed, case-insensitive); an existing profile with the same name is reused.
export function planAuthorMigration(posts: Array<{ id: string; current: { content: { authorName?: string; authorId?: string } } }>, authors: Pick<BlogAuthor, 'id' | 'name'>[]): AuthorMigrationPlan {
  const key = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
  const existing = new Map(authors.map(author => [key(author.name), author]));
  const created = new Map<string, string>(), plan: AuthorMigrationPlan = { create: [], assign: [] };
  for (const post of posts) {
    const name = (post.current.content.authorName ?? '').trim().replace(/\s+/g, ' ');
    if (!name || post.current.content.authorId) continue;
    const profile = existing.get(key(name));
    if (!profile && !created.has(key(name))) { created.set(key(name), name); plan.create.push(name); }
    plan.assign.push({ postId: post.id, authorName: profile?.name ?? created.get(key(name))!, authorId: profile?.id ?? null });
  }
  return plan;
}
