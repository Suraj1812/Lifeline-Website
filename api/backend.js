/**
 * Passes a request of this site on to the Lifeline backend.
 *
 * Every request is marked as a test ("x-staging-mode"), so nothing sent from here can become a real order, a real
 * payment or a real lead. The public blog is read from the live site: it is read-only, and the test site has only a few articles.
 */
const TEST_SITE = 'https://lifelineinstitute-staging.web.app';
const LIVE_SITE = 'https://www.atlifeline.org';

const ALLOWED = /^\/(api(\/|$)|blog(\/|$)|blog-feed\.xml$|blog-sitemap\.xml$|sitemap\.xml$)/;
const PUBLIC_BLOG = /^\/(blog(\/|$)|blog-feed\.xml$|blog-sitemap\.xml$|api\/blog\/articles$)/;

// Set by the servers in between, or true only for the first part of the way.
const DROP_REQUEST = /^(host|connection|content-length|transfer-encoding|accept-encoding|cookie|forwarded|x-forwarded-.*|x-real-ip|x-vercel-.*|x-staging-mode)$/;
const DROP_RESPONSE = ['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'strict-transport-security', 'alt-svc'];

async function sendToBackend(request) {
  const url = new URL(request.url);
  // vercel.json puts the address the visitor asked for in "__path".
  const path = url.searchParams.get('__path') ?? url.pathname;
  url.searchParams.delete('__path');
  if (!ALLOWED.test(path) || path.includes('..')) return Response.json({ error: 'Not found' }, { status: 404 });

  const isRead = request.method === 'GET' || request.method === 'HEAD';
  const site = isRead && PUBLIC_BLOG.test(path) ? LIVE_SITE : TEST_SITE;

  const headers = new Headers();
  request.headers.forEach((value, name) => {
    if (!DROP_REQUEST.test(name)) headers.set(name, value);
  });
  headers.set('x-staging-mode', 'true');
  // The visit counter only answers its own sites. Donations need the real address, to come back here after paying.
  if (path.startsWith('/api/journey/')) headers.set('origin', TEST_SITE);

  let answer;
  try {
    answer = await fetch(site + path + url.search, {
      method: request.method,
      headers,
      body: isRead ? undefined : await request.arrayBuffer(),
      redirect: 'manual',
    });
  } catch (error) {
    console.error('Backend not reached:', path, error instanceof Error ? error.message : error);
    return Response.json({ error: 'The server could not be reached. Please try again.' }, { status: 502 });
  }

  const out = new Headers(answer.headers);
  DROP_RESPONSE.forEach((name) => out.delete(name));
  out.set('x-robots-tag', 'noindex, nofollow');
  const location = out.get('location');
  if (location?.startsWith(site)) out.set('location', location.slice(site.length) || '/');
  const isEmpty = request.method === 'HEAD' || [204, 205, 304].includes(answer.status);
  return new Response(isEmpty ? null : answer.body, { status: answer.status, headers: out });
}

export default { fetch: sendToBackend };
