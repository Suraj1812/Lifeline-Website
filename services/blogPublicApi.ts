import type { BlogArticleSummary } from '@/types/blog';
import type { NavigationItem } from '@/types/siteContent';
import { healthTopicToCategory } from '@/blog/core/topics';
import { slugify } from '@/blog/core/validation';

// Enable production navigation only together with the authenticated publishing backend.
export const blogWebsiteEnabled = import.meta.env.VITE_BLOG_ENABLED !== 'false';
export const isBlogHref = (href: string) => href === '/blog' || href.startsWith('/blog/');

export function withBlogNavigation(items: NavigationItem[]): NavigationItem[] {
  if (!blogWebsiteEnabled || items.some(item => isBlogHref(item.href) || item.children?.some(child => isBlogHref(child.href)))) return items;
  const blog: NavigationItem = { id: 'lifeline-blog', label: 'Blogs', href: '/blog', children: [], order: 3, isActive: true, showInHeader: true, showInFooter: true, showInMobile: true, createdAt: '', updatedAt: '' };
  return [...items.slice(0, 3), blog, ...items.slice(3)];
}

// The blog category (as its URL slug) whose articles belong on a /health/<topic> page, or null when none does.
export function blogCategoryForHealthTopic(topicSlug: string): string | null {
  const category = healthTopicToCategory(topicSlug);
  return category ? slugify(category) : null;
}
export function getLatestBlogArticles(signal?: AbortSignal): Promise<BlogArticleSummary[]> {
  return getBlogArticles({ limit: 3 }, signal);
}
export async function getBlogArticles({ limit, category }: { limit: number; category?: string }, signal?: AbortSignal): Promise<BlogArticleSummary[]> {
  const query = new URLSearchParams({ limit: String(limit), ...(category ? { category } : {}) });
  const response = await fetch(`/api/blog/articles?${query}`, { signal, credentials: 'omit' });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Blog articles are unavailable.');
  const data = await response.json();
  if (!Array.isArray(data.articles)) throw new Error('Blog articles are unavailable.');
  return data.articles;
}
