import { BLOG_CATEGORIES, type BlogContent, type BlogCtaChoice, type BlogCtaType, type BlogNode, type BlogSiteCtaMode } from '../../types/blog.ts';
import { mapLegacyCtaUrl } from './cta.ts';

export class BlogError extends Error {
  constructor(message: string, public status = 400) { super(message); this.name = 'BlogError'; }
}
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BlogError('Expected an object.');
  return value as Record<string, unknown>;
}
// C0 controls other than tab, newline and carriage return are invalid in XML (they break the RSS feed).
const controls = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
export function string(value: unknown, label: string, max = 300): string {
  if (typeof value !== 'string' || value.length > max) throw new BlogError(`${label} must be text of at most ${max} characters.`);
  return value.replace(controls, '').trim();
}
export function safeUrl(value: string, allowRelative = true): boolean {
  if (/[\u0000-\u0020\u007f\\]/.test(value)) return false;
  if (allowRelative && /^\/(?!\/)/.test(value)) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
}
export function slugify(title: string): string {
  return title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90).replace(/-$/, '');
}
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Paths the blog server itself uses under /blog/; an article can't take them.
export const RESERVED_BLOG_SLUGS = ['category', 'authors', 'feed', 'page', 'preview', 'admin'];
export const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const nodes = new Set(['doc', 'paragraph', 'text', 'heading', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'hardBreak', 'horizontalRule', 'image', 'pillars', 'pillar', 'pillarTitle', 'pillarDescription', 'table', 'tableRow', 'tableHeader', 'tableCell']);
const marks = new Set(['bold', 'italic', 'strike', 'underline', 'code', 'link']);

