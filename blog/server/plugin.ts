import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import type { BlogActor, BlogAuthor, BlogCommand, BlogDestinations } from '../../types/blog.ts';
import { BlogError, ID_PATTERN, object, SLUG_PATTERN, validateContent } from '../core/validation.ts';
import { importedPageCsp } from '../core/importedPage.ts';
import { shareCardId } from '../core/shareCard.ts';
import { prepareDistribution } from '../core/distribution.ts';
import { articleSummary, renderContext, renderPublished, selectArticles, withListingFields, type PublicArticle } from '../core/publicArticles.ts';
import { emptyBlogStats } from '../core/stats.ts';
import { cleanSearchQuery, searchStories } from '../core/search.ts';
import { LocalBlogStore } from './store.ts';
import { articlePage, feed, listingPage, listingTopics, missingPage, previewPage, sitemap } from './publicPages.ts';
import { publicPageCsp } from './siteChrome.ts';
import { pageCsp } from './importedPage.ts';

// The local studio has one writer who can also publish; there is no review step.
export const LOCAL_BLOG_ACTOR: BlogActor = { id: 'local-writer', name: 'Local writer', capabilities: ['write', 'publish'] };
// Real destinations come from Firestore in the cloud; locally the picker offers the core programs only.
export const LOCAL_BLOG_DESTINATIONS: BlogDestinations = {
  programs: [{ slug: 'kyh', title: 'Know Your Health' }, { slug: 'dyh', title: 'Detox Your Health' }, { slug: 'tyh', title: 'Transform Your Health' }, { slug: 'syh', title: 'Sustain Your Health' }, { slug: 'cancer-wellness', title: 'Cancer Wellness Package' }],
  products: [], nextWorkshop: null,
};
const SITE_CHROME_FILES: Record<string, string> = { '/site-chrome/chrome.js': 'text/javascript; charset=utf-8', '/site-chrome/chrome.css': 'text/css; charset=utf-8' };
// Local-only image uploads, so the studio's upload flow runs without the real Storage bucket.
// The declared type must match the file's own signature bytes.
const UPLOAD_TYPES: Record<string, { extension: string; matches: (head: Buffer) => boolean }> = {
  'image/jpeg': { extension: 'jpg', matches: head => head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff },
  'image/png': { extension: 'png', matches: head => head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/gif': { extension: 'gif', matches: head => ['GIF87a', 'GIF89a'].includes(head.subarray(0, 6).toString('latin1')) },
  'image/webp': { extension: 'webp', matches: head => head.subarray(0, 4).toString('latin1') === 'RIFF' && head.subarray(8, 12).toString('latin1') === 'WEBP' },
};
const UPLOAD_CONTENT_TYPES: Record<string, string> = Object.fromEntries(Object.entries(UPLOAD_TYPES).map(([type, { extension }]) => [extension, type]));
const UPLOAD_PREFIX = '/blog-local-uploads/', MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
async function readUpload(req: IncomingMessage): Promise<{ bytes: Buffer; extension: string }> {
  const declared = (req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  const type = Object.hasOwn(UPLOAD_TYPES, declared) ? UPLOAD_TYPES[declared] : null;
  if (!type) throw new BlogError('Upload a JPG, PNG, WebP, or GIF image.', 415);
  if (Number(req.headers['content-length'] || 0) > MAX_UPLOAD_BYTES) throw new BlogError('Images must be 5 MB or smaller.', 413);
  let size = 0; const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_UPLOAD_BYTES) throw new BlogError('Images must be 5 MB or smaller.', 413);
    chunks.push(Buffer.from(chunk));
  }
  const bytes = Buffer.concat(chunks);
  if (!type.matches(bytes)) throw new BlogError('The file does not match its image type. Upload a JPG, PNG, WebP, or GIF image.', 415);
  return { bytes, extension: type.extension };
}
async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new BlogError('Send a JSON request.', 415);
  let bytes = 0; const chunks: Buffer[] = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 1500000) throw new BlogError('The article is too large.', 413);
    chunks.push(Buffer.from(chunk));
  }
  try { return object(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (error) { if (error instanceof BlogError) throw error; throw new BlogError('Invalid JSON request.'); }
}
function reply(res: ServerResponse, body: string, type = 'text/html; charset=utf-8', status = 200) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' });
  res.end(body);
}
const json = (res: ServerResponse, body: unknown, status = 200) => reply(res, JSON.stringify(body), 'application/json; charset=utf-8', status);

