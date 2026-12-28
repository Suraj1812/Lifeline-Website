import { generateJSON } from '@tiptap/react';
import { articleExtensions } from '@/blog/core/extensions';
import { emptyContent, safeUrl, slugify, validateContent } from '@/blog/core/validation';
import { detectDesignCtas } from '@/blog/core/cta';
import { shareCardId, shareCardTarget } from '@/blog/core/shareCard';
import type { BlogContent } from '@/types/blog';

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
// Parts of a design that the Lifeline Blog page already provides, so a published design would show them twice.
function ownChrome(parsed: Document): string[] {
  return [
    // A header that holds the article's own title (a hero) is content; one with a menu or no heading is site chrome.
    [...parsed.querySelectorAll('header:not(article header)')].some(header => header.querySelector('nav') || !header.querySelector('h1,h2')) && 'header',
    parsed.querySelector('nav') && 'navigation menu',
    parsed.querySelector('footer:not(article footer)') && 'footer',
    parsed.querySelector('.byline,.byline-row,[rel=author],.author,.author-name') && 'byline',
    ([...parsed.querySelectorAll('h2,h3,h4')].some(heading => /^\s*(sources|references|citations)\b/i.test(heading.textContent || '')) || parsed.querySelector('.sources,.references')) && 'sources list',
    ([...parsed.querySelectorAll('h2,h3,h4,p,strong')].some(element => /^\s*disclaimer\b/i.test(element.textContent || '')) || parsed.querySelector('.disclaimer')) && 'disclaimer',
  ].filter((item): item is string => Boolean(item));
}
export function designOwnChrome(html: string): string[] {
  return ownChrome(new DOMParser().parseFromString(html, 'text/html'));
}
// Scripts that run (JSON-LD is data, not code).
const SCRIPTS = 'script:not([type="application/ld+json" i])';
// A bare tag-name lookup, e.g. querySelector('nav'). On the live page our navbar and footer come before the design.
const TAG_LOOKUP = /\b(querySelector(?:All)?|getElementsByTagName)\s*\(\s*(['"`])\s*(svg|nav|button|a|img|p|header|footer|details|ol|ul)\s*\2\s*\)/i;
// Share links for one card (data-share-card), read the way the page script reads them.
function shareCardChecks(parsed: Document): string[] {
  const links = [...parsed.querySelectorAll('[data-share-card]')];
  if (!links.length) return [];
  const ids = new Map<string, Element[]>();
  for (const element of parsed.querySelectorAll('[id]')) ids.set(element.id, [...(ids.get(element.id) ?? []), element]);
  const warnings = new Set<string>();
  for (const link of links) {
    const target = shareCardTarget(link), id = shareCardId(target), cards = id ? ids.get(id) ?? [] : [];
    if (!id) warnings.add(`A share link (data-share-card) has no usable card id${target ? ` ("${target.slice(0, 40)}")` : ''}. Point it at its card with href="#card-id": the id starts with a letter and uses only letters, numbers, - and _.`);
    else if (!cards.length) warnings.add(`A share link points at #${id}, but nothing in the design has that id. Add id="${id}" to the card.`);
    else if (cards.length > 1) warnings.add(`${cards.length} parts of the design have the id "${id}", which a share link uses. Give each card its own id.`);
    else if (![cards[0], ...cards[0].querySelectorAll('img')].some(image => image.matches('img') && safeUrl(image.getAttribute('src')?.trim() || ''))) warnings.add(`The card #${id} has no https:// picture, so its shared link shows the article's cover instead.`);
  }
  return [...warnings];
}
// Checks for a design that runs as made. Shown on import, on saving edited HTML and when publishing.
function runChecks(parsed: Document, html: string): string[] {
  const warnings: string[] = [];
  const lookup = [...parsed.querySelectorAll(SCRIPTS)].map(script => (script.textContent || '').match(TAG_LOOKUP)).find(match => match);
  if (lookup) warnings.push(`A script finds page parts by tag name (${lookup[1]}('${lookup[3]}')). On the live page the Lifeline menu and footer come first, so it finds those instead of yours. Give your elements a class or id and look them up by that.`);
  const embedded: string[] = html.match(/data:image\/[^"'\s)]+/gi) ?? [];
  if (embedded.length) warnings.push(`${plural(embedded.length, 'image')} ${embedded.length === 1 ? 'is' : 'are'} embedded in the HTML (about ${Math.round(embedded.reduce((sum, uri) => sum + uri.length, 0) / 1024)} KB). Embedded images count toward the 800 KB limit for saving a story: upload them and use their https:// links instead.`);
  return [...warnings, ...shareCardChecks(parsed)];
}
export function designChecks(html: string): string[] {
  return runChecks(new DOMParser().parseFromString(html, 'text/html'), html);
}
// What the site will run, change or drop, in words the content team can act on. Runs before anything is removed.
function designWarnings(parsed: Document, html: string, preserveDesign: boolean): string[] {
  const warnings: string[] = [];
  const count = (selector: string) => parsed.querySelectorAll(selector).length;
  const listed = (items: string[]) => items.filter(item => !item.startsWith('0 ')).join(', ');
  if (preserveDesign) {
    const runs = listed([plural(count(SCRIPTS), 'script'), plural(count('form'), 'form'), plural(count('iframe'), 'embedded frame')]);
    if (runs) warnings.push(`Runs on the live page and in the preview: ${runs}.`);
  } else {
    const removed = listed([plural(count('script'), 'script'), plural(count('form'), 'form'), plural(count('iframe'), 'embedded frame'), plural(count('object,embed'), 'embed'), plural(count('svg'), 'SVG graphic')]);
    if (removed) warnings.push(`Removed for safety, so they won't appear on the site: ${removed}.`);
  }
  // A design keeps its embedded (data:) images; the block editor drops them.
  const broken = [...parsed.querySelectorAll('img')].map(image => image.getAttribute('src')?.trim() || '').filter(src => !src || !(/^\/(?!\/)/.test(src) || safeUrl(src, false) || (preserveDesign && /^data:image\//i.test(src))));
  if (broken.length) warnings.push(`${plural(broken.length, 'image')} will break on the site because ${broken.length === 1 ? 'it doesn\'t use' : 'they don\'t use'} an https:// address (for example "${broken[0].slice(0, 60) || 'no address'}"). Upload the image or use a full https:// link.`);
  const own = ownChrome(parsed);
  if (own.length) warnings.push(`Remove these: the Lifeline Blog adds them automatically — ${own.join(', ')}.`);
  if (preserveDesign) {
    const ctas = detectDesignCtas(html);
    warnings.push(ctas.length ? `We'll use your ${plural(ctas.length, 'call to action', 'calls to action')}, so the Lifeline end card and mobile bar stay off unless you change the setting in Details & SEO.` : 'Your design has no call to action, so the Lifeline Blog adds one below it.');
    warnings.push(...runChecks(parsed, html));
  }
  return warnings;
}
// A detached parser reads the source; scripts and styles are never mounted in the studio.
export function importArticleHtml(html: string, preserveDesign = true): { content: BlogContent; warnings: string[] } {
  if (html.length > 1000000) throw new Error('Use an HTML file smaller than 1 MB.');
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const checks = designWarnings(parsed, html, preserveDesign);
  // The description the design gives search engines; read before the meta tags are stripped.
  const pageDescription = parsed.querySelector('meta[name="description" i]')?.getAttribute('content')?.trim() || '';
  parsed.querySelectorAll('script,style,iframe,object,embed,form,svg,link,meta').forEach(element => element.remove());
  const content = emptyContent();
  content.title = parsed.querySelector('h1')?.textContent?.trim() || '';
  content.slug = slugify(content.title);
  // Without a dek line, the page description fills the short description when it fits its 500-character limit.
  content.excerpt = parsed.querySelector('.dek,.hero-sub')?.textContent?.trim() || (pageDescription.length <= 500 ? pageDescription : '');
  content.authorName = parsed.querySelector('.byline-row span')?.textContent?.trim() || '';
  if (preserveDesign) content.sourceHtml = html;
  const cover = parsed.querySelector<HTMLImageElement>('.hero-figure img,.article-cover');
  if (cover && safeUrl(cover.getAttribute('src') || '')) { content.coverUrl = cover.getAttribute('src') || ''; content.coverAlt = cover.alt; }
  const source = parsed.querySelector('article') || parsed.querySelector('main') || parsed.body;
  const warnings = ['Imported as a draft. Verify names, dates, program details, links, and health claims before publishing.', ...checks];
  if (!parsed.querySelector('article')) warnings.push('No article element found; check the imported body for navigation or promotional content.');
  source.querySelectorAll('nav,aside,footer,h1').forEach(element => element.remove());
  source.querySelectorAll('.pill').forEach(element => {
    const description = element.querySelector('span')?.textContent?.trim() || '';
    const title = [...element.childNodes].filter(child => !(child instanceof Element && child.matches('span'))).map(child => child.textContent?.trim()).join('');
    const strong = parsed.createElement('strong'); strong.className = 'pillar-title'; strong.textContent = title;
    const span = parsed.createElement('span'); span.className = 'pillar-description'; span.textContent = description;
    element.replaceChildren(strong, span);
  });
  source.querySelectorAll('.offer-item,.team-card').forEach(element => {
    const paragraph = parsed.createElement('p');
    paragraph.textContent = [...element.childNodes].map(child => child.textContent?.trim()).filter(Boolean).join(' — ');
    element.replaceWith(paragraph);
  });
  source.querySelectorAll('.quote-box,.pullquote').forEach(element => {
    const quote = parsed.createElement('blockquote');
    if (element.classList.contains('pullquote')) { quote.className = 'pullquote'; const paragraph = parsed.createElement('p'); paragraph.textContent = element.textContent; quote.append(paragraph); }
    else quote.innerHTML = element.innerHTML;
    element.replaceWith(quote);
  });
  const knownClasses = new Set(['lede', 'pullquote', 'pillars', 'pill', 'pillar-title', 'pillar-description', 'program-table']);
  source.querySelectorAll('*').forEach(element => {
    for (const attribute of [...element.attributes]) if (!['href', 'src', 'alt', 'start', 'class', 'colspan', 'rowspan'].includes(attribute.name)) element.removeAttribute(attribute.name);
    const classes = [...element.classList].filter(name => knownClasses.has(name));
    if (classes.length) element.setAttribute('class', classes.join(' ')); else element.removeAttribute('class');
    for (const attribute of ['href', 'src']) { const url = element.getAttribute(attribute); if (url && !safeUrl(url)) element.removeAttribute(attribute); }
  });
  content.document = generateJSON(source.innerHTML, articleExtensions()) as BlogContent['document'];
  warnings.push(preserveDesign ? 'Original HTML, CSS and scripts are preserved. Use Edit HTML to change this design.' : 'Converted to editable blocks. Foundation cards, tables, lead paragraphs, and pull quotes are supported; arbitrary CSS is not carried into the visual editor.');
  return { content: validateContent(content), warnings };
}
