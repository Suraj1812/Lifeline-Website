import type { BlogActor, BlogAuthor, BlogChannelDraft, BlogChannelText, BlogCommand, BlogContent, BlogDestinations, BlogDistribution, BlogPost, BlogStats } from '@/types/blog';

import { auth } from '@/services/firebase';
export const isLocalBlog = import.meta.env.MODE === 'blog';

export interface BlogBootstrap { token: string; actors: BlogActor[]; posts: BlogPost[]; trash: BlogPost[]; mode: 'local' | 'staging' | 'production'; nextCursor?: string | null }
export type BlogAuthorInput = Pick<BlogAuthor, 'name' | 'credentials' | 'jobTitle' | 'bio' | 'photoUrl' | 'photoAlt' | 'sameAs'>;
// The status lets the studio tell a conflict (409) or an offline browser (0) from other failures.
export class BlogApiError extends Error {
  constructor(message: string, public status: number) { super(message); this.name = 'BlogApiError'; }
}
export const OFFLINE_MESSAGE = 'You\'re offline. Your changes are kept in this browser.';
const SERVER_MESSAGE = 'The server had a problem. Try again in a minute.';
let sessionToken = '', sessionActor = '';
// Writes wait for an in-flight bootstrap: the local server's POST token only exists once it has answered.
let bootstrapping: Promise<unknown> = Promise.resolve();
async function send<T>(path: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/blog${path}`, init);
  } catch (error) {
    if (error instanceof TypeError) throw new BlogApiError(OFFLINE_MESSAGE, 0);
    throw error;
  }
  // A proxy or hosting error page is HTML, so only JSON bodies are parsed.
  const isJson = response.headers.get('content-type')?.includes('application/json') ?? false;
  if (!response.ok) {
    const data: unknown = isJson ? await response.json().catch(() => null) : null;
    const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' ? data.error : SERVER_MESSAGE;
    throw new BlogApiError(message, response.status);
  }
  if (!isJson) throw new BlogApiError(SERVER_MESSAGE, response.status);
  return await response.json() as T;
}
async function request<T>(path: string, actor?: string, body?: unknown): Promise<T> {
  if (body !== undefined) await bootstrapping;
  const token = !isLocalBlog ? await auth?.currentUser?.getIdToken() : undefined;
  return send<T>(path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), 'x-blog-token': sessionToken, ...(actor ? { 'x-blog-actor': actor } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
export const blogLocalApi = {
  async bootstrap(cursor?: string) { const pending = request<BlogBootstrap>(`/bootstrap${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`); bootstrapping = pending.catch(() => undefined); const data = await pending; sessionToken = data.token; sessionActor = data.actors[0]?.id ?? ''; return data; },
  get: (id: string) => request<BlogPost>(`/posts/${encodeURIComponent(id)}`),
  // imported: true only from a server that renders imported designs unsealed; anything else keeps the sandbox.
  savedPreview: (id: string) => request<{ html: string; imported?: boolean }>(`/posts/${encodeURIComponent(id)}/preview`),
  create: (content: BlogContent, actor: string) => request<BlogPost>('/posts', actor, { content }),
  preview: (content: BlogContent, actor: string) => request<{ html: string; imported?: boolean }>('/preview', actor, { content }),
  command: (id: string, command: BlogCommand, actor: string) => request<BlogPost>(`/posts/${encodeURIComponent(id)}/command`, actor, command),
  moveDraft: (id: string, expectedVersion: number, actor: string, restore = false) => request<BlogPost>(`/posts/${encodeURIComponent(id)}/${restore ? 'restore' : 'trash'}`, actor, { expectedVersion }),
  distribution: (id: string, actor: string) => request<BlogDistribution>(`/posts/${encodeURIComponent(id)}/distribution`, actor),
  saveDistribution: (id: string, actor: string, revisionId: string, draftVersion: number, fields: BlogChannelText) => request<BlogChannelDraft>(`/posts/${encodeURIComponent(id)}/distribution`, actor, { revisionId, draftVersion, fields }),
  stats: (id: string) => request<BlogStats>(`/posts/${encodeURIComponent(id)}/stats`),
  destinations: () => request<BlogDestinations>('/destinations'),
  authors: () => request<{ authors: BlogAuthor[] }>('/authors'),
  createAuthor: (fields: BlogAuthorInput, actor: string) => request<BlogAuthor>('/authors', actor, fields),
  updateAuthor: (id: string, fields: BlogAuthorInput, actor: string) => request<BlogAuthor>(`/authors/${encodeURIComponent(id)}`, actor, fields),
  // Local studio only (the cloud uploads straight to Storage): raw image bytes in, a /blog-local-uploads/ URL out.
  uploadLocalImage: async (file: Blob) => { await bootstrapping; return send<{ url: string }>('/uploads', { method: 'POST', headers: { 'Content-Type': file.type, 'x-blog-token': sessionToken, 'x-blog-actor': sessionActor }, body: file }); },
};
