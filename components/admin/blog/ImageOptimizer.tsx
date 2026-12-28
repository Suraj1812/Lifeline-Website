import React, { useState } from 'react';
import { Loader2, Minimize2 } from 'lucide-react';
import type { BlogContent } from '@/types/blog';
import { applyOptimizedImages, articleImageSources, optimizeArticleImages, summaryText } from '@/components/admin/blog/optimizeImages';
import { optimizeImageUrl } from '@/services/blogImageUpload';

interface Props { content: BlogContent; postId: string; disabled?: boolean; onUpdate: (update: (current: BlogContent) => BlogContent) => void }
// One click: resize and re-upload the design's large images and the cover. The draft stays unsaved for the writer to check.
export default function ImageOptimizer({ content, postId, disabled, onUpdate }: Props) {
  const [running, setRunning] = useState(false), [status, setStatus] = useState('');
  if (!articleImageSources(content).length) return null;
  async function run() {
    setRunning(true); setStatus('Checking images…');
    try {
      const { replacements, summary } = await optimizeArticleImages(content, src => optimizeImageUrl(src, { postId }), (done, total) => setStatus(`Optimizing image ${done + 1} of ${total}…`));
      if (replacements.size) onUpdate(current => applyOptimizedImages(current, replacements));
      setStatus(summaryText(summary));
    } catch (error) { setStatus(error instanceof Error ? error.message : 'The images could not be optimized. Try again.'); }
    finally { setRunning(false); }
  }
  return <div className="image-optimizer">
    <button type="button" className="button" disabled={disabled || running} onClick={() => void run()}>{running ? <Loader2 className="spinning" size={16} /> : <Minimize2 size={16} />}Optimize images</button>
    {status ? <p className="field-hint" role="status">{status}</p> : <p className="field-hint">Shrinks large photos (to 2000px, WebP) so the page loads fast. Save afterwards.</p>}
  </div>;
}
