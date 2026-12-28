import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { blogCategoryForHealthTopic, blogWebsiteEnabled, getBlogArticles } from '@/services/blogPublicApi';
import type { BlogArticleSummary } from '@/types/blog';
import CoverPlaceholder from './CoverPlaceholder';

interface Props { topicSlug: string; topicTitle: string }

// "Latest articles on this topic" on a /health page. Hidden when the topic has no blog category, no articles,
// or the blog cannot be reached. Links are full page loads: the blog is served outside the SPA.
export default function TopicArticles({ topicSlug, topicTitle }: Props) {
  const [articles, setArticles] = useState<BlogArticleSummary[]>([]);
  const category = blogCategoryForHealthTopic(topicSlug);
  useEffect(() => {
    setArticles([]);
    if (!blogWebsiteEnabled || !category) return;
    const controller = new AbortController();
    getBlogArticles({ category, limit: 3 }, controller.signal).then(next => { if (!controller.signal.aborted) setArticles(next); }, () => undefined);
    return () => controller.abort();
  }, [category]);
  if (!category || !articles.length) return null;
  return (
    <section className="py-16 px-4 bg-brand-primaryLight dark:bg-dark-primaryLight" aria-labelledby="topic-articles-title">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-brand-primaryDark dark:text-brand-accent">Lifeline Blog</p>
            <h2 id="topic-articles-title" className="mt-2 text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text">Latest articles on this topic</h2>
          </div>
          <a href={`/blog/category/${category}`} className="inline-flex items-center gap-2 min-h-[44px] font-semibold text-brand-primaryDark dark:text-brand-accent hover:underline">
            More on {topicTitle} <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {articles.map(article => (
            <a key={article.id} href={`/blog/${article.slug}`} className="flex flex-col overflow-hidden rounded-2xl border border-[#D5E6DE] bg-white dark:border-dark-border dark:bg-dark-bgSecondary hover:shadow-lg transition-shadow focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-primaryDark">
              {article.coverUrl
                ? <img src={article.coverUrl} alt={article.coverAlt} width={600} height={360} loading="lazy" className="w-full aspect-[5/3] object-cover" />
                : <CoverPlaceholder category={article.category} />}
              <div className="flex flex-1 flex-col gap-2 p-5">
                <h3 className="text-xl font-serif font-bold leading-snug text-brand-text dark:text-dark-text">{article.title}</h3>
                <p className="text-[15px] leading-relaxed text-[#4E6266] dark:text-[#B5C3CF] line-clamp-3">{article.excerpt}</p>
                <span className="mt-auto pt-2 text-sm text-[#4E6266] dark:text-[#B5C3CF]">{article.readingMinutes} min read</span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
