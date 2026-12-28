import { RESERVED_BLOG_SLUGS, SLUG_PATTERN } from '@/blog/core/validation';
import type { BlogContent, BlogNode } from '@/types/blog';
import type { DesignColourReport } from '@/components/admin/blog/designColours';

// Soft search and AI-answer checks. They advise; publishing is only blocked by publicationIssues().
export const SEO_TITLE_MAX = 60, SEO_DESCRIPTION_MAX = 155, COVER_MIN_WIDTH = 1200;
export function slugProblem(slug: string): string {
  if (!slug) return 'Add an article URL.';
  if (!SLUG_PATTERN.test(slug)) return 'Use only lowercase letters, numbers and single hyphens, like healthy-sleep-habits.';
  if (RESERVED_BLOG_SLUGS.includes(slug)) return `“${slug}” is used by the blog itself. Choose another URL.`;
  return '';
}
export interface ArticleOutline { firstParagraph: string; headings: string[]; links: string[] }
export function outlineOfDocument(document: BlogNode): ArticleOutline {
  const outline: ArticleOutline = { firstParagraph: '', headings: [], links: [] };
  let foundParagraph = false;
  const text = (node: BlogNode): string => node.text ?? (node.content ?? []).map(text).join('');
  const visit = (node: BlogNode) => {
    if (node.type === 'paragraph' && !foundParagraph && text(node).trim()) { outline.firstParagraph = text(node).trim(); foundParagraph = true; }
    if (node.type === 'heading' && node.attrs?.level === 2) outline.headings.push(text(node).trim());
    for (const mark of node.marks ?? []) if (mark.type === 'link' && typeof mark.attrs?.href === 'string') outline.links.push(mark.attrs.href);
    (node.content ?? []).forEach(visit);
  };
  visit(document);
  return outline;
}
export function outlineOfHtml(html: string): ArticleOutline {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const root = parsed.querySelector('article') || parsed.querySelector('main') || parsed.body;
  const firstParagraph = [...root.querySelectorAll('p')].map(paragraph => paragraph.textContent?.trim() || '').find(Boolean) || '';
  return { firstParagraph, headings: [...root.querySelectorAll('h2')].map(heading => heading.textContent?.trim() || ''), links: [...root.querySelectorAll('a[href]')].map(link => link.getAttribute('href') || '') };
}
export function isInternalLink(href: string): boolean {
  if (/^\/(?!\/)/.test(href)) return true;
  try { return ['www.atlifeline.org', 'atlifeline.org'].includes(new URL(href).hostname); } catch { return false; }
}
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const QUESTION = /\?\s*$|^(how|what|why|when|which|who|where|can|should|is|are|do|does|will)\b/i;
export interface ReadinessCheck { id: string; label: string; passed: boolean; fix: string; hintOnly?: boolean; items?: string[] }
// What an imported HTML design contains that the published page would show twice or off-brand.
export interface DesignFindings { ownChrome: string[]; colours: DesignColourReport }
const MAX_ITEMS = 8;
const capped = (items: string[]) => items.length > MAX_ITEMS ? [...items.slice(0, MAX_ITEMS), `…and ${items.length - MAX_ITEMS} more`] : items;
export const listJoin = (items: string[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
// coverWidth: the loaded image's natural width, 'loading' while it loads, or null when it failed or there is no cover.
// coverBytes: the cover's download size when known; a large original shows as a warning.
export function readinessChecks(content: BlogContent, outline: ArticleOutline, coverWidth: number | 'loading' | null, design?: DesignFindings, coverBytes: number | null = null): ReadinessCheck[] {
  const title = content.seoTitle || content.title, description = content.seoDescription || content.excerpt;
  const firstWords = words(outline.firstParagraph), takeaways = content.takeaways.filter(item => item.trim()).length;
  const internal = outline.links.filter(isInternalLink).length;
  const coverFix = !content.coverUrl ? `Add a cover image at least ${COVER_MIN_WIDTH}px wide.`
    : coverWidth === null ? 'The cover image didn’t load. Check its address or upload it again.'
      : coverWidth !== 'loading' && coverWidth < COVER_MIN_WIDTH ? `Use an image at least ${COVER_MIN_WIDTH}px wide for sharing and search (this one is ${coverWidth}px).`
        : !content.coverAlt ? 'Describe the cover image for people who use screen readers.' : '';
  const seoFix = !description ? 'Add a short description; Google shows it under the title.'
    : title.length > SEO_TITLE_MAX ? `Shorten the search title to ${SEO_TITLE_MAX} characters or fewer so Google doesn’t cut it off.`
      : description.length > SEO_DESCRIPTION_MAX ? `Shorten the search description to ${SEO_DESCRIPTION_MAX} characters or fewer.` : '';
  return [
    { id: 'answer', label: 'The answer comes first', passed: firstWords > 0 && firstWords <= 60, fix: firstWords ? `Your first paragraph is ${firstWords} words. Answer the reader’s question in the first two or three sentences (60 words or fewer), then explain.` : 'Start with a short paragraph that answers the reader’s question.' },
    { id: 'takeaways', label: '3 to 6 key takeaways', passed: takeaways >= 3 && takeaways <= 6, fix: `You have ${takeaways}. Add 3 to 6 short takeaways; Google and AI assistants often quote them.` },
    { id: 'sources', label: 'At least one trusted source', passed: content.sources.some(source => source.url.startsWith('https://')), fix: 'Link a trustworthy https:// source, such as a study or a health authority.' },
    { id: 'question', label: 'A heading phrased as a question', passed: outline.headings.some(heading => QUESTION.test(heading)), fix: 'Tip: phrase one section heading the way readers ask it, like “How much sleep do I need?”', hintOnly: true },
    { id: 'cover', label: 'A wide cover image with a description', passed: !coverFix && coverWidth !== 'loading', fix: coverFix || 'Checking the cover image…' },
    ...(coverBytes !== null && coverBytes > 1024 * 1024 ? [{ id: 'cover-weight', label: `Cover image is a large original (${(coverBytes / 1024 / 1024).toFixed(1)} MB)`, passed: false, fix: 'Every reader downloads it, which slows the page. Use Optimize images next to the cover to shrink it.' }] : []),
    { id: 'seo', label: 'Search title and description fit', passed: !seoFix, fix: seoFix },
    { id: 'links', label: '2 or more links to other Lifeline pages', passed: internal >= 2, fix: `You have ${internal}. Link to related Lifeline pages, such as a program or another article.` },
    { id: 'author', label: 'An author profile', passed: Boolean(content.authorId), fix: 'Choose an author profile so readers and Google can see who wrote this.' },
    { id: 'slug', label: 'A valid article URL', passed: !slugProblem(content.slug), fix: slugProblem(content.slug) },
    ...(design && content.sourceHtml !== undefined ? [
      { id: 'design-chrome', label: design.ownChrome.length ? 'Design duplicates the page' : 'The design leaves the header, byline and footer to the blog', passed: !design.ownChrome.length, fix: `The design has its own ${listJoin(design.ownChrome)}. The Lifeline Blog already adds these, so readers would see them twice. Remove them in Edit HTML.` },
      { id: 'design-palette', label: design.colours.offBrand.length ? `Off-brand colours in the design (${design.colours.offBrand.length})` : 'Design colours match the Lifeline palette', passed: !design.colours.offBrand.length, fix: 'Lifeline pages use green, white and gold. Swap these in Edit HTML:', items: capped(design.colours.offBrand.map(item => `${item.colour} in ${item.where} → use ${item.suggestion}`)) },
      { id: 'design-contrast', label: design.colours.lowContrast.length ? `Hard-to-read text in the design (${design.colours.lowContrast.length})` : 'Design text is easy to read (4.5:1 or more)', passed: !design.colours.lowContrast.length, fix: 'Text needs at least 4.5:1 contrast with its background. Change these in Edit HTML:', items: capped(design.colours.lowContrast.map(item => `${item.foreground} on ${item.background} is ${item.ratio.toFixed(2)}:1 in ${item.where} → ${item.suggestion}`)) },
    ] : []),
  ];
}
