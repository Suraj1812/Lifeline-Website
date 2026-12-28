import sanitizeHtml from 'sanitize-html';
import { DomUtils, ElementType, parseDocument } from 'htmlparser2';
import { html as spec, parse as parseHtml, parseFragment, serialize, type DefaultTreeAdapterTypes } from 'parse5';
import { safeUrl } from './validation.ts';

type DomNode = ReturnType<typeof parseDocument>['children'][number];
type DomElement = Parameters<typeof DomUtils.getAttributeValue>[0];
const isElement = (node: DomNode): node is DomElement => node.type === ElementType.Tag || node.type === ElementType.Script || node.type === ElementType.Style;
// A card of the design that a share link points at (?card=<id>), for that link's own preview.
export interface ImportedCard {
  id: string; title: string; text: string;
  // The card's first picture that passes safeUrl, as written (site-relative or https). '' when it has none.
  image: string; imageAlt: string; imageWidth?: number; imageHeight?: number;
}
export interface ImportedPageParts { htmlAttrs: Record<string, string>; bodyAttrs: Record<string, string>; head: string; body: string; card: ImportedCard | null }

const options: sanitizeHtml.IOptions = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, 'style', 'link', 'img', 'figure', 'figcaption', 'header', 'footer', 'main', 'section', 'article', 'aside', 'nav', 'details', 'summary'],
  allowedAttributes: {
    '*': ['class', 'id', 'style', 'role', 'aria-label', 'aria-hidden', 'title', 'lang', 'dir', 'data-*'],
    a: ['href', 'target', 'rel'], img: ['src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'fetchpriority'],
    link: ['href', 'rel', 'crossorigin', 'media', 'type'], style: ['media'], ol: ['start'], th: ['colspan', 'rowspan', 'scope'], td: ['colspan', 'rowspan'],
  },
  // CSS is intentionally retained; a sandbox + CSP prevents active content.
  allowVulnerableTags: true, parseStyleAttributes: false,
  allowedSchemes: ['https'], allowedSchemesByTag: { img: ['https', 'data'] }, allowProtocolRelative: false,
  nonTextTags: ['script', 'textarea', 'option', 'xmp', 'iframe', 'object', 'embed', 'form', 'title'],
  transformTags: {
    a: (_tag, attrs) => ({ tagName: 'a', attribs: { ...attrs, ...(attrs.href && !safeUrl(attrs.href) && !attrs.href.startsWith('#') ? { href: '' } : {}), rel: 'noopener noreferrer' } }),
    link: (_tag, attrs) => {
      const attribs: Record<string, string> = {};
      if (safeUrl(attrs.href ?? '') && ['stylesheet', 'preconnect'].includes(attrs.rel)) { attribs.href = attrs.href; attribs.rel = attrs.rel; if (attrs.media) attribs.media = attrs.media; }
      return { tagName: 'link', attribs };
    },
  },
};
function stripCssComments(css: string): string {
  let result = '', quote = '';
  for (let index = 0; index < css.length; index++) {
    const character = css[index];
    if (quote) {
      result += character;
      if (character === '\\') result += css[++index] ?? '';
      else if (character === quote || character === '\n') quote = '';
    } else if (character === '/' && css[index + 1] === '*') {
      const end = css.indexOf('*/', index + 2);
      index = end < 0 ? css.length : end + 1;
    } else {
      if (character === '"' || character === "'") quote = character;
      result += character;
    }
  }
  return result;
}
// The page around a design owns these names: the site chrome placeholders (lifeline-site-*) and the
// chrome's scoped styles (lsc-*). A design using them could replace or restyle the real navigation.
const RESERVED_NAME = /^(?:lifeline-site-|lsc-)/i;
function classesWithout(value: string, drop: (name: string) => boolean): string | undefined {
  const names = value.split(/\s+/).filter(Boolean);
  return names.some(drop) ? names.filter(name => !drop(name)).join(' ') || undefined : value;
}
function withoutReservedNames(element: DomElement) {
  if (typeof element.attribs.id === 'string' && RESERVED_NAME.test(element.attribs.id.trim())) delete element.attribs.id;
  if (typeof element.attribs.class !== 'string') return;
  const classes = classesWithout(element.attribs.class, name => RESERVED_NAME.test(name));
  if (classes === undefined) delete element.attribs.class; else element.attribs.class = classes;
}
// Feeds, text and exports: the source is parsed once. Style text keeps working CSS, but with comments removed and `<`
// escaped it can never end its element or open a tag when the page is parsed again.
function parse(source: string) {
  const document = parseDocument(source);
  for (const style of DomUtils.findAll(element => element.name === 'style', document.children)) {
    for (const child of style.children) if (child.type === ElementType.Text) child.data = stripCssComments(child.data).replace(/</g, '\\3c ');
  }
  for (const element of DomUtils.findAll(() => true, document.children)) withoutReservedNames(element);
  const find = (name: string) => DomUtils.findOne(element => element.name === name, document.children, true);
  const html = find('html'), head = find('head'), body = find('body');
  const content = (nodes: DomNode[]) => nodes.filter(node => node !== head && (isElement(node) || node.type === ElementType.Text || node.type === ElementType.CDATA));
  return { bodyNodes: content(body ? body.children : html ? html.children : document.children) };
}
const sanitize = (nodes: DomNode[]) => sanitizeHtml(DomUtils.getOuterHTML(nodes), options);