// Firestore refuses a value nested more than 20 maps or arrays deep. A revision stores the
// article at content.document, so the document map already sits two levels below the root.
export const FIRESTORE_MAX_DEPTH = 20;
export function documentFieldDepth(document: BlogNode): number {
  const deepest = (value: unknown, pathSize: number): number => {
    const children = Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : [];
    return children.reduce<number>((max, child) => Math.max(max, deepest(child, pathSize + 1)), pathSize);
  };
  return deepest(document, 2) - 1;
}
function document(input: unknown): BlogNode {
  let count = 0;
  function visit(value: unknown, depth: number): BlogNode {
    if (++count > 5000 || depth > 20) throw new BlogError('The article is too complex. Split it into smaller sections.');
    const node = object(value);
    if (typeof node.type !== 'string' || !nodes.has(node.type)) throw new BlogError('Unsupported article block.');
    const result: BlogNode = { type: node.type };
    if (node.type === 'doc' && depth !== 0) throw new BlogError('Nested documents are not supported.');
    if (node.type === 'text') result.text = string(node.text, 'Paragraph', 120000);
    // Preserve whitespace between inline text nodes; trimming individual nodes joins words.
    if (node.type === 'text' && typeof node.text === 'string') result.text = node.text.replace(controls, '');
    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) throw new BlogError('Invalid article blocks.');
      result.content = node.content.map(child => visit(child, depth + 1));
    }
    const attrs = node.attrs === undefined ? {} : object(node.attrs);
    if (node.type === 'paragraph' && attrs.editorialStyle === 'lede') result.attrs = { editorialStyle: 'lede' };
    if (node.type === 'blockquote' && attrs.editorialStyle === 'pullquote') result.attrs = { editorialStyle: 'pullquote' };
    if (['tableCell', 'tableHeader'].includes(node.type)) {
      for (const key of ['colspan', 'rowspan']) if (attrs[key] !== undefined && (!Number.isInteger(attrs[key]) || Number(attrs[key]) < 1 || Number(attrs[key]) > 12)) throw new BlogError('Table cells must span between 1 and 12 rows or columns.');
      result.attrs = { colspan: Number(attrs.colspan ?? 1), rowspan: Number(attrs.rowspan ?? 1) };
    }
    const children = result.content ?? [];
    if (node.type === 'pillars' && (children.length < 1 || children.length > 12 || children.some(child => child.type !== 'pillar'))) throw new BlogError('A foundation grid needs 1–12 cards.');
    if (node.type === 'pillar' && (children.length !== 2 || children[0].type !== 'pillarTitle' || children[1].type !== 'pillarDescription')) throw new BlogError('Each foundation card needs a title and description.');
    if (node.type === 'table' && (!children.length || children.some(child => child.type !== 'tableRow'))) throw new BlogError('A table needs rows.');
    if (node.type === 'tableRow' && (!children.length || children.some(child => !['tableHeader', 'tableCell'].includes(child.type)))) throw new BlogError('A table row needs cells.');
    if (node.type === 'heading') {
      if (attrs.level !== 2 && attrs.level !== 3) throw new BlogError('Use section headings (H2 or H3) inside an article.');
      result.attrs = { level: attrs.level };
    }
    if (node.type === 'image') {
      const src = string(attrs.src, 'Image URL', 2000);
      const alt = string(attrs.alt ?? '', 'Image description', 300);
      if (!safeUrl(src)) throw new BlogError('Images need an HTTPS URL or a local asset path.');
      result.attrs = { src, alt };
    }
    if (node.type === 'orderedList') result.attrs = { start: typeof attrs.start === 'number' && Number.isInteger(attrs.start) && attrs.start > 0 && attrs.start < 10000 ? attrs.start : 1 };
    if (node.marks !== undefined) {
      if (!Array.isArray(node.marks) || node.marks.length > 6) throw new BlogError('Invalid text formatting.');
      result.marks = node.marks.map(value => {
        const mark = object(value);
        if (typeof mark.type !== 'string' || !marks.has(mark.type)) throw new BlogError('Unsupported text formatting.');
        if (mark.type !== 'link') return { type: mark.type };
        const href = string(object(mark.attrs).href, 'Link', 2000);
        if (!safeUrl(href)) throw new BlogError('Links need an HTTPS URL or an internal path.');
        return { type: 'link', attrs: { href, target: '_blank', rel: 'noopener noreferrer' } };
      });
    }
    return result;
  }
  const result = visit(input, 0);
  if (result.type !== 'doc' || JSON.stringify(result).length > 180000) throw new BlogError('Invalid or oversized article document.');
  if (documentFieldDepth(result) > FIRESTORE_MAX_DEPTH) throw new BlogError('Some lists or quotes are nested too deeply to save. Remove a level of nesting and try again.');
  return result;
}
export function plainText(node: BlogNode): string {
  return node.text ?? (node.content ?? []).map(plainText).join(['paragraph', 'heading', 'pillarTitle', 'pillarDescription'].includes(node.type) ? '' : '\n');
}
function id(value: unknown, label: string): string {
  const text = value === undefined ? '' : string(value, label, 128);
  if (text && !ID_PATTERN.test(text)) throw new BlogError(`Choose a valid ${label.toLowerCase()}.`);
  return text;
}
function reviewDate(value: unknown): string {
  const text = value === undefined ? '' : string(value, 'Last reviewed date', 10);
  const date = new Date(`${text}T00:00:00Z`);
  if (text && (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== text)) throw new BlogError('Use a real last reviewed date (YYYY-MM-DD).');
  return text;
}
const ctaTypes: BlogCtaType[] = ['kyh', 'program', 'quiz', 'workshop', 'product'];
function ctaChoice(value: Record<string, unknown>): BlogCtaChoice {
  const label = value.ctaLabel === undefined ? '' : string(value.ctaLabel, 'Button label', 80);
  if (value.cta === undefined) {
    const legacyUrl = value.ctaUrl === undefined ? '' : string(value.ctaUrl, 'Button URL', 2000);
    return legacyUrl ? { ...mapLegacyCtaUrl(legacyUrl), label } : mapLegacyCtaUrl('');
  }
  const cta = object(value.cta);
  if (typeof cta.type !== 'string' || !ctaTypes.includes(cta.type as BlogCtaType)) throw new BlogError('Choose where the article button leads.');
  const type = cta.type as BlogCtaType, targetId = string(cta.targetId ?? '', 'Button destination', 128);
  if (type === 'program' && !SLUG_PATTERN.test(targetId)) throw new BlogError('Choose the program the button leads to.');
  if (type === 'product' && !ID_PATTERN.test(targetId)) throw new BlogError('Choose the product the button leads to.');
  return { type, targetId: type === 'program' || type === 'product' ? targetId : '', label: string(cta.label ?? '', 'Button label', 80) };
}
function siteCtaMode(value: unknown): BlogSiteCtaMode {
  if (value === undefined) return 'auto';
  if (value !== 'auto' && value !== 'on' && value !== 'off') throw new BlogError('Choose whether to add the Lifeline call to action.');
  return value;
}
export function validateContent(input: unknown): BlogContent {
  const value = object(input);
  const result: BlogContent = {
    title: string(value.title, 'Title', 160), slug: string(value.slug, 'Slug', 90), excerpt: string(value.excerpt, 'Excerpt', 500),
    category: string(value.category, 'Category'), authorId: id(value.authorId, 'Author'), authorName: string(value.authorName, 'Author', 120), authorCredentials: string(value.authorCredentials, 'Credentials', 200),
    reviewedById: id(value.reviewedById, 'Reviewer'), lastReviewedAt: reviewDate(value.lastReviewedAt),
    coverUrl: string(value.coverUrl, 'Cover URL', 2000), coverAlt: string(value.coverAlt, 'Cover description', 300),
    seoTitle: string(value.seoTitle, 'SEO title', 160), seoDescription: string(value.seoDescription, 'SEO description', 320),
    cta: ctaChoice(value), siteCta: siteCtaMode(value.siteCta), ctaLabel: '', ctaUrl: '',
    document: document(value.document), takeaways: [], sources: [],
    ...(value.sourceHtml === undefined ? {} : { sourceHtml: string(value.sourceHtml, 'HTML source', 1000000) }),
  };
  if (result.slug && (!SLUG_PATTERN.test(result.slug) || RESERVED_BLOG_SLUGS.includes(result.slug))) throw new BlogError('Choose a valid, unique article slug.');
  if (!BLOG_CATEGORIES.includes(result.category)) throw new BlogError('Choose an article category.');
  if (result.coverUrl && !safeUrl(result.coverUrl)) throw new BlogError('Use an HTTPS URL or an internal path.');
  if (!Array.isArray(value.takeaways)) throw new BlogError('Use up to six key takeaways.');
  result.takeaways = value.takeaways.map(item => string(item, 'Takeaway', 500)).filter(Boolean);
  if (result.takeaways.length > 6) throw new BlogError('Use up to six key takeaways.');
  if (!Array.isArray(value.sources) || value.sources.length > 30) throw new BlogError('Use up to 30 sources.');
  result.sources = value.sources.map(item => {
    const source = object(item);
    const label = string(source.label, 'Source title', 200), url = string(source.url, 'Source URL', 2000);
    if (!label || !safeUrl(url, false)) throw new BlogError('Each source needs a title and an HTTPS URL.');
    return { label, url };
  });
  return result;
}
export function publicationIssues(content: BlogContent): string[] {
  const issues: string[] = [];
  if (!content.title) issues.push('Add a title');
  if (!content.slug) issues.push('Add an article URL');
  if (!content.excerpt) issues.push('Add a short description');
  if (!content.authorId && !content.authorName) issues.push('Choose an author');
  if (plainText(content.document).trim().length < 40) issues.push('Write the article body');
  if (content.coverUrl && !content.coverAlt) issues.push('Describe the cover image');
  function check(node: BlogNode) { if (node.type === 'image' && !node.attrs?.alt) issues.push('Describe each article image'); (node.content ?? []).forEach(check); }
  check(content.document);
  return [...new Set(issues)];
}
export function emptyContent(): BlogContent {
  return { title: '', slug: '', excerpt: '', category: 'Inside Lifeline', authorId: '', authorName: '', authorCredentials: '', reviewedById: '', lastReviewedAt: '', coverUrl: '', coverAlt: '', seoTitle: '', seoDescription: '', takeaways: [], sources: [], cta: { type: 'workshop', targetId: '', label: '' }, siteCta: 'auto', ctaLabel: '', ctaUrl: '', document: { type: 'doc', content: [{ type: 'paragraph' }] } };
}
// Revisions saved before a field existed read back with its default, so no reader ever sees undefined.
export function withContentDefaults(content: BlogContent): BlogContent {
  const legacyCta = content.ctaUrl ? { ...mapLegacyCtaUrl(content.ctaUrl), label: content.ctaLabel ?? '' } : mapLegacyCtaUrl('');
  return { ...content, authorId: content.authorId ?? '', reviewedById: content.reviewedById ?? '', lastReviewedAt: content.lastReviewedAt ?? '', cta: content.cta ?? legacyCta, siteCta: content.siteCta ?? 'auto' };
}
type ScrapedField = 'title' | 'excerpt' | 'authorName' | 'coverUrl' | 'coverAlt';
export type ScrapedMetadata = Pick<BlogContent, ScrapedField>;
// A re-import only fills fields the writer left empty or never changed from the previous import.
export function withImportedMetadata(current: BlogContent, nextScrape: Partial<ScrapedMetadata>, prevScrape: Partial<ScrapedMetadata> | null): BlogContent {
  const result = { ...current };
  for (const field of ['title', 'excerpt', 'authorName', 'coverUrl', 'coverAlt'] as const) {
    const next = nextScrape[field];
    if (next === undefined) continue;
    if (!current[field] || (prevScrape !== null && current[field] === prevScrape[field])) result[field] = next;
  }
  return result;
}
