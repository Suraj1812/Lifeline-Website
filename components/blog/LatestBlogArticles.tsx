import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { blogWebsiteEnabled, getLatestBlogArticles } from '@/services/blogPublicApi';
import type { BlogArticleSummary } from '@/types/blog';
import SwipeDots from '@/components/common/SwipeDots';
import CoverPlaceholder from './CoverPlaceholder';
import './latest-blog.css';

// Shows nothing until there is at least one article. Coming back to the tab refreshes the list once;
// a failed refresh keeps the articles already on screen.
export default function LatestBlogArticles() {
  const [articles, setArticles] = useState<BlogArticleSummary[]>([]);
  useEffect(() => {
    if (!blogWebsiteEnabled) return;
    const controller = new AbortController();
    const load = async () => {
      try { const next = await getLatestBlogArticles(controller.signal); if (!controller.signal.aborted) setArticles(next); }
      catch { /* keep the current articles */ }
    };
    void load();
    const refresh = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', refresh);
    return () => { controller.abort(); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  if (!blogWebsiteEnabled || !articles.length) return null;
  return <section id="blogs" className="home-blog-section" aria-labelledby="home-blog-title">
    <div className="home-blog-inner">
      <header className="home-blog-heading"><div><p className="home-blog-kicker">Lifeline Blog</p><h2 id="home-blog-title">Stories for living well.</h2><p>Perspectives, practical ideas, and life at Lifeline.</p></div><a className="home-blog-all" href="/blog">Explore all blogs <ArrowUpRight size={18} aria-hidden="true" /></a></header>
      <div className="home-blog-grid" data-count={Math.min(articles.length, 3)}>{articles.map(article => <a className="home-blog-card" key={article.id} href={`/blog/${article.slug}`}>
        {article.coverUrl ? <img src={article.coverUrl} alt={article.coverAlt} width={600} height={360} loading="lazy" /> : <CoverPlaceholder category={article.category} />}
        <div className="home-blog-card-copy"><p className="home-blog-kicker">{article.category}</p><h3>{article.title}</h3><p>{article.excerpt}</p><footer><span>{new Date(article.publishedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</span><span>{article.readingMinutes} min read <ArrowUpRight size={15} aria-hidden="true" /></span></footer></div>
      </a>)}</div>
      <SwipeDots />
    </div>
  </section>;
}
