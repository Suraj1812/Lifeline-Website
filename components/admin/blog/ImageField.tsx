import React, { useEffect, useRef, useState } from 'react';
import { ImageUp, Loader2 } from 'lucide-react';
import { BLOG_IMAGE_TYPES, uploadBlogImage } from '@/services/blogImageUpload';

// The natural width of an image: 'loading' while it loads, null with no image or when it fails to load.
export function useImageWidth(url: string): number | 'loading' | null {
  const [width, setWidth] = useState<number | 'loading' | null>(null);
  useEffect(() => {
    if (!url) { setWidth(null); return; }
    let active = true;
    const image = new Image();
    setWidth('loading');
    image.onload = () => { if (active) setWidth(image.naturalWidth); };
    image.onerror = () => { if (active) setWidth(null); };
    image.src = url;
    return () => { active = false; };
  }, [url]);
  return width;
}

// The image's size in bytes, from a HEAD request or, when the server doesn't say, a download. Remembered per URL.
const byteSizes = new Map<string, Promise<number | null>>();
function byteSize(url: string): Promise<number | null> {
  if (!byteSizes.has(url)) byteSizes.set(url, (async () => {
    try { const head = await fetch(url, { method: 'HEAD', credentials: 'omit' }), length = Number(head.headers.get('content-length')); if (head.ok && length > 0) return length; } catch { /* Fall back to a download. */ }
    try { const response = await fetch(url, { credentials: 'omit' }); return response.ok ? (await response.blob()).size : null; } catch { return null; }
  })());
  return byteSizes.get(url)!;
}
export function useImageBytes(url: string): number | null {
  const [bytes, setBytes] = useState<number | null>(null);
  useEffect(() => {
    setBytes(null);
    if (!url || url.startsWith('data:')) return;
    let active = true;
    void byteSize(url).then(value => { if (active) setBytes(value); });
    return () => { active = false; };
  }, [url]);
  return bytes;
}

interface Props { label: string; url: string; alt: string; target: { postId: string } | 'authors'; disabled?: boolean; minWidth?: number; onChange: (url: string, alt: string) => void; children?: React.ReactNode }
// Upload (resized in the browser) or paste an address, plus the description every image needs.
export default function ImageField({ label, url, alt, target, disabled, minWidth, onChange, children }: Props) {
  const input = useRef<HTMLInputElement>(null), width = useImageWidth(url);
  const [uploading, setUploading] = useState(false), [error, setError] = useState('');
  async function upload(file?: File) {
    if (!file) return;
    setUploading(true); setError('');
    try { onChange((await uploadBlogImage(file, target)).url, alt); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The image could not be uploaded. Try again.'); }
    finally { setUploading(false); if (input.current) input.current.value = ''; }
  }
  return <div className="image-field">
    <div className="image-field-row">
      {url ? <img className="image-field-preview" src={url} alt="" /> : <span className="image-field-preview empty" aria-hidden="true"><ImageUp size={22} /></span>}
      <div className="image-field-actions">
        <button type="button" className="button" disabled={disabled || uploading} onClick={() => input.current?.click()}>{uploading ? <Loader2 className="spinning" size={16} /> : <ImageUp size={16} />}{uploading ? 'Uploading…' : url ? 'Replace image' : 'Upload image'}</button>
        {url && <button type="button" className="text-button" disabled={disabled || uploading} onClick={() => onChange('', '')}>Remove</button>}
      </div>
      <input ref={input} className="visually-hidden" type="file" accept={BLOG_IMAGE_TYPES} aria-label={`Upload ${label.toLowerCase()}`} tabIndex={-1} onChange={event => void upload(event.target.files?.[0])} />
    </div>
    {children}
    {error && <p className="field-error" role="alert">{error}</p>}
    {typeof width === 'number' && minWidth && width < minWidth && <p className="field-warning" role="status">Use an image at least {minWidth}px wide for sharing and search (this one is {width}px).</p>}
    {url && width === null && <p className="field-warning" role="status">This image didn’t load. Check the address or upload it again.</p>}
    <label>{label} address<input value={url} placeholder="https://… or upload an image" onChange={event => onChange(event.target.value, alt)} /></label>
    <label>{label} description <span className="field-hint">Required. Say what the image shows, for people who use screen readers.</span><input value={alt} onChange={event => onChange(url, event.target.value)} placeholder="For example: A bowl of lentil soup on a wooden table" aria-invalid={Boolean(url && !alt)} /></label>
  </div>;
}
