import { createHash, randomUUID } from 'node:crypto';
import type { BlogActor, BlogAuthor, BlogCapability, BlogCommand, BlogContent, BlogPost, BlogRevision } from '../../types/blog.ts';
import { BlogError, publicationIssues, validateContent } from './validation.ts';
import { articleText, readingMinutes, renderContentBody } from './render.ts';
import { requireAuthor, withAuthorSnapshot } from './authors.ts';

export function requireCapability(actor: BlogActor, capability: BlogCapability): void {
  if (!actor.capabilities.includes(capability)) throw new BlogError(`This action requires ${capability} permission.`, 403);
}
function revision(content: BlogContent, actor: BlogActor, at: string): BlogRevision {
  return { id: randomUUID(), hash: createHash('sha256').update(JSON.stringify(content)).digest('hex'), content, createdAt: at, createdBy: actor.id };
}
// `author` is the profile named by the content's authorId, resolved by the store (null when there is none).
export function createPost(input: unknown, actor: BlogActor, now = new Date(), author: BlogAuthor | null = null): BlogPost {
  requireCapability(actor, 'write');
  const at = now.toISOString(), current = revision(withAuthorSnapshot(validateContent(input), author), actor, at);
  return { id: randomUUID(), version: 1, status: 'draft', contributors: [actor.id], current, revisions: [current], approval: null, published: null, scheduledFor: null, scheduledRevisionId: null, createdAt: at, updatedAt: at, audit: [{ id: randomUUID(), action: 'created', actorName: actor.name, at, note: '', revisionId: current.id }] };
}
function requireReady(content: BlogContent): void {
  const issues = publicationIssues(content);
  if (issues.length) throw new BlogError(issues.join('. ') + '.');
}
function saveRevision(post: BlogPost, content: BlogContent, actor: BlogActor, at: string): boolean {
  const next = revision(content, actor, at);
  if (next.hash === post.current.hash) return false;
  post.current = next; post.revisions.push(next);
  if (!post.contributors.includes(actor.id)) post.contributors.push(actor.id);
  post.approval = null; post.scheduledFor = null; post.scheduledRevisionId = null; post.status = 'draft';
  return true;
}
export function applyCommand(original: BlogPost, command: BlogCommand, actor: BlogActor, now = new Date(), author: BlogAuthor | null = null): BlogPost {
  if (!Number.isInteger(command.expectedVersion) || original.version !== command.expectedVersion) throw new BlogError('This article changed in another window. Reload the latest version before saving.', 409);
  const post = structuredClone(original), at = now.toISOString();
  const note = command.note ?? '';
  if (typeof note !== 'string' || note.length > 4000) throw new BlogError('Notes must be at most 4,000 characters.');
  switch (command.action) {
    case 'save': {
      requireCapability(actor, 'write');
      if (!saveRevision(post, withAuthorSnapshot(validateContent(command.content), author), actor, at)) return original;
      break;
    }
    case 'publish': {
      requireCapability(actor, 'publish');
      const fresh = withAuthorSnapshot(post.current.content, author);
      const stale = fresh.authorName !== post.current.content.authorName || fresh.authorCredentials !== post.current.content.authorCredentials;
      requireReady(fresh);
      if (!stale && post.status === 'published' && post.published?.revisionId === post.current.id && command.significantUpdate !== true) return original;
      // The live byline always matches the author profile, so a stale snapshot is saved first.
      if (stale && saveRevision(post, fresh, actor, at)) post.audit.unshift({ id: randomUUID(), action: 'save', actorName: actor.name, at, note: 'Byline updated from the author profile.', revisionId: post.current.id });
      const previous = post.published, content = post.current.content;
      const contentUpdatedAt = !previous || command.significantUpdate === true ? at : previous.contentUpdatedAt || previous.publishedAt;
      post.published = { postId: post.id, revisionId: post.current.id, content: structuredClone(content), html: renderContentBody(content), text: articleText(content), readingMinutes: readingMinutes(content), publishedAt: previous?.publishedAt ?? at, updatedAt: at, contentUpdatedAt };
      post.status = 'published'; post.scheduledFor = null; post.scheduledRevisionId = null;
      break;
    }
    case 'schedule': {
      requireCapability(actor, 'publish'); requireReady(post.current.content); requireAuthor(post.current.content, author);
      if (post.published?.revisionId === post.current.id) throw new BlogError('This version is already live. Save a change before scheduling it.', 409);
      const date = typeof command.scheduledFor === 'string' ? new Date(command.scheduledFor) : new Date(NaN);
      if (!Number.isFinite(date.getTime()) || date.getTime() <= now.getTime()) throw new BlogError('Choose a future date and time.');
      post.scheduledFor = date.toISOString(); post.scheduledRevisionId = post.current.id; post.status = 'scheduled';
      break;
    }
    case 'cancel_schedule':
      requireCapability(actor, 'publish');
      if (post.status !== 'scheduled') throw new BlogError('There is no scheduled publication to cancel.', 409);
      post.scheduledFor = null; post.scheduledRevisionId = null;
      post.status = post.published?.revisionId === post.current.id ? 'published' : 'draft';
      break;
    case 'unpublish':
      requireCapability(actor, 'publish');
      if (!post.published) throw new BlogError('This article is not published.', 409);
      post.published = null; post.scheduledFor = null; post.scheduledRevisionId = null; post.status = 'draft';
      break;
    default: throw new BlogError('Unknown editorial action.');
  }
  post.version++; post.updatedAt = at;
  post.audit.unshift({ id: randomUUID(), action: command.action, actorName: actor.name, at, note: note.trim(), revisionId: post.current.id });
  return post;
}
// Trash is for anything that is neither live nor waiting to go live.
export function requireTrashable(post: BlogPost): void {
  if (post.published || post.status === 'scheduled') throw new BlogError('Unpublish or unschedule this article before moving it to trash.', 409);
}
