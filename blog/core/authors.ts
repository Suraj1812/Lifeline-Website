import type { BlogAuthor, BlogContent } from '../../types/blog.ts';
import { BlogError, ID_PATTERN, object, safeUrl, SLUG_PATTERN, slugify, string } from './validation.ts';

export type BlogAuthorFields = Pick<BlogAuthor, 'name' | 'credentials' | 'jobTitle' | 'bio' | 'photoUrl' | 'photoAlt' | 'sameAs'>;
const optional = (value: unknown, label: string, max: number) => value === undefined ? '' : string(value, label, max);
export function validateAuthor(input: unknown): BlogAuthorFields {
  const value = object(input);
  const author: BlogAuthorFields = {
    name: string(value.name, 'Name', 120), credentials: optional(value.credentials, 'Credentials', 200), jobTitle: optional(value.jobTitle, 'Job title', 120),
    bio: optional(value.bio, 'Bio', 1200), photoUrl: optional(value.photoUrl, 'Photo URL', 2000), photoAlt: optional(value.photoAlt, 'Photo description', 300), sameAs: [],
  };
  if (!author.name) throw new BlogError('Add the author’s name.');
  if (author.photoUrl && !safeUrl(author.photoUrl)) throw new BlogError('Use an uploaded photo or an HTTPS photo URL.');
  if (author.photoUrl && !author.photoAlt) throw new BlogError('Describe the author’s photo.');
  if (value.sameAs !== undefined && (!Array.isArray(value.sameAs) || value.sameAs.length > 6)) throw new BlogError('Add up to six profile links.');
  author.sameAs = ((value.sameAs as unknown[] | undefined) ?? []).map(item => string(item, 'Profile link', 2000)).filter(Boolean);
  if (author.sameAs.some(url => !safeUrl(url, false))) throw new BlogError('Profile links need HTTPS URLs.');
  return author;
}
// A profile read back from storage (anyone can write it while the rules are open): invalid profiles count as missing.
export function storedAuthor(id: string, data: unknown): BlogAuthor | null {
  try {
    const value = object(data), fields = validateAuthor(value);
    if (!ID_PATTERN.test(id) || typeof value.slug !== 'string' || !SLUG_PATTERN.test(value.slug)) return null;
    const date = (item: unknown) => typeof item === 'string' && Number.isFinite(Date.parse(item)) ? item : '';
    return { id, slug: value.slug, ...fields, createdAt: date(value.createdAt), updatedAt: date(value.updatedAt) };
  } catch { return null; }
}
// An author's slug (and id) comes from the name once, on creation, and never changes.
export function authorSlugCandidates(name: string): string[] {
  const base = slugify(name).slice(0, 80).replace(/-$/, '') || 'author';
  return [base, ...Array.from({ length: 98 }, (_, index) => `${base}-${index + 2}`)];
}
// The author id named by unvalidated input, so a store can load the profile before validation runs.
export function authorIdOf(content: unknown): string {
  const value = content && typeof content === 'object' ? (content as Record<string, unknown>).authorId : undefined;
  return typeof value === 'string' ? value.trim() : '';
}
export function requireAuthor(content: BlogContent, author: BlogAuthor | null): void {
  if (content.authorId && (!author || author.id !== content.authorId)) throw new BlogError('Choose an existing author');
}
// The byline on the article is a snapshot of the profile, refreshed on save and publish.
export function withAuthorSnapshot(content: BlogContent, author: BlogAuthor | null): BlogContent {
  requireAuthor(content, author);
  return author && content.authorId ? { ...content, authorName: author.name, authorCredentials: author.credentials } : content;
}
export function authorSlugFor(content: Pick<BlogContent, 'authorId' | 'authorName'>, authors: BlogAuthor[] = []): string {
  return (content.authorId && authors.find(author => author.id === content.authorId)?.slug) || slugify(content.authorName);
}
