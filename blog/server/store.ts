import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { BlogActor, BlogAuthor, BlogChannelDraft, BlogCommand, BlogDatabase, BlogPost } from '../../types/blog.ts';
import { BlogError, object, withContentDefaults } from '../core/validation.ts';
import { applyCommand, createPost, requireCapability, requireTrashable } from '../core/workflow.ts';
import { authorIdOf, authorSlugCandidates, validateAuthor } from '../core/authors.ts';

const scheduler: BlogActor = { id: 'local-scheduler', name: 'Local scheduler', capabilities: ['publish'] };
export class LocalBlogStore {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private filename: string) {}
  private async load(): Promise<BlogDatabase> {
    try {
      const data = JSON.parse(await readFile(this.filename, 'utf8')) as BlogDatabase;
      if (data.schemaVersion !== 1 || !Array.isArray(data.posts) || !Array.isArray(data.slugs)) throw new Error('Invalid blog data file. Restore a valid copy before continuing.');
      for (const post of [...data.posts, ...data.trash ?? []]) {
        for (const revision of [post.current, ...post.revisions]) revision.content = withContentDefaults(revision.content);
        if (post.published) post.published.content = withContentDefaults(post.published.content);
      }
      return data;
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return { schemaVersion: 1, posts: [], slugs: [] };
      throw error;
    }
  }
  private transact<T>(fn: (database: BlogDatabase) => T): Promise<T> {
    const work = this.queue.then(async () => {
      const database = await this.load();
      const result = fn(database);
      await mkdir(dirname(this.filename), { recursive: true, mode: 0o700 });
      const temporary = `${this.filename}.${randomUUID()}.tmp`;
      await writeFile(temporary, JSON.stringify(database, null, 2), { mode: 0o600 });
      await rename(temporary, this.filename);
      return result;
    });
    this.queue = work.catch(() => undefined);
    return work;
  }
  async read(): Promise<BlogDatabase> { await this.queue; return this.load(); }
  private author(database: BlogDatabase, id: string): BlogAuthor | null { return (id && database.authors?.find(author => author.id === id)) || null; }
  create(content: unknown, actor: BlogActor): Promise<BlogPost> {
    return this.transact(database => { const post = createPost(content, actor, undefined, this.author(database, authorIdOf(content))); database.posts.unshift(post); return post; });
  }
  private update(database: BlogDatabase, id: string, command: BlogCommand, actor: BlogActor, now?: Date): BlogPost {
    const index = database.posts.findIndex(post => post.id === id);
    if (index < 0) throw new BlogError('Article not found.', 404);
    const before = database.posts[index];
    const authorId = command.action === 'save' ? authorIdOf(command.content) : before.current.content.authorId ?? '';
    const post = applyCommand(before, command, actor, now, this.author(database, authorId));
    if (command.action === 'publish' || command.action === 'schedule') {
      const slug = post.current.content.slug;
      if (database.slugs.some(entry => entry.slug === slug && entry.postId !== id) || database.posts.some(other => other.id !== id && other.status === 'scheduled' && other.current.content.slug === slug)) throw new BlogError('Another article already uses this URL. Choose a different slug.', 409);
    }
    if (command.action === 'publish') {
      const slug = post.current.content.slug;
      for (const entry of database.slugs.filter(entry => entry.postId === id)) {
        entry.state = entry.slug === slug ? 'active' : 'redirect';
        entry.target = entry.slug === slug ? undefined : slug;
      }
      if (!database.slugs.some(entry => entry.slug === slug)) database.slugs.push({ slug, postId: id, state: 'active' });
    }
    if (command.action === 'unpublish') for (const entry of database.slugs.filter(entry => entry.postId === id)) { entry.state = 'gone'; delete entry.target; }
    database.posts[index] = post;
    return post;
  }
  command(id: string, command: BlogCommand, actor: BlogActor): Promise<BlogPost> {
    return this.transact(database => this.update(database, id, command, actor));
  }
  moveDraft(id: string, expectedVersion: unknown, actor: BlogActor, restore = false): Promise<BlogPost> {
    requireCapability(actor, 'write');
    return this.transact(database => {
      const source = restore ? (database.trash ?? []) : database.posts;
      const post = source.find(item => item.id === id);
      if (!post) throw new BlogError('Draft not found.', 404);
      if (!Number.isInteger(expectedVersion) || post.version !== expectedVersion) throw new BlogError('This draft changed in another window. Reload your stories before trying again.', 409);
      requireTrashable(post);
      post.version++; post.updatedAt = new Date().toISOString();
      post.audit.unshift({ id: randomUUID(), action: restore ? 'restored' : 'moved_to_trash', actorName: actor.name, at: post.updatedAt, note: '', revisionId: post.current.id });
      if (restore) {
        database.trash = source.filter(item => item.id !== id);
        database.posts.unshift(post);
      } else {
        database.posts = source.filter(item => item.id !== id);
        database.trash = [post, ...(database.trash ?? [])];
      }
      return post;
    });
  }
  async authors(): Promise<BlogAuthor[]> { return [...(await this.read()).authors ?? []].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)); }
  createAuthor(input: unknown, actor: BlogActor): Promise<BlogAuthor> {
    requireCapability(actor, 'write');
    const fields = validateAuthor(input);
    return this.transact(database => {
      const authors = database.authors ??= [];
      const slug = authorSlugCandidates(fields.name).find(candidate => !authors.some(author => author.id === candidate || author.slug === candidate));
      if (!slug) throw new BlogError('Too many authors share this name. Add a middle initial or credential to the name.', 409);
      const at = new Date().toISOString(), author: BlogAuthor = { id: slug, slug, ...fields, createdAt: at, updatedAt: at };
      authors.push(author);
      return author;
    });
  }
  updateAuthor(id: string, input: unknown, actor: BlogActor): Promise<BlogAuthor> {
    requireCapability(actor, 'write');
    const fields = validateAuthor(input);
    return this.transact(database => {
      const index = (database.authors ?? []).findIndex(author => author.id === id);
      if (index < 0) throw new BlogError('Author not found.', 404);
      const author = { ...database.authors![index], ...fields, updatedAt: new Date().toISOString() };
      database.authors![index] = author;
      return author;
    });
  }
  saveDistribution(id: string, input: unknown, actor: BlogActor): Promise<BlogChannelDraft> {
    requireCapability(actor, 'write');
    const value = object(input);
    const fields = object(value.fields);
    for (const [key, max] of Object.entries({ linkedinText: 10000, emailSubject: 200, emailPreview: 320, emailText: 20000 })) {
      if (typeof fields[key] !== 'string' || fields[key].length > max) throw new BlogError(`${key} must be text of at most ${max} characters.`);
    }
    return this.transact(database => {
      const post = database.posts.find(item => item.id === id);
      if (!post?.published || post.published.revisionId !== value.revisionId) throw new BlogError('The published article changed. Reload its distribution package.', 409);
      const existing = database.channelDrafts?.find(item => item.postId === id && item.revisionId === value.revisionId);
      if (value.draftVersion !== (existing?.version ?? 0)) throw new BlogError('These channel drafts changed in another window. Reload before saving.', 409);
      const draft: BlogChannelDraft = { postId: id, revisionId: post.published.revisionId, version: (existing?.version ?? 0) + 1, fields: { linkedinText: fields.linkedinText as string, emailSubject: fields.emailSubject as string, emailPreview: fields.emailPreview as string, emailText: fields.emailText as string } };
      database.channelDrafts = [...(database.channelDrafts ?? []).filter(item => item !== existing), draft];
      return draft;
    });
  }
  async publishDue(now = new Date()): Promise<void> {
    const snapshot = await this.read();
    if (!snapshot.posts.some(post => post.status === 'scheduled' && post.scheduledFor && new Date(post.scheduledFor) <= now)) return;
    await this.transact(database => {
      for (const post of database.posts) {
        if (post.status !== 'scheduled' || !post.scheduledFor || new Date(post.scheduledFor) > now) continue;
        if (post.scheduledRevisionId !== post.current.id) throw new BlogError('Scheduled revision mismatch.', 409);
        this.update(database, post.id, { action: 'publish', expectedVersion: post.version }, scheduler, now);
      }
    });
  }
}
