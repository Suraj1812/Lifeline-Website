import { DomUtils, ElementType, parseDocument } from 'htmlparser2';
import { BLOG_NAME, type ArticleRenderContext, type BlogArticleSummary, type BlogAuthor, type BlogContent, type BlogHealthTopic, type PublishedArticle, type ResolvedCta } from '../../types/blog.ts';
import { escapeHtml as e } from '../core/render.ts';
import { slugify } from '../core/validation.ts';
import { siteChromeHead } from './siteChrome.ts';
import { BLOG_STYLESHEET_VERSION } from './siteChromeFallback.generated.ts';
import { absoluteUrl, jsonLd, PUBLISHER_NAME } from './structuredData.ts';

// Listing rows from the store also carry their author and category slugs.
export type RenderableArticle = PublishedArticle & { authorSlug?: string; categorySlug?: string };
export interface ArticleView {
  article: RenderableArticle; content: BlogContent; context: ArticleRenderContext; origin: string;
  canonical: string; authorSlug: string; categorySlug: string;
}
export function articleView(article: RenderableArticle, origin: string, context: ArticleRenderContext): ArticleView {
  const content = article.content;
  return {
    article, content, context, origin, canonical: `${origin}/blog/${content.slug}`,
    authorSlug: context.author?.slug || article.authorSlug || slugify(content.authorName), categorySlug: article.categorySlug || slugify(content.category),
  };
}

export const formatDate = (value: string) => new Date(value).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const time = (value: string) => `<time datetime="${e(value)}">${e(formatDate(value))}</time>`;
// Only a substantive update (more than a day after publishing) is shown as "Updated".
export const wasUpdated = (article: PublishedArticle) => Date.parse(article.contentUpdatedAt || article.publishedAt) - Date.parse(article.publishedAt) > 86_400_000;
export const attributes = (values: Record<string, string>) => Object.entries(values).map(([name, value]) => ` ${name}="${e(value)}"`).join('');

