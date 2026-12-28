import { uploadImage } from '@/services/firebaseStorage';
import { blogLocalApi, isLocalBlog } from '@/services/blogLocalApi';

export interface UploadedImage { url: string; width: number; height: number }
export const BLOG_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif';
const MAX_SIDE = 2000, QUALITY = 0.82, SMALL_BYTES = 400 * 1024;
// Upload names are unique, so browsers and the CDN can keep a blog image for a year.
const UPLOAD_CACHE = 'public, max-age=31536000, immutable';

// Blog uploads are separated per environment like the blog collections: blog/<postId> or staging_blog/<postId>.
export function blogImagePath(target: { postId: string } | 'authors'): string {
  const root = import.meta.env.VITE_STAGING_MODE === 'true' ? 'staging_blog' : 'blog';
  return target === 'authors' ? `${root}/authors` : `${root}/${target.postId}`;
}
// The type from the file's first bytes; servers often send images as application/octet-stream.
export function sniffImageType(head: Uint8Array): string | null {
  const text = (start: number, end: number) => String.fromCharCode(...head.slice(start, end));
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'image/jpeg';
  if (head[0] === 0x89 && text(1, 4) === 'PNG') return 'image/png';
  if (text(0, 4) === 'GIF8') return 'image/gif';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  return null;
}
async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file), image = new Image();
  try {
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('This file could not be read as an image. Use a JPG, PNG, WebP, or GIF.')); image.src = url; });
    return image;
  } finally { URL.revokeObjectURL(url); }
}
function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise(resolve => canvas.toBlob(resolve, type, QUALITY));
}
function isOpaque(canvas: HTMLCanvasElement): boolean {
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
  if (!pixels) return false;
  for (let index = 3; index < pixels.length; index += 4) if (pixels[index] < 255) return false;
  return true;
}
// Resizes in the browser (longest side at most 2000px, WebP at 0.82) so large photos don't slow the article down.
// GIFs are kept as they are, so animations survive. Browsers that can't write WebP (Safari) fall back to JPEG,
// or to PNG when the image has transparency.
export async function prepareBlogImage(file: File): Promise<{ file: File; width: number; height: number }> {
  if (!BLOG_IMAGE_TYPES.split(',').includes(file.type)) throw new Error('Use a JPG, PNG, WebP, or GIF image.');
  const image = await loadImage(file);
  if (file.type === 'image/gif') return { file, width: image.naturalWidth, height: image.naturalHeight };
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.round(image.naturalWidth * scale), height = Math.round(image.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  canvas.getContext('2d')?.drawImage(image, 0, 0, width, height);
  let blob = await encode(canvas, 'image/webp');
  if (!blob || blob.type !== 'image/webp') blob = await encode(canvas, file.type === 'image/png' && !isOpaque(canvas) ? 'image/png' : 'image/jpeg');
  if (!blob) throw new Error('This image could not be prepared for upload.');
  // An already small image can grow when re-encoded; keep the original then.
  if (scale === 1 && blob.size >= file.size) return { file, width, height };
  const extension = blob.type.split('/')[1] === 'jpeg' ? 'jpg' : blob.type.split('/')[1];
  const name = `${file.name.replace(/\.[^.]*$/, '') || 'image'}.${extension}`;
  return { file: new File([blob], name, { type: blob.type }), width, height };
}
// The local studio never touches Firebase Storage (its .env points at the real bucket); it uploads to the local server.
async function store(file: File, target: { postId: string } | 'authors'): Promise<string> {
  return isLocalBlog ? (await blogLocalApi.uploadLocalImage(file)).url : uploadImage(file, blogImagePath(target), undefined, { contentType: file.type, cacheControl: UPLOAD_CACHE });
}
export async function uploadBlogImage(file: File, target: { postId: string } | 'authors'): Promise<UploadedImage> {
  const prepared = await prepareBlogImage(file);
  return { url: await store(prepared.file, target), width: prepared.width, height: prepared.height };
}
export type OptimizedImage =
  | { status: 'optimized'; url: string; from: number; to: number }
  | { status: 'small' | 'kept'; from: number }
  | { status: 'failed'; reason: string };
// Downloads an image an article already uses and uploads a resized copy, unless it is already small
// (under 400 KB and at most 2000px wide), a GIF, or wouldn't get smaller.
export async function optimizeImageUrl(src: string, target: { postId: string }): Promise<OptimizedImage> {
  let blob: Blob;
  try {
    const response = await fetch(src, { credentials: 'omit' });
    if (!response.ok) return { status: 'failed', reason: `The server answered ${response.status}.` };
    blob = await response.blob();
  } catch { return { status: 'failed', reason: 'The image could not be downloaded; its server may not allow it.' }; }
  const type = sniffImageType(new Uint8Array(await blob.slice(0, 12).arrayBuffer()));
  if (!type) return { status: 'failed', reason: 'It is not a JPG, PNG, WebP or GIF image.' };
  if (type === 'image/gif') return { status: 'kept', from: blob.size };
  const name = decodeURIComponent(new URL(src, location.href).pathname).split('/').pop() || 'image';
  const file = new File([blob], name, { type });
  if (blob.size < SMALL_BYTES && (await loadImage(file)).naturalWidth <= MAX_SIDE) return { status: 'small', from: blob.size };
  const prepared = await prepareBlogImage(file);
  if (prepared.file === file) return { status: 'kept', from: blob.size };
  return { status: 'optimized', url: await store(prepared.file, target), from: blob.size, to: prepared.file.size };
}
