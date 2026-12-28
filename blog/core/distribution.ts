import type { BlogDistribution, PublishedArticle } from '../../types/blog.ts';
import { escapeHtml as e, renderContentBody } from './render.ts';

// The body is sanitized again from the content; a stored html field is never trusted.
export function prepareDistribution(article: PublishedArticle, origin: string): BlogDistribution {
  const c = article.content, originalUrl = `${origin}/blog/${c.slug}`;
  const link = (source: string, medium: string) => `${originalUrl}?${new URLSearchParams({ utm_source: source, utm_medium: medium, utm_campaign: `blog_${article.postId}` })}`;
  const takeaways = c.takeaways.length ? c.takeaways.map(item => `• ${item}`).join('\n') : c.excerpt;
  const emailText = `${c.title}\n\n${c.excerpt}\n\n${takeaways}\n\nRead the full article: ${link('newsletter', 'email')}`;
  return {
    revisionId: article.revisionId, draftVersion: 0, originalUrl,
    mediumHtml: `<h1>${e(c.title)}</h1><p>${e(c.excerpt)}</p><p>By ${e(c.authorName)}</p>${renderContentBody(c)}<p>Originally published at <a href="${e(originalUrl)}">Lifeline Wellness Institute</a>.</p>`,
    linkedinText: `${c.title}\n\n${c.excerpt}\n\n${takeaways}\n\nRead more: ${link('linkedin', 'organic_social')}`,
    emailSubject: c.title, emailPreview: c.excerpt.slice(0, 160), emailText,
    emailHtml: `<h1>${e(c.title)}</h1><p>${e(c.excerpt)}</p>${c.takeaways.length ? `<ul>${c.takeaways.map(item => `<li>${e(item)}</li>`).join('')}</ul>` : ''}<p><a href="${e(link('newsletter', 'email'))}">Read the full article</a></p>`,
  };
}
