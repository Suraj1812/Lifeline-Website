import { BLOG_CATEGORIES, BLOG_NAME, type ArticleRenderContext, type BlogAuthor, type BlogContent, type BlogDestinations, type PublishedArticle } from '../../types/blog.ts';
import { escapeHtml as e, renderArticleBody, readingMinutes } from '../core/render.ts';
import { resolveCta } from '../core/cta.ts';
import { storySearchText } from '../core/search.ts';
import { BLOG_CATEGORY_TOPICS } from '../core/topics.ts';
import { slugify } from '../core/validation.ts';
import { importedArticlePage, importedPreviewPage } from './importedPage.ts';
import { siteChromeFooter, siteChromeNav } from './siteChrome.ts';
import { absoluteUrl, blogPosting, breadcrumbList, profilePage } from './structuredData.ts';
import {
  articleView, attributes, bodyData, breadcrumbs, bylineItems, coverPlaceholder, crumbs, ctaCard, disclaimer, editionNotice, emailBox, endCard, enhanceArticleBody,
  formatDate, mobileBar, pageHead, related, shareRow, skipLink, socialImage, sources, takeaways, topicLink, type ArticleView, type HeadOptions, type RenderableArticle,
} from './articleParts.ts';

interface WrittenOptions { production: boolean; preview: boolean }
// Breadcrumbs and hero, then "At a glance" leading the body (answer engines cite early summaries most), the body with
// one inline CTA, a sidebar (contents and CTA), then the conversion zone. Below 900px the sidebar is hidden: the contents
// show before the text as a collapsed disclosure, and the inline card, end card and mobile bar carry the CTA.
function writtenArticlePage(view: ArticleView, options: WrittenOptions): string {
  const { article, content, context } = view, minutes = options.preview ? readingMinutes(content) : article.readingMinutes;
  const { html, headings } = enhanceArticleBody(article.html, ctaCard(context.cta, 'inline'));
  const cover = content.coverUrl ? `<img class="article-cover" src="${e(content.coverUrl)}" alt="${e(content.coverAlt)}" width="1200" height="630" fetchpriority="high">` : '';
  const hero = `<header class="article-hero"><div class="journal-wrap">${breadcrumbs(view)}<p class="eyebrow">${e(content.category)}</p><h1>${e(content.title || 'Untitled article')}</h1>${content.excerpt ? `<p class="article-dek">${e(content.excerpt)}</p>` : ''}<div class="article-byline">${bylineItems(view, minutes, options.preview).join('')}</div>${cover}</div></header>`;
  const links = headings.map(heading => `<li><a href="#${heading.id}">${heading.title}</a></li>`).join('');
  const contents = headings.length ? `<nav class="contents" aria-labelledby="lb-contents-title"><p class="eyebrow" id="lb-contents-title">In this article</p><ol>${links}</ol></nav>` : '';
  const toc = headings.length ? `<details class="lb-x lb-toc"><summary>In this article</summary><nav aria-label="In this article"><ol>${links}</ol></nav></details>` : '';
  const sidebar = `<aside class="article-sidebar" aria-label="In this article">${contents}${ctaCard(context.cta, 'sidebar')}</aside>`;
  const after = `<div class="lb-x lb-after" data-lb-article-end>${sources(content.sources)}${disclaimer()}${shareRow(view)}${related(context.related)}${topicLink(context.healthTopic)}${endCard(context.cta, emailBox(context.subscribeFormId))}</div>`;
  const head: HeadOptions = options.preview
    ? { title: `Preview: ${content.title}`, description: content.excerpt, canonical: view.canonical, production: options.production, noindex: true, type: 'article', chrome: false }
    : { title: content.seoTitle || content.title, description: content.seoDescription || content.excerpt, canonical: view.canonical, production: options.production, type: 'article', image: socialImage(view), schemas: [blogPosting(view), breadcrumbList(view.origin, crumbs(view))] };
  const main = `<main id="main-content" tabindex="-1">${hero}<div class="journal-wrap article-grid"><article class="article-body">${takeaways(content.takeaways)}${toc}${html}</article>${sidebar}${after}</div></main>${mobileBar(context.cta)}`;
  const notice = !options.production || options.preview ? editionNotice(options.preview) : '';
  // Studio previews render in a sandboxed frame without the site chrome or any script.
  if (options.preview) return `<!doctype html><html lang="en"><head>${pageHead(head)}</head><body class="lb-page">${skipLink('Skip to article')}${notice}${main}</body></html>`;
  return `<!doctype html><html lang="en"><head>${pageHead(head)}</head><body${attributes({ class: 'lb-page', ...bodyData(view) })}>${skipLink('Skip to article')}${siteChromeNav()}${notice}${main}${siteChromeFooter()}</body></html>`;
}
// card: a validated ?card= id (shareCardId). Only imported designs have cards; written articles ignore it.
export function articlePage(article: RenderableArticle, origin: string, production: boolean, context: ArticleRenderContext, { card = null }: { card?: string | null } = {}): string {
  const view = articleView(article, origin, context);
  return article.content.sourceHtml !== undefined ? importedArticlePage(view, production, card) : writtenArticlePage(view, { production, preview: false });
}
// The working revision as it will look: no stored snapshot, so dates, author profile and related reads are placeholders.
export function previewPage(content: BlogContent, origin: string, production = false): string {
  if (content.sourceHtml !== undefined) return importedPreviewPage(content, origin);
  const now = new Date().toISOString();
  const article: PublishedArticle = { postId: 'preview', revisionId: 'preview', content, html: renderArticleBody(content.document), text: '', readingMinutes: readingMinutes(content), publishedAt: now, updatedAt: now, contentUpdatedAt: now };
  const context: ArticleRenderContext = { author: null, reviewer: null, related: [], cta: resolveCta(content.cta, null), healthTopic: BLOG_CATEGORY_TOPICS[content.category] ?? null, subscribeFormId: '' };
  return writtenArticlePage(articleView(article, origin, context), { production, preview: true });
}

