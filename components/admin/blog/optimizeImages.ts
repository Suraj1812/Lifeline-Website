import type { BlogContent } from '@/types/blog';
import type { OptimizedImage } from '@/services/blogImageUpload';

// Finding, rewriting and summarising an article's images. No browser APIs, so node tests cover it;
// the download-and-upload step is passed in (optimizeImageUrl in the studio).

// <img src> in any quoting style; the attribute value is matched raw and compared decoded.
const IMG_SRC = /(<img\b[^>]*?\ssrc\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/gi;
const ENTITIES: Record<string, string> = { amp: '&', quot: '"', '#39': '\'', lt: '<', gt: '>' };
const decodeAttribute = (text: string) => text.trim().replace(/&(amp|quot|#39|lt|gt);/g, (_, name: string) => ENTITIES[name]);
const encodeAttribute = (text: string, quote: string) => text.replace(/&/g, '&amp;').replace(quote === '"' ? /"/g : /'/g, quote === '"' ? '&quot;' : '&#39;');
const optimizable = (src: string) => /^https:\/\//i.test(src) || /^\/(?!\/)/.test(src);

export function designImageSources(html: string): string[] {
  return [...new Set([...html.matchAll(IMG_SRC)].map(match => decodeAttribute(match[2] ?? match[3] ?? match[4] ?? '')).filter(optimizable))];
}
export function replaceImageSources(html: string, replacements: Map<string, string>): string {
  return html.replace(IMG_SRC, (whole: string, prefix: string, double?: string, single?: string, bare?: string) => {
    const next = replacements.get(decodeAttribute(double ?? single ?? bare ?? ''));
    if (!next) return whole;
    const quote = single !== undefined ? '\'' : '"';
    return `${prefix}${quote}${encodeAttribute(next, quote)}${quote}`;
  });
}
// Applied to the latest content (the writer may have typed while images were optimizing).
export function applyOptimizedImages(content: BlogContent, replacements: Map<string, string>): BlogContent {
  const coverUrl = replacements.get(content.coverUrl) ?? content.coverUrl;
  return { ...content, coverUrl, ...(content.sourceHtml !== undefined ? { sourceHtml: replaceImageSources(content.sourceHtml, replacements) } : {}) };
}
export function articleImageSources(content: BlogContent): string[] {
  return [...new Set([...(content.sourceHtml !== undefined ? designImageSources(content.sourceHtml) : []), ...(optimizable(content.coverUrl) ? [content.coverUrl] : [])])];
}
export interface OptimizeSummary { optimized: number; small: number; kept: number; failed: number; from: number; to: number }
const size = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
export function summaryText(summary: OptimizeSummary): string {
  const parts = [summary.optimized ? `${summary.optimized} ${summary.optimized === 1 ? 'image' : 'images'} optimized: ${size(summary.from)} → ${size(summary.to)}` : 'No images needed optimizing'];
  if (summary.small) parts.push(`${summary.small} already small`);
  if (summary.kept) parts.push(`${summary.kept} kept as ${summary.kept === 1 ? 'it is' : 'they are'} (GIF or already efficient)`);
  if (summary.failed) parts.push(`${summary.failed} couldn’t be downloaded`);
  return parts.join(' · ');
}
export async function optimizeArticleImages(content: BlogContent, optimize: (src: string) => Promise<OptimizedImage>, onProgress: (done: number, total: number) => void): Promise<{ replacements: Map<string, string>; summary: OptimizeSummary }> {
  const sources = articleImageSources(content), replacements = new Map<string, string>();
  const summary: OptimizeSummary = { optimized: 0, small: 0, kept: 0, failed: 0, from: 0, to: 0 };
  for (const [index, src] of sources.entries()) {
    onProgress(index, sources.length);
    const result = await optimize(src);
    if (result.status === 'optimized') { replacements.set(src, result.url); summary.optimized++; summary.from += result.from; summary.to += result.to; }
    else summary[result.status]++;
  }
  return { replacements, summary };
}
