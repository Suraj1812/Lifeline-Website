import type { BlogContent, BlogDestinations } from '../../types/blog.ts';
import { escapeHtml as e, readingMinutes } from '../core/render.ts';
import { importedPageCsp, importedPageParts, type ImportedCard } from '../core/importedPage.ts';
import { detectDesignCtas, resolveCta } from '../core/cta.ts';
import { publicPageCsp, siteChromeFooter, siteChromeNav } from './siteChrome.ts';
import { blogPosting, breadcrumbList } from './structuredData.ts';
import {
  attributes, bodyData, breadcrumbs, bylineItems, crumbs, disclaimer, editionNotice, emailBox, endCard, mobileBar, pageHead, related, shareRow,
  skipLink, socialImage, sources, takeaways, topicLink, type ArticleView, type SocialPreview,
} from './articleParts.ts';

// The browser rule for an article page: a published design runs as made; written articles keep the site's allowlist.
export const pageCsp = (content: BlogContent, origin: string) => content.sourceHtml !== undefined ? importedPageCsp() : publicPageCsp(origin);

// In the studio's preview frame, # links scroll inside the frame (every other link opens a new tab, from <base>).
// The design's own click handlers run first and can still take the click.
const PREVIEW_IN_PAGE_LINKS = "addEventListener('click',function(e){var a=e.target instanceof Element?e.target.closest('a[href^=\"#\"]'):null;if(!a||e.defaultPrevented)return;e.preventDefault();var id=a.getAttribute('href').slice(1),t=id&&document.getElementById(id);if(t)t.scrollIntoView();else if(!id)scrollTo(0,0);});";
// Studio previews show the design exactly as imported, scripts included (the studio compares its layout with the source file).
export function importedPreviewPage(content: BlogContent, origin: string): string {
  const { htmlAttrs, bodyAttrs, head, body } = importedPageParts(content.sourceHtml || '');
  const canonical = `${origin}/blog/${content.slug}`, title = content.seoTitle || content.title, description = content.seoDescription || content.excerpt;
  return `<!doctype html><html${attributes({ lang: 'en', ...htmlAttrs })}><head><base target="_blank"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${e(title)} | Lifeline Blog</title><meta name="description" content="${e(description)}"><link rel="canonical" href="${e(canonical)}"><script>${PREVIEW_IN_PAGE_LINKS}</script>${head}</head>`
    + `<body${attributes(bodyAttrs)}>${body}<div aria-label="Preview status" style="font:13px/1.6 'Plus Jakarta Sans',sans-serif;text-align:center;padding:18px 24px;background:#E8F5F0;color:#1F6B55">Draft preview · Unpublished revision · <a href="/admin/blog" target="_blank" rel="noopener noreferrer" style="color:#1F6B55">Open editorial studio &#8599;</a></div></body></html>`;
}

// A shared card's link preview: the card's heading and picture, with the article's title after it. The page's own
// title, description and canonical stay the article's.
function cardPreview(view: ArticleView, card: ImportedCard): SocialPreview {
  const title = view.content.seoTitle || view.content.title;
  return {
    title: card.title ? `${card.title} · ${title}` : title, description: card.text || view.content.seoDescription || view.content.excerpt,
    image: card.image ? new URL(card.image, view.canonical).href : socialImage(view), imageAlt: card.image ? card.imageAlt : view.content.coverAlt,
    ...(card.image && card.imageWidth && card.imageHeight ? { imageWidth: card.imageWidth, imageHeight: card.imageHeight } : {}),
    url: `${view.canonical}?card=${card.id}`,
  };
}
// Readers who arrive on a shared card get the next free workshop in the phone bar. The date is written in UTC here and
// in the reader's own time zone by the page script; with no workshop coming up, the bar links to /workshops.
export function workshopBar(nextWorkshop: BlogDestinations['nextWorkshop']): string {
  const cta = resolveCta({ type: 'workshop', targetId: '', label: '' }, nextWorkshop);
  if (!nextWorkshop) return mobileBar(cta);
  const date = new Date(nextWorkshop.startsAt).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `<div class="lb-x lb-mobile-bar lb-mobile-bar--workshop" data-cta-placement="mobile-bar" hidden><p class="lb-mobile-bar-text" id="lb-workshop-bar-text">Free workshop${nextWorkshop.title ? `: <strong>${e(nextWorkshop.title)}</strong>` : ''}, <time datetime="${e(nextWorkshop.startsAt)}" data-lb-local-date>${e(date)}</time></p>`
    + `<a class="lb-button" href="${e(cta.href)}" aria-describedby="lb-workshop-bar-text">Join</a><button class="lb-mobile-bar-close" type="button" data-lb-dismiss aria-label="Hide this suggestion">&times;</button></div>`;
}

// A published design is never changed inside. A slim info bar sits above it and the conversion zone below it,
// opened by the article's own summary when it has one.
// Our end card and mobile bar appear only when the design has no call to action of its own (siteCta 'auto'),
// always ('on') or never ('off'). A visit through a shared card (cardId found in the design) gets the workshop bar.
export function importedArticlePage(view: ArticleView, production: boolean, cardId: string | null = null): string {
  const { content, context, article } = view;
  const { htmlAttrs, bodyAttrs, head, body, card } = importedPageParts(content.sourceHtml || '', { cardId });
  const ours = content.siteCta === 'on' || (content.siteCta === 'auto' && !detectDesignCtas(body).length);
  const infobar = `<div class="lb-x lb-infobar" id="main-content" tabindex="-1"><div class="lb-infobar-inner">${breadcrumbs(view)}<p class="lb-infobar-meta">${bylineItems(view, article.readingMinutes || readingMinutes(content)).join('')}</p></div></div>`;
  const email = emailBox(context.subscribeFormId);
  const after = `<div class="lb-x lb-after lb-after--imported" data-lb-article-end><div class="lb-after-inner">${takeaways(content.takeaways)}${sources(content.sources)}${disclaimer()}${shareRow(view)}${related(context.related)}${topicLink(context.healthTopic)}`
    + `${email ? `<section class="lb-x lb-email" aria-label="Get new articles by email">${email}</section>` : ''}${ours ? endCard(context.cta) : ''}</div></div>`;
  const headTags = pageHead({ title: content.seoTitle || content.title, description: content.seoDescription || content.excerpt, canonical: view.canonical, production, type: 'article', image: socialImage(view), schemas: [blogPosting(view), breadcrumbList(view.origin, crumbs(view))], ...(card ? { social: cardPreview(view, card) } : {}) }, head);
  const bar = card ? workshopBar(context.nextWorkshop ?? null) : ours ? mobileBar(context.cta) : '';
  return `<!doctype html><html${attributes({ lang: 'en', ...htmlAttrs })}><head>${headTags}</head><body${attributes({ ...bodyAttrs, ...bodyData(view) })}>`
    + `${skipLink('Skip to article')}${siteChromeNav()}${production ? '' : editionNotice(false)}${infobar}${body}${after}${bar}${siteChromeFooter()}</body></html>`;
}