interface PageShell { head: HeadOptions; main: string; skip?: string }
function page({ head, main, skip = 'Skip to main content' }: PageShell): string {
  const notice = head.production ? '' : editionNotice(false);
  return `<!doctype html><html lang="en"><head>${pageHead(head)}</head><body class="lb-page">${skipLink(skip)}${siteChromeNav()}${notice}<main id="main-content" tabindex="-1">${main}</main>${siteChromeFooter()}</body></html>`;
}
// One article per card (the 404 page's suggestions): the title link covers the whole card (a stretched link), so the
// category label can be its own link without nesting links. The first row is never lazy-loaded.
function card(article: RenderableArticle, eager: boolean, heading: 'h2' | 'h3' = 'h2'): string {
  const content = article.content, categorySlug = article.categorySlug || slugify(content.category);
  const image = content.coverUrl ? `<img class="journal-card-image" src="${e(content.coverUrl)}" alt="${e(content.coverAlt)}" width="600" height="360"${eager ? '' : ' loading="lazy"'}>` : coverPlaceholder(content.category);
  const category = categorySlug ? `<a href="/blog/category/${e(categorySlug)}">${e(content.category)}</a>` : e(content.category);
  return `<article class="journal-card">${image}<div class="journal-card-body"><p class="eyebrow">${category}</p><${heading}><a class="journal-card-link" href="/blog/${e(content.slug)}">${e(content.title)}</a></${heading}>`
    + `<p class="journal-card-excerpt">${e(content.excerpt)}</p><footer><time datetime="${e(article.publishedAt)}">${e(formatDate(article.publishedAt))}</time> <span>${article.readingMinutes} min read</span></footer></div></article>`;
}
const cardGrid = (articles: RenderableArticle[], heading: 'h2' | 'h3' = 'h2') => `<div class="journal-cards">${articles.map((article, index) => card(article, index < 3, heading)).join('')}</div>`;
const sameAsLabel = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
function authorCard(author: BlogAuthor | null, name: string): string {
  const role = [author?.credentials, author?.jobTitle].filter(Boolean).map(value => e(value!)).join(' · ');
  return `<section class="lb-author-card" aria-label="About the author">${author?.photoUrl ? `<img class="lb-author-photo" src="${e(author.photoUrl)}" alt="${e(author.photoAlt)}" width="120" height="120">` : ''}<div><h1>${e(name)}</h1>`
    + `${role ? `<p class="lb-author-role">${role}</p>` : ''}${author?.bio ? `<p class="lb-author-bio">${e(author.bio)}</p>` : ''}`
    + `${author?.sameAs.length ? `<ul class="lb-author-links">${author.sameAs.map(url => `<li><a href="${e(url)}" rel="me noopener noreferrer" target="_blank">${e(sameAsLabel(url))}</a></li>`).join('')}</ul>` : ''}</div></section>`;
}
const STORIES_PER_PAGE = 9;
export const BLOG_TRUST_LINE = 'Practical ideas for living well, from the team that has guided people back to health since 2002.';
export interface ListingTopic { name: string; slug: string }
export interface ListingView {
  author?: BlogAuthor | null;
  // The categories that have a published post, for the topic chips. null when they could not be read: no chips.
  topics?: ListingTopic[] | null;
  nextWorkshop?: BlogDestinations['nextWorkshop'];
  // A search results page: the articles passed in are the matches. `available` is false when the posts could not be read.
  search?: { query: string; available: boolean };
}
// Chips follow the studio's category order.
export function listingTopics(articles: Array<{ content: { category: string }; categorySlug?: string }>): ListingTopic[] {
  const topics = new Map<string, string>();
  for (const article of articles) {
    const slug = article.categorySlug || slugify(article.content.category);
    if (slug && article.content.category && !topics.has(slug)) topics.set(slug, article.content.category);
  }
  const rank = (name: string) => { const index = BLOG_CATEGORIES.indexOf(name); return index < 0 ? BLOG_CATEGORIES.length : index; };
  return [...topics].map(([slug, name]) => ({ name, slug })).sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}

