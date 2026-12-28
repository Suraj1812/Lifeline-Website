import type { ArticleRenderContext, BlogArticleSummary, BlogAuthor, BlogDestinations, BlogPost, PublishedArticle } from '../../types/blog.ts';
import { emptyContent, ID_PATTERN, safeUrl, SLUG_PATTERN, slugify, string, validateContent } from './validation.ts';
import { articleText, readingMinutes, renderContentBody } from './render.ts';
import { authorSlugFor } from './authors.ts';
import { resolveCta } from './cta.ts';
import { BLOG_CATEGORY_TOPICS } from './topics.ts';

// A published snapshot plus the listing fields stored on {prefix}public/{postId}.
export interface PublicArticle extends PublishedArticle { authorId: string; authorSlug: string; categorySlug: string }
export interface ArticleFilter { categorySlug?: string; authorSlug?: string; exclude?: string }

export function withListingFields(article: PublishedArticle, authors: BlogAuthor[] = []): PublicArticle {
  return { ...article, contentUpdatedAt: article.contentUpdatedAt || article.publishedAt, authorId: article.content.authorId ?? '', authorSlug: authorSlugFor(article.content, authors), categorySlug: slugify(article.content.category) };
}
export const newestFirst = (a: PublishedArticle, b: PublishedArticle) => b.publishedAt.localeCompare(a.publishedAt) || a.postId.localeCompare(b.postId);
export function selectArticles<T extends PublicArticle>(articles: T[], limit: number, filter: ArticleFilter = {}): T[] {
  return articles.filter(article => (!filter.categorySlug || article.categorySlug === filter.categorySlug) && (!filter.authorSlug || article.authorSlug === filter.authorSlug) && article.postId !== filter.exclude).sort(newestFirst).slice(0, limit);
}
// Explicitly expose published card fields only, never working revisions or review notes.
export function articleSummary(article: PublicArticle): BlogArticleSummary {
  const { postId, content, publishedAt, contentUpdatedAt, readingMinutes } = article;
  return {
    id: postId, title: content.title, slug: content.slug, excerpt: content.excerpt, category: content.category, categorySlug: article.categorySlug,
    authorName: content.authorName, authorSlug: article.authorSlug, coverUrl: content.coverUrl, coverAlt: content.coverAlt, publishedAt, contentUpdatedAt, readingMinutes,
  };
}
export function publicArticleSummaries(posts: BlogPost[], limit = 3, options: ArticleFilter & { authors?: BlogAuthor[] } = {}): BlogArticleSummary[] {
  return selectArticles(posts.flatMap(post => post.published ? [withListingFields(post.published, options.authors)] : []), limit, options).map(articleSummary);
}
// Same-category reads first (already newest first), topped up with the latest articles overall.
export function relatedArticles(sameCategory: BlogArticleSummary[], latest: BlogArticleSummary[], excludeId: string, count = 3): BlogArticleSummary[] {
  const picked: BlogArticleSummary[] = [];
  for (const article of [...sameCategory, ...latest]) if (picked.length < count && article.id !== excludeId && !picked.some(item => item.id === article.id)) picked.push(article);
  return picked;
}
export function renderContext(article: PublicArticle, sources: { author: BlogAuthor | null; reviewer: BlogAuthor | null; sameCategory: PublicArticle[]; latest: PublicArticle[]; nextWorkshop: BlogDestinations['nextWorkshop']; subscribeFormId: string }): ArticleRenderContext {
  return {
    author: sources.author, reviewer: sources.reviewer, related: relatedArticles(sources.sameCategory.map(articleSummary), sources.latest.map(articleSummary), article.postId),
    cta: resolveCta(article.content.cta, sources.nextWorkshop), healthTopic: BLOG_CATEGORY_TOPICS[article.content.category] ?? null, subscribeFormId: sources.subscribeFormId,
    ...(sources.nextWorkshop ? { nextWorkshop: sources.nextWorkshop } : {}),
  };
}
// Public renders never trust stored HTML or snapshots: the content is validated again and the
// HTML rendered afresh, so a document written straight to Firestore cannot inject markup.
export function renderPublished<T extends PublishedArticle>(article: T): T | null {
  let content;
  try { content = validateContent(article.content); } catch { return null; }
  return { ...article, content, html: renderContentBody(content), text: articleText(content), readingMinutes: readingMinutes(content), contentUpdatedAt: article.contentUpdatedAt || article.publishedAt };
}
const isoDate = (value: unknown) => typeof value === 'string' && value.length <= 40 && Number.isFinite(Date.parse(value)) ? value : '';
const text = (value: unknown, max: number) => { try { return typeof value === 'string' ? string(value.slice(0, max), 'Text', max) : ''; } catch { return ''; } };
const slugOr = (value: unknown, fallback: string) => typeof value === 'string' && SLUG_PATTERN.test(value) ? value : fallback;
// A listing row read from {prefix}public, which anyone can write (the rules are open): coerce every field.
export function publicDocument(id: string, data: Record<string, unknown>): PublicArticle | null {
  const stored = data.content && typeof data.content === 'object' ? data.content as Record<string, unknown> : {};
  const slug = text(stored.slug, 90), publishedAt = isoDate(data.publishedAt), minutes = Number(data.readingMinutes);
  if (!ID_PATTERN.test(id) || !SLUG_PATTERN.test(slug) || !publishedAt) return null;
  const content = {
    ...emptyContent(), title: text(stored.title, 160), slug, excerpt: text(stored.excerpt, 500), category: text(stored.category, 300),
    authorName: text(stored.authorName, 120), coverUrl: safeUrl(text(stored.coverUrl, 2000)) ? text(stored.coverUrl, 2000) : '', coverAlt: text(stored.coverAlt, 300),
    ...(stored.sourceHtml === undefined ? {} : { sourceHtml: '' }),
  };
  return {
    postId: id, revisionId: text(data.revisionId, 128), content, html: '', text: '', readingMinutes: Number.isInteger(minutes) && minutes > 0 && minutes < 1000 ? minutes : 1,
    publishedAt, updatedAt: isoDate(data.updatedAt) || publishedAt, contentUpdatedAt: isoDate(data.contentUpdatedAt) || publishedAt,
    authorId: typeof data.authorId === 'string' && ID_PATTERN.test(data.authorId) ? data.authorId : '',
    authorSlug: slugOr(data.authorSlug, slugify(content.authorName)), categorySlug: slugOr(data.categorySlug, slugify(content.category)),
  };
}
