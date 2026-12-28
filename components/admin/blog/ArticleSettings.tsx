import React, { useId, useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { BLOG_CATEGORIES, type BlogAuthor, type BlogContent, type BlogDestinations } from '@/types/blog';
import AuthorFields from '@/components/admin/blog/AuthorFields';
import CtaPicker from '@/components/admin/blog/CtaPicker';
import ImageField, { useImageBytes, useImageWidth } from '@/components/admin/blog/ImageField';
import ImageOptimizer from '@/components/admin/blog/ImageOptimizer';
import ReadinessChecks from '@/components/admin/blog/ReadinessChecks';
import { COVER_MIN_WIDTH, outlineOfDocument, outlineOfHtml, readinessChecks, SEO_DESCRIPTION_MAX, SEO_TITLE_MAX, slugProblem } from '@/components/admin/blog/readiness';
import { designOwnChrome } from '@/blog/importHtml';
import { designColourReport } from '@/components/admin/blog/designColours';

interface Props {
  content: BlogContent; postId: string; isLive: boolean; disabled: boolean; authors: BlogAuthor[]; destinations: BlogDestinations | null; actorId: string;
  onChange: (content: BlogContent) => void; onUpdate: (update: (current: BlogContent) => BlogContent) => void; onAuthorCreated: (author: BlogAuthor) => void;
}
const clip = (text: string, max: number) => text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
export default function ArticleSettings({ content, postId, isLive, disabled, authors, destinations, actorId, onChange, onUpdate, onAuthorCreated }: Props) {
  const ids = useId();
  function field(key: keyof BlogContent, value: string) { onChange({ ...content, [key]: value }); }
  const outline = useMemo(() => content.sourceHtml !== undefined ? outlineOfHtml(content.sourceHtml) : outlineOfDocument(content.document), [content.sourceHtml, content.document]);
  const ownChrome = useMemo(() => content.sourceHtml !== undefined ? designOwnChrome(content.sourceHtml) : [], [content.sourceHtml]);
  const colours = useMemo(() => content.sourceHtml !== undefined ? designColourReport(content.sourceHtml) : { offBrand: [], lowContrast: [] }, [content.sourceHtml]);
  const coverWidth = useImageWidth(content.coverUrl), coverBytes = useImageBytes(content.coverUrl);
  const checks = readinessChecks(content, outline, coverWidth, { ownChrome, colours }, coverBytes);
  const slugError = content.slug ? slugProblem(content.slug) : '';
  const seoTitle = content.seoTitle || content.title, seoDescription = content.seoDescription || content.excerpt;
  const counter = (length: number, max: number) => <span className={`counter ${length > max ? 'is-over' : ''}`}>{length}/{max}</span>;
  return <fieldset className="settings-fields" disabled={disabled}>
    <ReadinessChecks checks={checks} />
    <section><h2>Story details</h2>
      <label>Article URL<span className="slug-input"><span>/blog/</span><input value={content.slug} onChange={event => field('slug', event.target.value)} placeholder="your-article-title" aria-invalid={Boolean(slugError)} aria-describedby={`${ids}-slug`} /></span></label>
      <p id={`${ids}-slug`} className={slugError ? 'field-error' : 'field-hint'}>{slugError || (isLive ? 'This article is live. If you change its URL, readers of the old address are sent to the new one.' : 'Lowercase words joined by hyphens. It follows the title until the article is first published.')}</p>
      <label>Category<select value={content.category} onChange={event => field('category', event.target.value)}>{BLOG_CATEGORIES.map(category => <option key={category}>{category}</option>)}</select></label>
      <AuthorFields content={content} authors={authors} actorId={actorId} disabled={disabled} onChange={onChange} onAuthorCreated={onAuthorCreated} />
    </section>
    <section><h2>Cover image</h2>
      <ImageField label="Cover image" url={content.coverUrl} alt={content.coverAlt} target={{ postId }} disabled={disabled} minWidth={COVER_MIN_WIDTH} onChange={(coverUrl, coverAlt) => onChange({ ...content, coverUrl, coverAlt })}><ImageOptimizer content={content} postId={postId} disabled={disabled} onUpdate={onUpdate} /></ImageField>
    </section>
    <section><h2>Key takeaways</h2>
      <label>Key takeaways <span className="field-hint">One per line, 3 to 6. Readers, Google and AI assistants use them as a summary.</span><textarea rows={5} value={content.takeaways.join('\n')} onChange={event => onChange({ ...content, takeaways: event.target.value.split('\n') })} placeholder="What should a reader remember?" /></label>
    </section>
    <section><h2>Sources</h2>
      {content.sources.map((source, index) => <div className="source-row" key={index}><label>Source {index + 1} title<input value={source.label} onChange={event => onChange({ ...content, sources: content.sources.map((item, i) => i === index ? { ...item, label: event.target.value } : item) })} /></label><label>Source {index + 1} URL<input value={source.url} onChange={event => onChange({ ...content, sources: content.sources.map((item, i) => i === index ? { ...item, url: event.target.value } : item) })} placeholder="https://…" /></label><button type="button" className="icon-button" aria-label={`Remove source ${index + 1}`} onClick={() => onChange({ ...content, sources: content.sources.filter((_, i) => i !== index) })}><Trash2 size={16} /></button></div>)}
      <button type="button" className="button" disabled={disabled || content.sources.length >= 30} onClick={() => onChange({ ...content, sources: [...content.sources, { label: '', url: '' }] })}><Plus size={16} />Add a source</button>
    </section>
    <section><h2>How it looks in Google</h2>
      <label>SEO title <span className="field-hint">Leave empty to use the article title.</span><input value={content.seoTitle} onChange={event => field('seoTitle', event.target.value)} placeholder={content.title} aria-describedby={`${ids}-title-count`} /></label>
      <p className="field-count" id={`${ids}-title-count`}>{counter(seoTitle.length, SEO_TITLE_MAX)} characters</p>
      <label>Search description <span className="field-hint">Leave empty to use the short description.</span><textarea rows={3} value={content.seoDescription} onChange={event => field('seoDescription', event.target.value)} placeholder={content.excerpt} aria-describedby={`${ids}-description-count`} /></label>
      <p className="field-count" id={`${ids}-description-count`}>{counter(seoDescription.length, SEO_DESCRIPTION_MAX)} characters</p>
      <div className="search-preview" role="group" aria-label="Google result preview">
        <span className="search-preview-site">atlifeline.org › blog › {content.slug || 'your-article'}</span>
        <span className="search-preview-title">{clip(seoTitle || 'Your article title', SEO_TITLE_MAX)}</span>
        <span className="search-preview-description">{clip(seoDescription || 'Your short description appears here.', SEO_DESCRIPTION_MAX)}</span>
      </div>
    </section>
    <section><h2>Next step for readers</h2>
      <CtaPicker content={content} destinations={destinations} disabled={disabled} onChange={onChange} />
    </section>
  </fieldset>;
}
