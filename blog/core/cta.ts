import { DomUtils, parseDocument } from 'htmlparser2';
import type { BlogCtaChoice, BlogCtaType, BlogDestinations, ResolvedCta } from '../../types/blog.ts';

export const DEFAULT_CTA_COPY: Record<BlogCtaType, { label: string; description: string }> = {
  kyh: { label: 'Book a Know Your Health session', description: 'Talk one-to-one with a Lifeline care partner about where your health stands and what to do next.' },
  program: { label: 'Explore the program', description: 'See how the program works, what it includes, and whether it is right for you.' },
  quiz: { label: 'Take the free health assessment', description: 'Answer a few questions to see which areas of your health to focus on first.' },
  workshop: { label: 'Join the next free workshop', description: 'Learn practical, everyday steps from the Lifeline team in a live session.' },
  product: { label: 'See it in the Lifeline store', description: 'A product our team recommends for this topic.' },
};
const LIFELINE_HOSTS = new Set(['www.atlifeline.org', 'atlifeline.org']);
// Relative links in an imported design resolve against the article's own URL, as a browser would.
const ARTICLE_BASE = 'https://www.atlifeline.org/blog/';
function lifelinePath(href: string): string | null {
  if (!href.trim()) return null;
  try {
    const url = new URL(href, ARTICLE_BASE);
    return url.protocol === 'https:' && LIFELINE_HOSTS.has(url.hostname) ? url.pathname : null;
  } catch { return null; }
}
export function classifyCtaHref(href: string): BlogCtaType | null {
  const path = lifelinePath(href);
  if (!path) return null;
  if (/^\/programs\/kyh(?:\/|$)/.test(path) || /^\/(?:book|cp)\/[^/]/.test(path)) return 'kyh';
  if (/^\/programs(?:\/|$)/.test(path)) return 'program';
  if (/^\/(?:assessment|assessments|quiz)(?:\/|$)/.test(path)) return 'quiz';
  if (/^\/workshops(?:\/|$)/.test(path)) return 'workshop';
  if (/^\/store(?:\/|$)/.test(path)) return 'product';
  return null;
}
// Links in the design's own markup; text inside <style> or <script> is never mistaken for a link.
export function detectDesignCtas(sourceHtml: string): Array<{ href: string; type: BlogCtaType }> {
  const links = DomUtils.findAll(element => element.name === 'a' && typeof element.attribs.href === 'string', parseDocument(sourceHtml).children);
  return links.flatMap(link => { const type = classifyCtaHref(link.attribs.href); return type ? [{ href: link.attribs.href, type }] : []; });
}
export function mapLegacyCtaUrl(url: string): BlogCtaChoice {
  const type = classifyCtaHref(url), path = lifelinePath(url) ?? '';
  const program = path.match(/^\/programs\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/|$)/)?.[1];
  const product = path.match(/^\/store\/product\/([a-zA-Z0-9_-]{1,128})\/?$/)?.[1];
  if (type === 'program' && program) return { type, targetId: program, label: '' };
  if (type === 'product' && product) return { type, targetId: product, label: '' };
  if (type === 'quiz' || type === 'workshop') return { type, targetId: '', label: '' };
  return { type: 'kyh', targetId: '', label: '' };
}
export function resolveCta(choice: BlogCtaChoice, nextWorkshop: BlogDestinations['nextWorkshop']): ResolvedCta {
  const copy = DEFAULT_CTA_COPY[choice.type];
  const href = {
    kyh: '/programs/kyh',
    program: `/programs/${encodeURIComponent(choice.targetId)}`,
    quiz: '/assessment',
    workshop: nextWorkshop ? `/workshops/${encodeURIComponent(nextWorkshop.id)}` : '/workshops',
    product: `/store/product/${encodeURIComponent(choice.targetId)}`,
  }[choice.type];
  return { type: choice.type, label: choice.label || copy.label, href, description: copy.description };
}