// ---- The published page and the studio preview: the design exactly as made --------------------------------------
// parse5 builds the tree a browser builds (content after </body>, body tags in <head>, old-style script comments), so
// the page reads back exactly as the design file reads in a browser. Only the parts our page writes itself are dropped.
type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
type Template = DefaultTreeAdapterTypes.Template;
type TextNode = DefaultTreeAdapterTypes.TextNode;
const HTML_NS = spec.NS.HTML;
const isTag = (node: Node): node is Element => 'tagName' in node;
const isHtml = (element: Element, ...names: string[]) => element.namespaceURI === HTML_NS && names.includes(element.tagName);
const attribute = (element: Element, name: string) => element.attrs.find(item => item.name === name)?.value;
// Changes or removes an existing attribute in place, so the design's attribute order is kept.
function setAttribute(element: Element, name: string, value: string | undefined) {
  const index = element.attrs.findIndex(item => item.name === name);
  if (index < 0) return;
  if (value === undefined) element.attrs.splice(index, 1); else element.attrs[index] = { ...element.attrs[index], value };
}
// Our page writes its own title, meta tags, canonical, icons and article schemas; a design's copies would contradict them.
const OWN_LINKS = new Set(['canonical', 'icon', 'apple-touch-icon', 'mask-icon', 'manifest']);
const OWN_SCHEMAS = new Set(['BlogPosting', 'Article', 'NewsArticle', 'BreadcrumbList']);
// On <html> and <body>: attributes that would hide, freeze or take focus from the whole page (with our navigation).
const ROOT_DENIED = new Set(['inert', 'hidden', 'aria-hidden', 'tabindex', 'autofocus', 'contenteditable']);
// JSON-LD sits inside a <script>, so `<` is written as its JSON escape and can never close the element.
const ESCAPED_LESS_THAN = `${String.fromCharCode(92)}u003c`;
const textOf = (element: Element) => element.childNodes.map(node => node.nodeName === '#text' ? (node as TextNode).value : '').join('');
function setText(element: Element, value: string) {
  const text: TextNode = { nodeName: '#text', value, parentNode: element };
  element.childNodes = [text];
}
const isJsonLd = (element: Element) => isHtml(element, 'script') && (attribute(element, 'type') ?? '').split(';')[0].trim().toLowerCase() === 'application/ld+json';
function ownSchema(item: unknown): boolean {
  const type = item && typeof item === 'object' ? (item as Record<string, unknown>)['@type'] : undefined;
  return (Array.isArray(type) ? type : [type]).some(name => typeof name === 'string' && OWN_SCHEMAS.has(name));
}
// undefined when nothing is left. FAQPage, Recipe, HowTo and every other type stay, at the top level and inside @graph.
function withoutOwnSchemas(data: unknown): unknown {
  if (Array.isArray(data)) { const kept = data.map(withoutOwnSchemas).filter(item => item !== undefined); return kept.length ? kept : undefined; }
  if (ownSchema(data)) return undefined;
  const record = data && typeof data === 'object' ? data as Record<string, unknown> : null;
  if (!record || !Array.isArray(record['@graph'])) return data;
  const graph = record['@graph'].filter(item => !ownSchema(item));
  return graph.length || Object.keys(record).some(key => key !== '@context' && key !== '@graph') ? { ...record, '@graph': graph } : undefined;
}
// false when the script held only schemas our page writes. Text that isn't valid JSON is kept as written.
function keepSchemas(script: Element): boolean {
  let data: unknown;
  try { data = JSON.parse(textOf(script)); } catch { return true; }
  const kept = withoutOwnSchemas(data);
  if (kept === undefined) return false;
  if (JSON.stringify(kept) !== JSON.stringify(data)) setText(script, JSON.stringify(kept).replace(/</g, ESCAPED_LESS_THAN));
  return true;
}
function isOwnPart(element: Element): boolean {
  // HTML elements only: an SVG <title> is the graphic's accessible name.
  if (isHtml(element, 'title', 'meta', 'base')) return true;
  if (isHtml(element, 'link')) return (attribute(element, 'rel') ?? '').toLowerCase().split(/\s+/).some(token => OWN_LINKS.has(token));
  return isJsonLd(element) && !keepSchemas(element);
}
function stripReservedNames(element: Element) {
  const id = attribute(element, 'id'), classes = attribute(element, 'class');
  if (id !== undefined && RESERVED_NAME.test(id.trim())) setAttribute(element, 'id', undefined);
  if (classes !== undefined) setAttribute(element, 'class', classesWithout(classes, name => RESERVED_NAME.test(name)));
}
// A script can end inside an unclosed "<!--<script>" only at the end of a file. Read again inside our page it would
// swallow everything after it, so the comment is closed; the browser's reading of that broken script is unchanged.
function closeScriptComment(script: Element) {
  const text = textOf(script);
  if (text.includes('<!--') && parseFragment(`<script>${text}</script><b></b>`).childNodes.length !== 2) setText(script, `${text}\n-->`);
}
// One walk in tree order: drops our own parts, strips reserved names everywhere (template content too) and finds the
// shared card (never inside a template or noscript).
function prepare(document: DefaultTreeAdapterTypes.Document, cardId: string | null): Element | null {
  let card: Element | null = null;
  const stack: Array<{ node: Node; inert: boolean }> = [...document.childNodes].reverse().map(node => ({ node, inert: false }));
  while (stack.length) {
    const { node, inert } = stack.pop()!;
    if (!isTag(node)) continue;
    if (isOwnPart(node)) { node.parentNode?.childNodes.splice(node.parentNode.childNodes.indexOf(node), 1); continue; }
    stripReservedNames(node);
    if (isHtml(node, 'script')) closeScriptComment(node);
    // <plaintext> never ends, so it would swallow our page parts after it; <pre> shows the same text.
    if (isHtml(node, 'plaintext')) node.tagName = node.nodeName = 'pre';
    if (!inert && cardId && !card && attribute(node, 'id') === cardId) card = node;
    const hidden = inert || isHtml(node, 'template', 'noscript');
    const children = isHtml(node, 'template') ? (node as Template).content.childNodes : node.childNodes;
    for (let index = children.length - 1; index >= 0; index--) stack.push({ node: children[index], inert: hidden });
  }
  return card;
}
function rootAttributes(element: Element | undefined): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const { name, value } of element?.attrs ?? []) {
    if (ROOT_DENIED.has(name) || name.startsWith('data-lifeline-')) continue;
    // A design cannot switch the page, and with it the site chrome, into dark mode.
    const kept = name === 'class' ? classesWithout(value, item => item === 'dark') : value;
    if (kept !== undefined) attributes[name] = kept;
  }
  return attributes;
}
// The first element in tree order (the card itself included) that passes the test; template content is skipped.
function firstWithin(root: Element, test: (element: Element) => boolean): Element | null {
  const stack: Node[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if (!isTag(node)) continue;
    if (test(node)) return node;
    if (!isHtml(node, 'template')) for (let index = node.childNodes.length - 1; index >= 0; index--) stack.push(node.childNodes[index]);
  }
  return null;
}
function textContent(node: Node): string {
  if (node.nodeName === '#text') return (node as TextNode).value;
  return isTag(node) && !isHtml(node, 'script', 'style', 'template', 'noscript') ? node.childNodes.map(textContent).join('') : '';
}
const clip = (value: string, max: number) => { const text = value.replace(/\s+/g, ' ').trim(); return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`; };
const pixels = (value: string | undefined) => /^\d{1,5}$/.test(value?.trim() ?? '') ? Number(value) : 0;
function cardOf(element: Element, id: string): ImportedCard {
  const heading = firstWithin(element, item => item.namespaceURI === HTML_NS && /^h[1-4]$/.test(item.tagName));
  const paragraph = firstWithin(element, item => isHtml(item, 'p'));
  const image = firstWithin(element, item => isHtml(item, 'img') && safeUrl((attribute(item, 'src') ?? '').trim()));
  const width = image ? pixels(attribute(image, 'width')) : 0, height = image ? pixels(attribute(image, 'height')) : 0;
  return {
    id, title: clip(attribute(element, 'data-share-title') || (heading ? textContent(heading) : ''), 120),
    text: clip(attribute(element, 'data-share-text') || (paragraph ? textContent(paragraph) : ''), 200),
    image: image ? (attribute(image, 'src') ?? '').trim() : '', imageAlt: image ? clip(attribute(image, 'alt') ?? '', 300) : '',
    ...(width >= 200 && height >= 200 ? { imageWidth: width, imageHeight: height } : {}),
  };
}
// The live page and the studio preview both use these parts; nothing else is cleaned. cardId must already be valid
// (shareCardId); an id that no element has gives no card.
export function importedPageParts(source: string, { cardId = null }: { cardId?: string | null } = {}): ImportedPageParts {
  const document = parseHtml(source, { scriptingEnabled: true });
  const card = prepare(document, cardId);
  const html = document.childNodes.find((node): node is Element => isTag(node) && node.tagName === 'html');
  const head = html?.childNodes.find((node): node is Element => isTag(node) && node.tagName === 'head');
  const body = html?.childNodes.find((node): node is Element => isTag(node) && node.tagName === 'body');
  return {
    htmlAttrs: rootAttributes(html), bodyAttrs: rootAttributes(body), head: head ? serialize(head) : '', body: body ? serialize(body) : '',
    card: card && cardId ? cardOf(card, cardId) : null,
  };
}
// The article's own content for feeds, text and exports: the <article> element if there is one, without design styles.
export function importedArticleBody(source: string): string {
  const { bodyNodes } = parse(source);
  const article = DomUtils.findOne(element => element.name === 'article', bodyNodes, true);
  const nodes = article ? article.children : bodyNodes;
  for (const element of DomUtils.findAll(item => ['style', 'link'].includes(item.name), nodes)) DomUtils.removeElement(element);
  return sanitize(nodes.filter(node => !(isElement(node) && ['style', 'link'].includes(node.name))));
}
export function importedArticleText(source: string): string {
  return sanitizeHtml(importedArticleBody(source).replace(/<\/(?:p|h[1-6]|div|li|td|th|blockquote)>/gi, '$&\n'), { allowedTags: [], allowedAttributes: {} }).trim();
}
// Imported pages run as made, so the only rule left is that other sites cannot frame them.
export function importedPageCsp(): string {
  return "frame-ancestors 'self'";
}