const FONTS = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
// What a link preview (WhatsApp, iMessage, Facebook, LinkedIn, X) shows. Width and height only when both are known.
export interface SocialPreview { title: string; description: string; image?: string; imageAlt?: string; imageWidth?: number; imageHeight?: number; url?: string }
export interface HeadOptions {
  title: string; description: string; canonical?: string; production: boolean; noindex?: boolean;
  type: 'article' | 'website'; image?: string; schemas?: object[]; chrome?: boolean;
  // A shared card (?card=) has its own preview; the page's title, description and canonical stay the article's.
  social?: SocialPreview;
}
// Our stylesheet comes after an imported design's own styles, so its scoped reset wins ties.
export function pageHead(options: HeadOptions, designHead = ''): string {
  const robots = !options.production ? 'noindex,nofollow' : options.noindex ? 'noindex,max-image-preview:large' : 'max-image-preview:large';
  const title = options.title === BLOG_NAME ? BLOG_NAME : `${options.title} | ${BLOG_NAME}`;
  const social: SocialPreview = options.social ?? { title: options.title, description: options.description, image: options.image, url: options.canonical };
  const meta = (key: string, value: string | undefined, attribute = 'property') => value ? `<meta ${attribute}="${key}" content="${e(value)}">` : '';
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="${robots}"><title>${e(title)}</title>`
    + (options.description ? `<meta name="description" content="${e(options.description)}">` : '')
    + (options.canonical ? `<link rel="canonical" href="${e(options.canonical)}">` : '') + meta('og:url', social.url)
    + `<meta property="og:site_name" content="${PUBLISHER_NAME}"><meta property="og:title" content="${e(social.title)}">${meta('og:description', social.description)}<meta property="og:type" content="${options.type}">`
    + meta('og:image', social.image) + (social.image && social.imageWidth && social.imageHeight ? `${meta('og:image:width', String(social.imageWidth))}${meta('og:image:height', String(social.imageHeight))}` : '')
    + (social.image ? meta('og:image:alt', social.imageAlt) : '') + '<meta name="twitter:card" content="summary_large_image">'
    + (options.type === 'article' ? `${meta('twitter:title', social.title, 'name')}${meta('twitter:description', social.description, 'name')}${meta('twitter:image', social.image, 'name')}` : '')
    + `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${FONTS}">`
    + `<link rel="alternate" type="application/rss+xml" href="/blog-feed.xml" title="${BLOG_NAME}">${options.chrome === false ? '' : siteChromeHead()}${designHead}<link rel="stylesheet" href="/styles/blog-article.css?v=${BLOG_STYLESHEET_VERSION}">`
    + '<noscript><style>.lb-share [data-share="copy"]{display:none}</style></noscript>'
    + (options.schemas ?? []).map(jsonLd).join('');
}
export const skipLink = (label: string) => `<a class="lb-x lb-skip" href="#main-content">${label}</a>`;
// Staging and previews only: never on the live site.
export function editionNotice(preview: boolean): string {
  return `<div class="lb-x lb-notice" role="note"><strong>${preview ? 'DRAFT PREVIEW' : 'PREVIEW EDITION'}</strong> <span>${preview ? 'Unpublished revision' : 'Not the live website'}</span> <a href="/admin/blog">Open editorial studio &#8599;</a></div>`;
}
export function crumbs(view: ArticleView): Array<{ name: string; path: string }> {
  return [{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blog' }, ...(view.content.category ? [{ name: view.content.category, path: `/blog/category/${view.categorySlug}` }] : [])];
}
export function breadcrumbs(view: ArticleView): string {
  return `<nav class="lb-breadcrumbs" aria-label="Breadcrumb"><ol>${crumbs(view).map(crumb => `<li><a href="${e(crumb.path)}">${e(crumb.name)}</a></li>`).join('')}</ol></nav>`;
}
const personLink = (profile: BlogAuthor | null, name: string, slug: string, rel = '') => `<a href="/blog/authors/${e(profile?.slug || slug)}"${rel ? ` rel="${rel}"` : ''}>${e(profile?.name || name)}</a>`;
// Author, optional medical review, dates and reading time. Review lines appear only when they are true.
export function bylineItems(view: ArticleView, readingMinutes: number, preview = false): string[] {
  const { article, content, context } = view, credentials = context.author?.credentials || content.authorCredentials;
  const items = [`<span>By ${content.authorName || context.author ? personLink(context.author, content.authorName, view.authorSlug, 'author') : 'the Lifeline team'}${credentials ? `, ${e(credentials)}` : ''}</span>`];
  if (context.reviewer) items.push(`<span>Medically reviewed by ${personLink(context.reviewer, context.reviewer.name, context.reviewer.slug)}${context.reviewer.credentials ? `, ${e(context.reviewer.credentials)}` : ''}</span>`);
  if (content.lastReviewedAt) items.push(`<span>Last reviewed ${time(content.lastReviewedAt)}</span>`);
  if (preview) items.push('<span>Unpublished working revision</span>');
  else {
    items.push(`<span>${time(article.publishedAt)}</span>`);
    if (wasUpdated(article)) items.push(`<span>Updated ${time(article.contentUpdatedAt)}</span>`);
  }
  items.push(`<span>${readingMinutes} min read</span>`);
  return items;
}

// Conversion blocks. Every block is an `lb-x` island: scoped styles that an imported design cannot restyle.
export function ctaCard(cta: ResolvedCta, placement: 'sidebar' | 'inline'): string {
  return `<aside class="lb-x lb-cta lb-cta--${placement}" data-cta-placement="${placement}" aria-label="Your next step"><p class="lb-eyebrow">Your next step</p><p class="lb-cta-text">${e(cta.description)}</p><a class="lb-button" href="${e(cta.href)}">${e(cta.label)} <span aria-hidden="true">&rarr;</span></a></aside>`;
}
export function emailBox(formId: string): string {
  if (!formId) return '';
  return `<form class="lb-subscribe" data-form-id="${e(formId)}" aria-labelledby="lb-subscribe-title" novalidate><h2 class="lb-subscribe-title" id="lb-subscribe-title">Get new articles by email</h2>`
    + '<fieldset class="lb-subscribe-fields" disabled><legend class="lb-visually-hidden">Subscribe to the Lifeline Blog</legend><label class="lb-subscribe-label" for="lb-subscribe-email">Email address</label>'
    + '<div class="lb-subscribe-row"><input id="lb-subscribe-email" type="email" name="email" autocomplete="email" inputmode="email" required placeholder="you@example.com"><button class="lb-button" type="submit">Subscribe</button></div>'
    + '<div class="lb-hp" aria-hidden="true"><label>Leave this empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div></fieldset>'
    + '<p class="lb-consent">We\'ll email you new articles. Unsubscribe anytime. <a href="/privacy-policy">Privacy</a></p><p class="lb-subscribe-status" role="status" aria-live="polite"></p>'
    + '<noscript><p class="lb-consent">Turn on JavaScript to subscribe to new articles.</p></noscript></form>';
}
export function endCard(cta: ResolvedCta, email = ''): string {
  const quiz = cta.type === 'quiz' ? '' : '<p class="lb-quiz">Not sure where to start? <a href="/assessment">Take the 3-minute wellness quiz</a></p>';
  return `<section class="lb-x lb-end-card" data-cta-placement="end" aria-labelledby="lb-end-title"><h2 class="lb-end-title" id="lb-end-title">Your next step</h2><p class="lb-cta-text">${e(cta.description)}</p>`
    + `<a class="lb-button" href="${e(cta.href)}">${e(cta.label)} <span aria-hidden="true">&rarr;</span></a>${quiz}${email ? `<div class="lb-email">${email}</div>` : ''}</section>`;
}
export function mobileBar(cta: ResolvedCta): string {
  return `<div class="lb-x lb-mobile-bar" data-cta-placement="mobile-bar" hidden><a class="lb-button" href="${e(cta.href)}">${e(cta.label)}</a><button class="lb-mobile-bar-close" type="button" data-lb-dismiss aria-label="Hide this suggestion">&times;</button></div>`;
}
const shareLink = (url: string, channel: string) => `${url}?utm_source=${channel}&utm_medium=share&utm_campaign=blog`;
// One button slot rendered visible, so the row is final at first paint: "Copy link", which the page script relabels
// "Share" (the native sheet) on phones. Without JavaScript a <noscript> style in the head hides it; the links still work.
export function shareRow(view: ArticleView): string {
  const { canonical, content } = view, title = content.title, links = {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title} ${shareLink(canonical, 'whatsapp')}`)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareLink(canonical, 'facebook'))}`,
    email: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${content.excerpt}\n\n${shareLink(canonical, 'email')}`)}`,
  };
  return `<section class="lb-x lb-share" aria-labelledby="lb-share-title" data-share-url="${e(canonical)}" data-share-title="${e(title)}"><h2 class="lb-share-title" id="lb-share-title">Share this article</h2><div class="lb-share-actions">`
    + '<button class="lb-share-button" type="button" data-share="copy">Copy link</button>'
    + `<a class="lb-share-button" data-share="whatsapp" href="${e(links.whatsapp)}" target="_blank" rel="noopener noreferrer">WhatsApp</a><a class="lb-share-button" data-share="facebook" href="${e(links.facebook)}" target="_blank" rel="noopener noreferrer">Facebook</a><a class="lb-share-button" data-share="email" href="${e(links.email)}">Email</a>`
    + '</div><p class="lb-share-status" role="status" aria-live="polite"></p></section>';
}
export function takeaways(items: string[]): string {
  return items.length ? `<section class="lb-x lb-takeaways" aria-labelledby="lb-takeaways-title"><h2 class="lb-eyebrow" id="lb-takeaways-title">At a glance</h2><ul>${items.map(item => `<li>${e(item)}</li>`).join('')}</ul></section>` : '';
}
export function sources(items: BlogContent['sources']): string {
  return items.length ? `<section class="lb-x lb-sources" aria-labelledby="lb-sources-title"><h2 class="lb-section-title" id="lb-sources-title">Sources &amp; further reading</h2><ol>${items.map(source => `<li><a href="${e(source.url)}" rel="noopener noreferrer" target="_blank">${e(source.label)}</a></li>`).join('')}</ol></section>` : '';
}
export const disclaimer = () => '<p class="lb-x lb-disclaimer">This article is for general education and does not replace advice from your healthcare professional.</p>';
// The one placeholder for an article without a cover, on every card: brand tint, the category name and a subtle leaf.
// Keep the mark and the CSS block in step with components/blog/CoverPlaceholder.tsx and cover-placeholder.css (tested).
const COVER_MARK = '<svg class="lb-cover-mark" viewBox="0 0 48 48" focusable="false" aria-hidden="true"><path d="M24 5C13.5 11.5 8 19.6 8 28a16 16 0 0 0 32 0C40 19.6 34.5 11.5 24 5Zm1.5 36.9V19.5a1.5 1.5 0 0 0-3 0v22.4A13 13 0 0 1 11 28c0-6.6 4.3-13.4 13-19.4 8.7 6 13 12.8 13 19.4a13 13 0 0 1-11.5 13.9Z"/></svg>';
export const coverPlaceholder = (category: string) => `<span class="lb-cover lb-cover--placeholder" aria-hidden="true">${COVER_MARK}<span class="lb-cover-label">${e(category)}</span></span>`;
export function related(articles: BlogArticleSummary[]): string {
  if (!articles.length) return '';
  return `<section class="lb-x lb-related" aria-labelledby="lb-related-title"><h2 class="lb-section-title" id="lb-related-title">Related articles</h2><ul class="lb-related-list">${articles.map(article => `<li><a class="lb-related-card" href="/blog/${e(article.slug)}">`
    + (article.coverUrl ? `<img class="lb-related-image" src="${e(article.coverUrl)}" alt="" width="600" height="360" loading="lazy">` : coverPlaceholder(article.category))
    + `<span class="lb-related-copy"><span class="lb-eyebrow">${e(article.category)}</span><h3 class="lb-related-heading">${e(article.title)}</h3><span class="lb-meta">${article.readingMinutes} min read</span></span></a></li>`).join('')}</ul></section>`;
}
export const topicLink = (topic: BlogHealthTopic | null) => topic ? `<p class="lb-x lb-topic"><a href="/health/${e(topic.slug)}">Learn more about ${e(topic.label)} <span aria-hidden="true">&rarr;</span></a></p>` : '';
export function bodyData(view: ArticleView): Record<string, string> {
  return { 'data-article-id': view.article.postId, 'data-slug': view.content.slug, 'data-category': view.categorySlug };
}
export const socialImage = (view: ArticleView) => view.content.coverUrl ? absoluteUrl(view.content.coverUrl, view.origin) : undefined;

type Element = ReturnType<typeof DomUtils.findAll>[number];
const INLINE_CTA_MIN_WORDS = 600, INLINE_CTA_AT = 0.4;
const insideTable = (element: Element) => { for (let node = element.parent; node && node.type === ElementType.Tag; node = node.parent) if ((node as Element).name === 'table') return true; return false; };
// Adds heading anchors, a scroll wrapper around each table, and the inline CTA at the first top-level block
// boundary past 40% of the words (never inside a list, table, quote or card grid, never right after a heading).
export function enhanceArticleBody(html: string, inlineCta: string): { html: string; headings: Array<{ id: string; title: string }> } {
  const document = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const inserts: Array<{ at: number; order: number; text: string }> = [];
  for (const table of DomUtils.findAll(element => element.name === 'table' && !insideTable(element), document.children)) {
    inserts.push({ at: table.startIndex!, order: 2, text: '<div class="table-scroll" role="region" aria-label="Table" tabindex="0">' }, { at: table.endIndex! + 1, order: 0, text: '</div>' });
  }
  const blocks = document.children.filter((node): node is Element => node.type === ElementType.Tag);
  const counts = blocks.map(block => DomUtils.textContent(block).split(/\s+/).filter(Boolean).length), total = counts.reduce((sum, count) => sum + count, 0);
  if (inlineCta && total >= INLINE_CTA_MIN_WORDS) {
    let seen = 0;
    for (let index = 0; index < blocks.length - 1; index++) {
      seen += counts[index];
      if (seen >= total * INLINE_CTA_AT && !['h2', 'h3'].includes(blocks[index].name)) { inserts.push({ at: blocks[index].endIndex! + 1, order: 1, text: inlineCta }); break; }
    }
  }
  let result = '', last = 0;
  for (const insert of inserts.sort((a, b) => a.at - b.at || a.order - b.order)) { result += html.slice(last, insert.at) + insert.text; last = insert.at; }
  result += html.slice(last);
  let index = 0;
  const headings: Array<{ id: string; title: string }> = [];
  const withAnchors = result.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_match, level: string, text: string) => {
    const id = `section-${++index}`;
    headings.push({ id, title: text.replace(/<[^>]+>/g, '') });
    return `<h${level} id="${id}">${text}</h${level}>`;
  });
  return { html: withAnchors, headings };
}
