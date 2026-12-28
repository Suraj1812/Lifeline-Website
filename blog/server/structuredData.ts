import type { BlogAuthor } from '../../types/blog.ts';
import type { ArticleView } from './articleParts.ts';

// JSON-LD sits inside a <script>, so `<` is written as its JSON escape and can never close the element.
const ESCAPED_LESS_THAN = `${String.fromCharCode(92)}u003c`;
export const jsonLd = (data: object) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, ESCAPED_LESS_THAN)}</script>`;
export const absoluteUrl = (url: string, origin: string) => new URL(url, `${origin}/`).href;
export const PUBLISHER_NAME = 'Lifeline Wellness Institute';
// The dark-text logo reads on the white backgrounds search results use (logo.png is white text).
const LOGO = { path: '/logo-dark.png', width: 600, height: 273 };

export function person(origin: string, profile: BlogAuthor | null, name: string, slug: string): object {
  return {
    '@type': 'Person', name: profile?.name || name, url: `${origin}/blog/authors/${profile?.slug || slug}`,
    ...(profile?.jobTitle ? { jobTitle: profile.jobTitle } : {}), ...(profile?.sameAs.length ? { sameAs: profile.sameAs } : {}),
  };
}
const publisher = (origin: string) => ({ '@type': 'Organization', name: PUBLISHER_NAME, url: origin, logo: { '@type': 'ImageObject', url: `${origin}${LOGO.path}`, width: LOGO.width, height: LOGO.height } });

// dateModified is the last substantive update (a "significant update" on republish), never the last save.
export function blogPosting(view: ArticleView): object {
  const { article, content, context, origin, canonical } = view, reviewer = context.reviewer;
  return {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: content.title, description: content.seoDescription || content.excerpt,
    ...(content.coverUrl ? { image: [absoluteUrl(content.coverUrl, origin)] } : {}),
    datePublished: article.publishedAt, dateModified: article.contentUpdatedAt || article.publishedAt,
    ...(content.category ? { articleSection: content.category } : {}),
    mainEntityOfPage: {
      '@type': 'WebPage', '@id': canonical,
      ...(reviewer ? { reviewedBy: person(origin, reviewer, reviewer.name, reviewer.slug) } : {}), ...(content.lastReviewedAt ? { lastReviewed: content.lastReviewedAt } : {}),
    },
    author: person(origin, context.author, content.authorName, view.authorSlug), publisher: publisher(origin),
  };
}
export function breadcrumbList(origin: string, crumbs: Array<{ name: string; path: string }>): object {
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, name: crumb.name, item: `${origin}${crumb.path}` })) };
}
export function profilePage(origin: string, author: BlogAuthor | null, name: string, slug: string): object {
  const url = `${origin}/blog/authors/${slug}`;
  return {
    '@context': 'https://schema.org', '@type': 'ProfilePage', url,
    ...(author?.createdAt ? { dateCreated: author.createdAt } : {}), ...(author?.updatedAt ? { dateModified: author.updatedAt } : {}),
    mainEntity: {
      '@type': 'Person', name: author?.name || name, url, ...(author?.jobTitle ? { jobTitle: author.jobTitle } : {}), ...(author?.bio ? { description: author.bio } : {}),
      ...(author?.photoUrl ? { image: author.photoUrl } : {}), ...(author?.sameAs.length ? { sameAs: author.sameAs } : {}),
    },
  };
}