const shortDate = (value: string) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
// Initials stand in for author photos on listing cards (a photo would cost a read per author).
function initials(name: string): string {
  const words = name.replace(/^(?:dr|mr|mrs|ms|prof)\.?\s+/i, '').match(/[\p{L}\p{N}]+/gu) ?? [];
  return ((words[0]?.[0] ?? '') + (words.length > 1 ? words.at(-1)![0] : '')).toUpperCase() || 'L';
}
type StoryKind = 'lead' | 'side' | 'grid' | 'wide';
// One story per card, its title under the cover. Covers keep their 1200:630 shape (most are lettered title graphics, so
// nothing may be cropped). The title link covers the whole card (a stretched link), so the category stays its own link;
// on grid cards it sits on the cover as a pill. data-search feeds the page's live filter (site-chrome/blogPage.ts).
function story(article: RenderableArticle, kind: StoryKind, loading: 'priority' | 'eager' | 'lazy'): string {
  const content = article.content, categorySlug = article.categorySlug || slugify(content.category), author = content.authorName || 'The Lifeline team';
  const cover = content.coverUrl ? `<img class="lb-story-image" src="${e(content.coverUrl)}" alt="${e(content.coverAlt)}" width="1200" height="630"${loading === 'priority' ? ' fetchpriority="high"' : loading === 'lazy' ? ' loading="lazy"' : ''}>` : coverPlaceholder(content.category);
  const category = content.category ? `<p class="lb-story-category">${categorySlug ? `<a href="/blog/category/${e(categorySlug)}"><span>${e(content.category)}</span></a>` : `<span>${e(content.category)}</span>`}</p>` : '';
  const minutes = kind === 'lead' ? `<span class="lb-story-minutes">${article.readingMinutes} min read</span>` : '';
  return `<article class="lb-story lb-story--${kind}" data-search="${e(storySearchText(content))}"><div class="lb-story-media">${cover}</div><div class="lb-story-body">${category}`
    + `<h3 class="lb-story-title"><a class="lb-story-link" href="/blog/${e(content.slug)}">${e(content.title)}</a>&nbsp;<span class="lb-story-arrow" aria-hidden="true">&#8599;</span></h3>`
    + `${content.excerpt ? `<p class="lb-story-excerpt">${e(content.excerpt)}</p>` : ''}`
    + `<p class="lb-story-meta"><span class="lb-story-avatar" aria-hidden="true">${e(initials(author))}</span><span class="lb-story-author">${e(author)}</span><span class="lb-story-when"><time datetime="${e(article.publishedAt)}">${e(shortDate(article.publishedAt))}</time>${minutes}</span></p></div></article>`;
}
// Page 1 of /blog: the newest story large, the next two stacked beside it. With no grid below, this carries the
// journal-cards class the release checks look for.
function featuredStories(articles: RenderableArticle[], alone: boolean): string {
  return `<div class="journal-wrap"><section class="lb-featured${alone ? ' journal-cards' : ''}" aria-labelledby="lb-featured-title"><h2 class="lb-visually-hidden" id="lb-featured-title">Featured stories</h2>`
    + `${story(articles[0], 'lead', 'priority')}${articles.slice(1).map(article => story(article, 'side', 'eager')).join('')}</section></div>`;
}
// Three or more stories make a grid; one or two become wide cards with the cover on the left.
function storyGrid(articles: RenderableArticle[], heading: string, visibleHeading: boolean, firstRowEager: boolean): string {
  const wide = articles.length < 3;
  const cards = articles.map((article, index) => story(article, wide ? 'wide' : 'grid', firstRowEager && index < 3 ? (index === 0 ? 'priority' : 'eager') : 'lazy')).join('');
  return `<section class="lb-stories-section" aria-labelledby="lb-stories-title"><h2 class="${visibleHeading ? 'lb-listing-title' : 'lb-visually-hidden'}" id="lb-stories-title">${e(heading)}</h2><div class="journal-cards lb-stories${wide ? ' lb-stories--wide' : ''}">${cards}</div></section>`;
}
const SEARCH_ICON = '<svg class="lb-search-icon lb-search-icon--open" viewBox="0 0 24 24" width="22" height="22" focusable="false" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-4.2-4.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  + '<svg class="lb-search-icon lb-search-icon--close" viewBox="0 0 24 24" width="22" height="22" focusable="false" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
// Search opens from a round icon (a <details>, so it works without JavaScript); on a results page it starts open. The
// icon becomes the close button while open. Enter or Search asks the server; typing filters this page (blogPage.ts).
// Chips: "All" and every category with a post, hidden while only one category has posts. `active` is the current chip.
// Unwrapped, the tools sit inside the /blog title block, the icon on the title row (blog-article.css .lb-home-head).
function listingTools(view: ListingView, active: string | null, wrapped = true): string {
  const query = view.search?.query ?? '', topics = view.topics ?? [];
  const search = `<details class="lb-search"${view.search ? ' open' : ''}><summary class="lb-search-toggle" aria-label="Search stories">${SEARCH_ICON}</summary>`
    + '<form class="lb-search-form" action="/blog" method="get" role="search" data-lb-search><label class="lb-search-label" for="lb-search-input">Search all stories</label>'
    + `<div class="lb-search-row"><input class="lb-search-input" id="lb-search-input" type="search" name="q" value="${e(query)}" maxlength="80" enterkeyhint="search" autocomplete="off" spellcheck="false">`
    + '<button class="lb-search-button" type="submit">Search</button></div></form></details>';
  const chips = topics.length > 1 ? `<nav class="lb-chips" aria-label="Topics"><ul>${[{ name: 'All', href: '/blog', slug: '' }, ...topics.map(topic => ({ ...topic, href: `/blog/category/${topic.slug}` }))]
    .map(chip => `<li><a class="lb-chip" href="${e(chip.href)}"${chip.slug === active ? ' aria-current="page"' : ''}>${e(chip.name)}</a></li>`).join('')}</ul></nav>` : '';
  return `<div class="${wrapped ? 'journal-wrap ' : ''}lb-home-tools"><div class="lb-home-toolbar">${search}${chips}</div><p class="lb-filter-status" role="status" data-lb-filter-status></p></div>`;
}
// The listing's next step is the next free workshop (it converts readers far better than the KYH page did). Workshops
// store no time zone, so the date is written in UTC here and in the reader's own time zone by the page script, as on the
// article's workshop bar (data-lb-local-date).
const workshopDate = (value: string) => new Date(value).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
export function nextStepBand(nextWorkshop: BlogDestinations['nextWorkshop']): string {
  const cta = resolveCta({ type: 'workshop', targetId: '', label: '' }, nextWorkshop);
  const title = nextWorkshop ? nextWorkshop.title || 'The next free Lifeline workshop' : 'Free workshops with the Lifeline team';
  const when = nextWorkshop ? `<p class="lb-band-when"><time datetime="${e(nextWorkshop.startsAt)}" data-lb-local-date>${e(workshopDate(nextWorkshop.startsAt))}</time></p>` : '';
  return `<section class="lb-band" aria-labelledby="lb-band-title"><div class="journal-wrap"><div class="lb-band-inner"><div class="lb-band-copy"><p class="lb-band-eyebrow">${nextWorkshop ? 'Free workshop' : 'Free workshops'}</p>`
    + `<h2 class="lb-band-title" id="lb-band-title">${e(title)}</h2>${when}<p class="lb-band-text">${e(cta.description)}</p></div>`
    + `<a class="lb-band-button" href="${e(cta.href)}">${e(nextWorkshop ? cta.label : 'See upcoming workshops')} <span aria-hidden="true">&rarr;</span></a></div></div></section>`;
}
function searchIntro(view: Required<Pick<ListingView, 'search'>>['search'], total: number): string {
  const quoted = `&ldquo;${e(view.query)}&rdquo;`;
  const summary = !view.available ? 'Search is unavailable right now. <a href="/blog">See all stories &rarr;</a>'
    : total ? `${total} ${total === 1 ? 'story matches' : 'stories match'} ${quoted}.` : `No stories match ${quoted}. Try another word, or <a href="/blog">see all stories &rarr;</a>`;
  return `<header class="journal-wrap lb-home-intro"><h1>Search results</h1><p class="lb-home-summary">${summary}</p></header>`;
}
// /blog, its topic and author pages, and search results. Every page gets the search, the topic chips and the next-step
// band; /blog opens with its heading and search, then (page 1) the featured stories. Search results are never indexed, and the
// query appears only in the page body and the search box (analytics receive the page title).
export function listingPage(articles: PublishedArticle[], origin: string, path = '/blog', title = BLOG_NAME, pageNumber = 1, production = false, view: ListingView = {}): string {
  const sorted = [...articles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const batch = sorted.slice((pageNumber - 1) * STORIES_PER_PAGE, pageNumber * STORIES_PER_PAGE);
  const kind = view.search ? 'search' : path.startsWith('/blog/category/') ? 'category' : path.startsWith('/blog/authors/') ? 'author' : 'all';
  const pageLink = (number: number) => {
    const params = new URLSearchParams(view.search ? { q: view.search.query } : {});
    if (number > 1) params.set('page', String(number));
    return `${path}${params.size ? `?${params}` : ''}`;
  };
  const previous = pageNumber > 1 ? `<a href="${e(pageLink(pageNumber - 1))}">&larr; Newer stories</a>` : '';
  const next = pageNumber * STORIES_PER_PAGE < sorted.length ? `<a href="${e(pageLink(pageNumber + 1))}">Older stories &rarr;</a>` : '';
  const pagination = previous || next ? `<nav class="pagination" aria-label="Pages">${previous}${next}</nav>` : '';
  const canonical = `${origin}${path}${pageNumber > 1 ? `?page=${pageNumber}` : ''}`, paged = (name: string) => pageNumber > 1 ? `${name} · Page ${pageNumber}` : name;
  const featured = kind === 'all' && pageNumber === 1 && batch.length >= 3 ? batch.slice(0, 3) : [], rest = batch.slice(featured.length);
  const empty = '<div class="journal-cards"><section class="journal-empty"><h2>Good stories are on their way.</h2><p>Our team is preparing the first articles. Come back soon.</p></section></div>';
  const stories = (heading: string, visible = false) => `<div class="journal-wrap">${rest.length ? storyGrid(rest, heading, visible, !featured.length) : kind === 'all' && !featured.length ? empty : ''}${pagination}</div>`;
  const home = (main: string) => `<div class="lb-home">${main}${nextStepBand(view.nextWorkshop ?? null)}</div>`;
  if (kind === 'search') {
    const search = view.search!;
    return page({ head: { title: paged('Search results'), description: `Search the stories on the ${BLOG_NAME}.`, production, noindex: true, type: 'website' }, main: home(`${searchIntro(search, sorted.length)}${listingTools(view, '')}${stories('Matching stories')}`) });
  }
  if (kind === 'author') {
    const slug = path.split('/')[3] ?? '', author = view.author ?? null, name = author?.name || sorted[0]?.content.authorName || 'Lifeline author';
    const intro = `<header class="journal-wrap journal-intro lb-author-intro"><p class="eyebrow">${BLOG_NAME} · Author</p>${authorCard(author, name)}</header>`;
    return page({ head: { title: paged(name), description: author?.bio || `Articles by ${name} on the ${BLOG_NAME}.`, canonical, production, type: 'website', schemas: [profilePage(origin, author, name, slug)] }, main: home(`${intro}${listingTools(view, null)}${stories(`Articles by ${name}`, true)}`) });
  }
  if (kind === 'category') {
    const topic = BLOG_CATEGORY_TOPICS[title] ?? null;
    const intro = `<header class="journal-wrap journal-intro"><p class="eyebrow">${BLOG_NAME}</p><h1>${e(title)}</h1><p>Practical, evidence-informed articles on ${e(title.toLowerCase())} from the Lifeline team.${topic ? ` <a class="lb-intro-link" href="/health/${e(topic.slug)}">Learn more about ${e(topic.label)} &rarr;</a>` : ''}</p></header>`;
    return page({ head: { title: paged(title), description: `Articles on ${title} from the ${BLOG_NAME}.`, canonical, production, type: 'website' }, main: home(`${intro}${listingTools(view, path.split('/')[3] ?? '')}${stories(`Stories on ${title}`)}`) });
  }
  const head = `<div class="journal-wrap lb-home-head"><header class="lb-home-intro"><h1>${BLOG_NAME}</h1><p>${e(BLOG_TRUST_LINE)}</p></header>${listingTools(view, '', false)}</div>`;
  return page({ head: { title: pageNumber > 1 ? `Page ${pageNumber}` : BLOG_NAME, description: 'Stories, perspectives, and practical ideas from Lifeline.', canonical, production, type: 'website' }, main: home(`${head}${featured.length ? featuredStories(featured, !rest.length) : ''}${stories(featured.length ? 'More stories' : 'Latest stories', featured.length > 0)}`) });
}
export function missingPage(origin: string, gone = false, production = false, latest: PublishedArticle[] = []): string {
  const newest = [...latest].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 3);
  const main = `<div class="journal-wrap journal-intro lb-missing"><p class="eyebrow">${gone ? '410 · Removed' : '404 · Not found'}</p><h1>This article isn't available.</h1><p>It may have moved or been taken down. <a href="/blog">Browse the ${BLOG_NAME} &rarr;</a></p></div>`
    + (newest.length ? `<div class="journal-wrap"><h2 class="lb-listing-title">Latest articles</h2>${cardGrid(newest, 'h3')}</div>` : '');
  return page({ head: { title: 'Article not found', description: '', production, noindex: true, type: 'website' }, main });
}
// lastmod is the last substantive update, which is what search engines expect it to mean.
export function sitemap(articles: RenderableArticle[], origin: string): string {
  const url = (loc: string, extra = '') => `<url><loc>${e(loc)}</loc>${extra}</url>`;
  const authors = [...new Set(articles.map(article => article.authorSlug || slugify(article.content.authorName)).filter(Boolean))];
  const entries = articles.map(article => url(`${origin}/blog/${article.content.slug}`, `<lastmod>${e(article.contentUpdatedAt || article.publishedAt)}</lastmod>`
    + (article.content.coverUrl ? `<image:image><image:loc>${e(absoluteUrl(article.content.coverUrl, origin))}</image:loc></image:image>` : '')));
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${url(`${origin}/blog`)}${entries.join('')}${authors.map(slug => url(`${origin}/blog/authors/${slug}`)).join('')}</urlset>`;
}
// Item descriptions are the excerpts: feed readers and AI crawlers get the summary, the page keeps the article.
export function feed(articles: PublishedArticle[], origin: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${BLOG_NAME}</title><link>${e(origin)}/blog</link><description>Stories from Lifeline Wellness Institute</description>${articles.map(article => `<item><title>${e(article.content.title)}</title><link>${e(origin)}/blog/${e(article.content.slug)}</link><guid isPermaLink="false">${e(article.postId)}</guid><pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate><description>${e(article.content.excerpt)}</description></item>`).join('')}</channel></rss>`;
}