// Explicit development harness. Never register this plugin in a production build.
export function localBlogPlugin(): Plugin {
  return {
    name: 'lifeline-local-blog', apply: 'serve',
    configureServer(server) {
      if (server.config.mode !== 'blog') return;
      const store = new LocalBlogStore(process.env.BLOG_LOCAL_DATA_FILE || path.join(server.config.root, '.local/blog/store.json'));
      const chromeDirectory = process.env.SITE_CHROME_DIR || path.join(server.config.root, 'dist/site-chrome');
      // Under .local/, which is gitignored and never served by path (see the .local guard below).
      const uploadsDirectory = path.join(server.config.root, '.local/blog/uploads');
      const token = randomBytes(32).toString('hex');
      const interval = setInterval(() => { void store.publishDue().catch(error => server.config.logger.error(`[blog scheduler] ${error instanceof Error ? error.message : 'Failed to publish due articles'}`)); }, 5000);
      interval.unref();
      server.httpServer?.once('close', () => clearInterval(interval));
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const pathname = url.pathname;
        try {
          if (decodeURIComponent(pathname).replace(/\\/g, '/').split('/').includes('.local')) return reply(res, 'Local workspace files are private.', 'text/plain; charset=utf-8', 403);
        } catch { return reply(res, 'Invalid URL.', 'text/plain; charset=utf-8', 400); }
        const isApi = pathname.startsWith('/api/blog/');
        const isHome = pathname === '/';
        const isStudio = pathname === '/admin/blog' || pathname === '/admin/blog/';
        const isPreview = /^\/admin\/blog\/preview\/[^/]+$/.test(pathname);
        const isChrome = Object.hasOwn(SITE_CHROME_FILES, pathname);
        const isUpload = pathname.startsWith(UPLOAD_PREFIX);
        const isPublic = pathname === '/blog' || pathname === '/blog/' || /^\/blog\/(?:[a-z0-9-]+|(?:authors|category)\/[a-z0-9-]+)$/.test(pathname) || ['/blog-feed.xml', '/blog-sitemap.xml'].includes(pathname);
        if (!isHome && !isApi && !isStudio && !isPreview && !isPublic && !isChrome && !isUpload) return next();
        try {
          const hostname = (req.headers.host || '').split(':')[0];
          if (!['localhost', '127.0.0.1'].includes(hostname) || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '')) throw new BlogError('The blog studio is available on this computer only.', 403);
          const origin = `http://${req.headers.host}`;
          if ((req.headers.origin && req.headers.origin !== origin) || req.headers['sec-fetch-site'] === 'cross-site') throw new BlogError('Cross-site access is not allowed.', 403);
          if (!['GET', 'HEAD', 'POST'].includes(req.method || '')) throw new BlogError('Method not allowed.', 405);
          if (req.method === 'POST') {
            const given = req.headers['x-blog-token'];
            if (typeof given !== 'string' || given.length !== token.length || !timingSafeEqual(Buffer.from(given), Buffer.from(token))) throw new BlogError('Reload the studio to renew your local session.', 403);
            if (!isApi) throw new BlogError('Method not allowed.', 405);
          }
          if (isChrome) {
            try { return reply(res, await readFile(path.join(chromeDirectory, path.basename(pathname)), 'utf8'), SITE_CHROME_FILES[pathname]); } catch (error) {
              if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') throw new BlogError(`The site chrome is not built. Run npm run build:chrome (looked in ${chromeDirectory}).`, 404);
              throw error;
            }
          }
          if (isUpload) {
            const name = pathname.slice(UPLOAD_PREFIX.length);
            if (!/^[0-9a-f-]{36}\.(webp|jpg|png|gif)$/.test(name)) throw new BlogError('Image not found.', 404);
            let bytes: Buffer;
            try { bytes = await readFile(path.join(uploadsDirectory, name)); } catch (error) {
              if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') throw new BlogError('Image not found.', 404);
              throw error;
            }
            res.writeHead(200, { 'Content-Type': UPLOAD_CONTENT_TYPES[name.split('.')[1]], 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' });
            return res.end(bytes);
          }
          await store.publishDue();
          if (isHome) {
            const template = await readFile(path.join(server.config.root, 'index.html'), 'utf8');
            return reply(res, await server.transformIndexHtml('/', template));
          }
          if (isStudio) {
            const template = await readFile(path.join(server.config.root, 'blog-studio/index.html'), 'utf8');
            return reply(res, await server.transformIndexHtml('/admin/blog', template));
          }
          const data = await store.read(), authors: BlogAuthor[] = data.authors ?? [];
          const articles = data.posts.flatMap(post => post.published ? [withListingFields(post.published, authors)] : []);
          if (isApi) {
            if (pathname === '/api/blog/articles' && req.method === 'GET') {
              const limit = Number(url.searchParams.get('limit') || 3), category = url.searchParams.get('category') || '', exclude = url.searchParams.get('exclude') || '';
              if (!Number.isInteger(limit) || limit < 1 || limit > 12) throw new BlogError('Choose a limit between 1 and 12.');
              if (category && !SLUG_PATTERN.test(category)) throw new BlogError('Choose a valid category.');
              return json(res, { articles: selectArticles(articles, limit, { ...(category ? { categorySlug: category } : {}), ...(exclude ? { exclude } : {}) }).map(articleSummary) });
            }
            const actor = LOCAL_BLOG_ACTOR;
            if (pathname === '/api/blog/uploads' && req.method === 'POST') {
              if (req.headers['x-blog-actor'] !== actor.id) throw new BlogError('Reload the studio to renew your local session.', 401);
              const { bytes, extension } = await readUpload(req), name = `${randomUUID()}.${extension}`;
              await mkdir(uploadsDirectory, { recursive: true, mode: 0o700 });
              await writeFile(path.join(uploadsDirectory, name), bytes, { mode: 0o600 });
              return json(res, { url: `${UPLOAD_PREFIX}${name}` }, 201);
            }
            if (pathname === '/api/blog/bootstrap' && req.method === 'GET') return json(res, { token, actors: [actor], posts: [...data.posts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), trash: data.trash ?? [], mode: 'local', nextCursor: null });
            if (pathname === '/api/blog/preview' && req.method === 'POST') {
              const content = validateContent((await readJson(req)).content);
              return json(res, { html: previewPage(content, origin), imported: content.sourceHtml !== undefined });
            }
            if (pathname === '/api/blog/posts' && req.method === 'POST') return json(res, await store.create((await readJson(req)).content, actor), 201);
            if (pathname === '/api/blog/destinations' && req.method === 'GET') return json(res, LOCAL_BLOG_DESTINATIONS);
            if (pathname === '/api/blog/authors' && req.method === 'GET') return json(res, { authors: await store.authors() });
            if (pathname === '/api/blog/authors' && req.method === 'POST') return json(res, await store.createAuthor(await readJson(req), actor), 201);
            const author = pathname.match(/^\/api\/blog\/authors\/([^/]+)$/);
            if (author && req.method === 'POST') return json(res, await store.updateAuthor(decodeURIComponent(author[1]), await readJson(req), actor));
            const match = pathname.match(/^\/api\/blog\/posts\/([^/]+)(?:\/(command|distribution|trash|restore|stats))?$/);
            if (!match) throw new BlogError('Endpoint not found.', 404);
            if (['trash', 'restore'].includes(match[2]) && req.method === 'POST') {
              const body = await readJson(req);
              return json(res, await store.moveDraft(match[1], body.expectedVersion, actor, match[2] === 'restore'));
            }
            const post = data.posts.find(item => item.id === match[1]);
            if (!post) throw new BlogError('Article not found.', 404);
            if (match[2] === undefined && req.method === 'GET') return json(res, post);
            if (match[2] === 'stats' && req.method === 'GET') return json(res, emptyBlogStats(post.id));
            if (match[2] === 'command' && req.method === 'POST') {
              const body = await readJson(req);
              return json(res, await store.command(post.id, body as unknown as BlogCommand, actor));
            }
            if (match[2] === 'distribution' && req.method === 'GET') {
              if (!post.published) throw new BlogError('Publish this article first.', 409);
              const draft = data.channelDrafts?.find(item => item.postId === post.id && item.revisionId === post.published?.revisionId);
              return json(res, { ...prepareDistribution(post.published, origin), ...draft?.fields, draftVersion: draft?.version ?? 0 });
            }
            if (match[2] === 'distribution' && req.method === 'POST') return json(res, await store.saveDistribution(post.id, await readJson(req), actor));
            throw new BlogError('Method not allowed.', 405);
          }
          if (isPreview) {
            const post = data.posts.find(item => item.id === pathname.split('/').at(-1));
            if (!post) throw new BlogError('Draft not found.', 404);
            if (post.current.content.sourceHtml !== undefined) res.setHeader('Content-Security-Policy', importedPageCsp());
            return reply(res, previewPage(post.current.content, origin));
          }
          const rendered = (list: PublicArticle[]) => list.flatMap(article => renderPublished(article) ?? []);
          // Public pages get the site's allowlist CSP; a published imported design gets its own rule below (pageCsp).
          if (!pathname.endsWith('.xml')) res.setHeader('Content-Security-Policy', publicPageCsp(origin));
          if (pathname === '/blog-feed.xml') return reply(res, feed(rendered(selectArticles(articles, 50)), origin), 'application/rss+xml; charset=utf-8');
          if (pathname === '/blog-sitemap.xml') return reply(res, sitemap(selectArticles(articles, 1000), origin), 'application/xml; charset=utf-8');
          if (pathname === '/blog' || pathname === '/blog/' || pathname.includes('/category/') || pathname.includes('/authors/')) {
            const kind = pathname.split('/')[2], slug = pathname.split('/')[3];
            const page = Number(url.searchParams.get('page') || 1);
            // As in the cloud: one query string only, search on /blog over the newest 200 articles, chips from the same copy.
            if (!Number.isInteger(page) || page < 1 || page > 100 || url.searchParams.getAll('q').length > 1) return reply(res, missingPage(origin, false, false, selectArticles(articles, 3)), undefined, 404);
            const copy = selectArticles(articles, 200), query = kind ? '' : cleanSearchQuery(url.searchParams.get('q') ?? '');
            if (copy.length >= 200) server.config.logger.warn('[blog] Search and topics hit the 200-article cap');
            const listing = { topics: listingTopics(copy), nextWorkshop: LOCAL_BLOG_DESTINATIONS.nextWorkshop };
            if (query) {
              const matches = searchStories(copy, query);
              if (page > 1 && (page - 1) * 9 >= matches.length) return reply(res, missingPage(origin, false, false, selectArticles(articles, 3)), undefined, 404);
              return reply(res, listingPage(matches, origin, '/blog', undefined, page, false, { ...listing, search: { query, available: true } }));
            }
            const selected = selectArticles(articles, page * 9 + 1, kind === 'category' ? { categorySlug: slug } : kind === 'authors' ? { authorSlug: slug } : {});
            if ((slug && !selected.length) || (page > 1 && (page - 1) * 9 >= selected.length)) return reply(res, missingPage(origin, false, false, selectArticles(articles, 3)), undefined, 404);
            const author = kind === 'authors' ? authors.find(item => item.slug === slug) ?? null : null;
            return reply(res, listingPage(selected, origin, pathname.replace(/\/$/, ''), kind === 'category' ? selected[0]?.content.category : undefined, page, false, { author, ...listing }));
          }
          const entry = data.slugs.find(item => item.slug === pathname.slice('/blog/'.length));
          // The query (a shared card, utm tags) is kept; the path stays /blog/<slug>.
          if (entry?.state === 'redirect') { res.writeHead(301, { Location: `/blog/${entry.target}${url.search}`, 'Cache-Control': 'no-store' }); return res.end(); }
          const listed = entry?.state === 'active' ? articles.find(item => item.postId === entry.postId) : undefined;
          const article = listed ? renderPublished(listed) : null;
          if (!article) return reply(res, missingPage(origin, entry?.state === 'gone', false, selectArticles(articles, 3)), undefined, entry?.state === 'gone' ? 410 : 404);
          const profile = (id: string) => (ID_PATTERN.test(id) && authors.find(item => item.id === id)) || null;
          const context = renderContext(article, { author: profile(article.content.authorId), reviewer: profile(article.content.reviewedById), sameCategory: selectArticles(articles, 4, { categorySlug: article.categorySlug }), latest: selectArticles(articles, 4), nextWorkshop: LOCAL_BLOG_DESTINATIONS.nextWorkshop, subscribeFormId: '' });
          const card = url.searchParams.getAll('card').length === 1 ? shareCardId(url.searchParams.get('card')) : null;
          res.setHeader('Content-Security-Policy', pageCsp(article.content, origin));
          return reply(res, articlePage(article, origin, false, context, { card }));
        } catch (error) {
          const status = error instanceof BlogError ? error.status : 500;
          if (status === 500) server.config.logger.error(`[blog] ${error instanceof Error ? error.message : 'Request failed'}`);
          const message = error instanceof BlogError ? error.message : 'The local blog could not complete this operation. Check the development server log.';
          if (!res.headersSent) isApi ? json(res, { error: message }, status) : reply(res, message, 'text/plain; charset=utf-8', status);
        }
      });
    },
  };
}
