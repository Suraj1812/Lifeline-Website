import React, { useEffect, useRef, useState } from 'react';
import { Code2, Eye, FileUp, LayoutTemplate } from 'lucide-react';
import { blogLocalApi } from '@/services/blogLocalApi';
import type { BlogContent } from '@/types/blog';
import ImageOptimizer from '@/components/admin/blog/ImageOptimizer';

// sourceRequest: bumped by the page to open the Edit HTML tab (e.g. from the publish warning).
interface Props { content: BlogContent; postId: string; actorId: string; editable: boolean; sourceRequest: number; onChange: (html: string) => void; onUpdate: (update: (current: BlogContent) => BlogContent) => void; onConvert: () => void }
export default function HtmlArticleEditor({ content, postId, actorId, editable, sourceRequest, onChange, onUpdate, onConvert }: Props) {
  const [mode, setMode] = useState<'preview' | 'source'>('preview'), section = useRef<HTMLElement>(null);
  useEffect(() => { if (sourceRequest) { setMode('source'); section.current?.scrollIntoView({ block: 'start' }); } }, [sourceRequest]);
  const [html, setHtml] = useState(''), [imported, setImported] = useState(false), [error, setError] = useState(''), [confirmConvert, setConfirmConvert] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  // The file only replaces the working copy; nothing changes on the server until the writer saves.
  async function replaceFromFile(chosen?: File) {
    if (!chosen) return;
    if (chosen.size > 1000000) setError('Use an HTML file smaller than 1 MB.');
    else { onChange(await chosen.text()); setError(''); }
    if (file.current) file.current.value = '';
  }
  // The design's scripts run in the frame, so it reloads only when the HTML changes, never for title or description edits.
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      blogLocalApi.preview(content, actorId).then(result => { if (active) { setHtml(result.html); setImported(result.imported === true); setError(''); } }).catch(error => { if (active) setError(error instanceof Error ? error.message : 'Could not render this HTML.'); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [content.sourceHtml, actorId]);
  return <section className="html-article-editor" ref={section}>
    <div className="html-design-note"><LayoutTemplate size={20} /><div><strong>Original HTML design</strong><p>Your stylesheet, layout, and images stay together. Edit the HTML to change the design and the article itself. The title and short description above are what the blog list and Google show.</p></div></div>
    <div className="html-editor-tabs" role="tablist" aria-label="HTML editing mode"><button type="button" role="tab" aria-selected={mode === 'preview'} onClick={() => setMode('preview')}><Eye size={16} />Design preview</button><button type="button" role="tab" aria-selected={mode === 'source'} onClick={() => setMode('source')}><Code2 size={16} />Edit HTML</button></div>
    {error && <p className="inline-note" role="alert">{error}</p>}
    {mode === 'preview' ? html ? <iframe key={imported ? 'design' : 'sealed'} title="Imported article design" className="html-design-preview" sandbox={imported ? undefined : 'allow-popups allow-popups-to-escape-sandbox'} srcDoc={html} /> : <p className="muted">Rendering the imported design…</p> : <>{editable && <div className="button-row html-source-actions"><button type="button" className="button" onClick={() => file.current?.click()}><FileUp size={16} />Replace HTML from file</button><span className="field-hint">Loads the file here. Save to keep it.</span><input ref={file} className="visually-hidden" type="file" accept=".html,.htm,text/html" aria-label="HTML file to load" tabIndex={-1} onChange={event => void replaceFromFile(event.target.files?.[0])} /></div>}{editable && <ImageOptimizer content={content} postId={postId} onUpdate={onUpdate} />}<label className="html-source-label">HTML source<textarea aria-label="HTML source" className="html-source-editor" spellCheck={false} value={content.sourceHtml || ''} readOnly={!editable} onChange={event => onChange(event.target.value)} /></label></>}
    {editable && <div className="html-conversion">{confirmConvert ? <><p>Conversion replaces the original page design with editable article blocks. Custom CSS will be removed from this draft. This can’t be undone after you save.</p><div className="button-row"><button type="button" className="button" onClick={() => { setConfirmConvert(false); onConvert(); }}>Convert to blocks</button><button type="button" className="text-button" onClick={() => setConfirmConvert(false)}>Keep HTML design</button></div></> : <button type="button" className="text-button" onClick={() => setConfirmConvert(true)}>Use the visual block editor instead…</button>}</div>}
  </section>;
}
