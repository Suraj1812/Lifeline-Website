import sanitizeHtml from 'sanitize-html';
import { renderToHTMLString } from '@tiptap/static-renderer/pm/html-string';
import { articleExtensions } from './extensions.ts';
import { plainText, safeUrl } from './validation.ts';
import type { BlogContent, BlogNode } from '../../types/blog.ts';
import { importedArticleBody, importedArticleText } from './importedPage.ts';

export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!));
export function renderArticleBody(document: BlogNode): string {
  const html = renderToHTMLString({ extensions: articleExtensions(), content: document });
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'em', 's', 'u', 'code', 'blockquote', 'ul', 'ol', 'li', 'h2', 'h3', 'hr', 'a', 'img', 'div', 'span', 'table', 'tbody', 'tr', 'th', 'td'],
    allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt', 'loading'], ol: ['start'], p: ['class'], blockquote: ['class'], div: ['class'], strong: ['class'], span: ['class'], table: ['class'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'] },
    allowedClasses: { p: ['lede'], blockquote: ['pullquote'], div: ['pillars', 'pill'], strong: ['pillar-title'], span: ['pillar-description'], table: ['program-table'] },
    allowedSchemes: ['https'], allowProtocolRelative: false,
    transformTags: {
      a: (_tag, attrs) => ({ tagName: 'a', attribs: { ...(safeUrl(attrs.href ?? '') ? { href: attrs.href } : {}), rel: 'noopener noreferrer', target: '_blank' } }),
      img: (_tag, attrs) => ({ tagName: 'img', attribs: { ...(safeUrl(attrs.src ?? '') ? { src: attrs.src } : {}), alt: attrs.alt ?? '', loading: 'lazy' } }),
    },
  });
}
export function renderContentBody(content: BlogContent): string { return content.sourceHtml !== undefined ? importedArticleBody(content.sourceHtml) : renderArticleBody(content.document); }
export function articleText(content: BlogContent): string { return content.sourceHtml !== undefined ? importedArticleText(content.sourceHtml) : plainText(content.document).trim(); }
export function readingMinutes(content: BlogContent): number { return Math.max(1, Math.ceil(articleText(content).split(/\s+/).filter(Boolean).length / 200)); }
