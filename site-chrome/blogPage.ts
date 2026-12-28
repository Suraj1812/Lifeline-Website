import { classifyCtaHref } from '@/blog/core/cta';
import { shareCardId, shareCardTarget } from '@/blog/core/shareCard';
import { trackBlogCta, trackBlogEmailSignup, trackBlogPageView, trackBlogScroll } from '@/services/blogTracking';
import { captureClickIdMap } from '@/services/attributionSnapshot';
import { matchesSearch, searchWords } from '@/blog/core/search';

// Article page behaviour, run by the site chrome bundle on every blog page. Plain DOM; without this script
// every link still works, the mobile bar stays hidden and the email form explains that it needs JavaScript.
type Placement = 'sidebar' | 'inline' | 'end' | 'mobile-bar' | 'design';
type ShareChannel = 'native' | 'copy' | 'whatsapp' | 'facebook' | 'email';
const PLACEMENTS: readonly string[] = ['sidebar', 'inline', 'end', 'mobile-bar', 'design'];
const CHANNELS: readonly string[] = ['native', 'copy', 'whatsapp', 'facebook', 'email'];
const DEPTHS = [25, 50, 75, 100] as const;
const BAR_DISMISSED = 'lifeline-blog-bar-dismissed';
// The forms endpoint quietly drops submissions made within two seconds of the page loading.
const FORM_MIN_AGE_MS = 2500;

const session = {
  get: (key: string) => { try { return sessionStorage.getItem(key); } catch { return null; } },
  set: (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch { /* storage blocked: dismissal lasts for this page only */ } },
};

export function initBlogPage(): void {
  const root = document.documentElement;
  if (root.dataset.lifelineBlogPage) return;
  root.dataset.lifelineBlogPage = 'ready';
  const { articleId = '', slug = '', category = '' } = document.body.dataset;
  if (!articleId) return;
  const loadedAt = Date.now();
  // Keep any ad click id from a blog landing address (90-day map, shared with the main site).
  try { captureClickIdMap(); } catch { /* tracking never blocks the page */ }
  trackBlogPageView({ articleId, slug, category });
  const bar = watchScroll(articleId);
  offerNativeShare();
  enableSubscribe(articleId, loadedAt);
  const cardStatus = prepareShareCards();
  showLocalDates();
  // One delegated listener. It never delays navigation: tracking calls return immediately.
  document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-lb-dismiss]')) { bar.dismiss(); return; }
    const card = target.closest<HTMLElement>('[data-share-card]');
    if (card) { shareCard(card, event, articleId, cardStatus); return; }
    const share = target.closest<HTMLElement>('[data-share]');
    if (share) { void onShare(share, event, articleId); return; }
    const link = target.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.closest('#lifeline-site-nav, #lifeline-site-footer')) return;
    const href = link.getAttribute('href') ?? '';
    const ctaType = classifyCtaHref(href);
    if (ctaType) trackBlogCta({ articleId, ctaType, placement: placementOf(link), destination: destinationOf(href) });
  }, true);
}

// Links inside an imported design (or an article's own text) have no placement attribute: they are the design's CTAs.
function placementOf(link: Element): Placement {
  const value = link.closest('[data-cta-placement]')?.getAttribute('data-cta-placement') ?? '';
  return (PLACEMENTS.includes(value) ? value : 'design') as Placement;
}
function destinationOf(href: string): string {
  try { return new URL(href, 'https://www.atlifeline.org/blog/').pathname; } catch { return href; }
}

// How far the reader is through the article itself (not the footer): 0 at its top, 1 when its end reaches the bottom of the screen.
function articleProgress(): number {
  const start = document.getElementById('main-content'), end = document.querySelector('[data-lb-article-end]');
  if (!start || !end) return 1;
  const top = start.getBoundingClientRect().top + scrollY, bottom = end.getBoundingClientRect().top + scrollY;
  return Math.min(1, Math.max(0, (scrollY + innerHeight - top) / Math.max(1, bottom - top)));
}
// Scroll depth is reported once per depth. The mobile bar appears after 30% and hides while the end card is on
// (or above) the screen, or for the rest of the session once dismissed.
function watchScroll(articleId: string) {
  const bar = document.querySelector<HTMLElement>('.lb-mobile-bar'), endCard = document.querySelector<HTMLElement>('[data-cta-placement="end"]');
  const reached = new Set<number>();
  let dismissed = session.get(BAR_DISMISSED) === '1', queued = false;
  const update = () => {
    const progress = articleProgress(), percent = Math.round(progress * 100);
    for (const depth of DEPTHS) if (percent >= depth && !reached.has(depth)) { reached.add(depth); trackBlogScroll({ articleId, depth }); }
    if (bar) bar.hidden = dismissed || progress < 0.3 || (endCard ? endCard.getBoundingClientRect().top < innerHeight : false);
  };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  update();
  return { dismiss() { dismissed = true; session.set(BAR_DISMISSED, '1'); if (bar) bar.hidden = true; } };
}

// Phones with a native share sheet get it from the same button, relabelled in place, so nothing on the page moves.
// Everyone keeps the WhatsApp, Facebook and email links.
function offerNativeShare() {
  if (typeof navigator.share !== 'function' || !matchMedia('(pointer: coarse)').matches) return;
  for (const button of document.querySelectorAll<HTMLElement>('.lb-share [data-share="copy"]')) {
    button.dataset.share = 'native';
    button.textContent = 'Share';
  }
}
async function onShare(button: HTMLElement, event: Event, articleId: string) {
  const channel = button.dataset.share ?? '';
  if (!CHANNELS.includes(channel)) return;
  const section = button.closest<HTMLElement>('.lb-share'), status = section?.querySelector<HTMLElement>('.lb-share-status');
  const url = section?.dataset.shareUrl || location.href.split(/[?#]/)[0], title = section?.dataset.shareTitle || document.title;
  const tagged = (source: string) => `${url}?utm_source=${source}&utm_medium=share&utm_campaign=blog`;
  const track = () => trackBlogCta({ articleId, ctaType: 'share', placement: 'share', destination: channel as ShareChannel });
  if (channel === 'native') {
    event.preventDefault();
    try { await navigator.share({ title, url: tagged('native') }); track(); } catch { /* the reader closed the share sheet */ }
    return;
  }
  if (channel === 'copy') {
    event.preventDefault();
    const copied = await copyText(tagged('copy'));
    if (status) status.textContent = copied ? 'Link copied.' : `Copy this link: ${tagged('copy')}`;
    if (copied) track();
    return;
  }
  track();
}
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browsers: fall back to a selection copy */ }
  const field = document.createElement('textarea');
  field.value = text; field.setAttribute('readonly', ''); field.style.position = 'fixed'; field.style.opacity = '0';
  document.body.append(field); field.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { field.remove(); }
}

// The email box posts to the CMS forms endpoint ({ formId, data, honeypot, loadedAt }), which dedupes and creates the lead.
function enableSubscribe(articleId: string, loadedAt: number) {
  for (const form of document.querySelectorAll<HTMLFormElement>('form.lb-subscribe')) {
    const formId = form.dataset.formId ?? '';
    if (!formId) continue;
    form.querySelector('fieldset')?.removeAttribute('disabled');
    form.addEventListener('submit', event => { event.preventDefault(); void subscribe(form, formId, articleId, loadedAt); });
  }
}
async function subscribe(form: HTMLFormElement, formId: string, articleId: string, loadedAt: number) {
  const email = form.elements.namedItem('email'), honeypot = form.elements.namedItem('website');
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]'), status = form.querySelector<HTMLElement>('.lb-subscribe-status');
  if (!(email instanceof HTMLInputElement) || !status) return;
  const say = (state: 'error' | 'pending' | 'success', message: string) => { status.dataset.state = state; status.textContent = message; };
  const address = email.value.trim(), trap = honeypot instanceof HTMLInputElement ? honeypot.value : '';
  if (!address || !email.checkValidity()) { say('error', 'Enter a valid email address.'); email.focus(); return; }
  if (button) button.disabled = true;
  say('pending', 'Subscribing…');
  const wait = loadedAt + FORM_MIN_AGE_MS - Date.now();
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  try {
    const response = await fetch('/api/forms/submit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ formId, data: { email: address }, honeypot: trap, loadedAt }),
    });
    if (response.ok) {
      say('success', 'Thanks for subscribing. New Lifeline Blog articles will come to your inbox.');
      form.reset();
      if (!trap) trackBlogEmailSignup({ articleId });
    } else say('error', response.status === 429 ? 'Too many attempts. Please try again later.' : "We couldn't sign you up just now. Please try again.");
  } catch {
    say('error', "We couldn't reach Lifeline. Check your connection and try again.");
  } finally {
    if (button) button.disabled = false;
  }
}

// ---- Share one card (imported designs) ----------------------------------------------------------------------------
// A design's "Share this recipe" link (data-share-card, blog/core/shareCard.ts) shares /blog/<slug>?card=<id>#<id>: the
// server writes that card's own link preview, and the #id opens the page at the card.
// One status message for every card link, outside the design (under the navbar, clear of the phone bar and the cookie
// sheet), and a short highlight on the card a shared link opened. Returns the status element, or null with no card links.
function prepareShareCards(): HTMLElement | null {
  const query = new URLSearchParams(location.search).getAll('card'), id = query.length === 1 ? shareCardId(query[0]) : null;
  const landed = id ? document.getElementById(id) : null;
  if (landed && !landed.closest('.lb-x, #lifeline-site-nav, #lifeline-site-footer') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    landed.classList.add('lb-card-landing');
    setTimeout(() => landed.classList.remove('lb-card-landing'), 2600);
  }
  if (!document.querySelector('[data-share-card]')) return null;
  const status = document.createElement('p');
  status.className = 'lb-x lb-share-toast';
  status.setAttribute('role', 'status');
  document.body.append(status);
  return status;
}
let statusTimer = 0;
function say(status: HTMLElement | null, message: string, forMs: number) {
  if (!status) return;
  status.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => { status.textContent = ''; }, forMs);
}
// The design's own click handlers never see the click, and the link's own #card jump never happens. A link without a
// valid card shares the whole article.
function shareCard(link: HTMLElement, event: Event, articleId: string, status: HTMLElement | null) {
  event.preventDefault();
  event.stopPropagation();
  const id = shareCardId(shareCardTarget(link)), section = document.querySelector<HTMLElement>('.lb-share[data-share-url]');
  const canonical = section?.dataset.shareUrl || document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href || location.href.split(/[?#]/)[0];
  const tagged = (channel: ShareChannel) => id ? `${canonical}?card=${id}&utm_source=${channel}&utm_medium=share&utm_campaign=blog-card#${id}` : `${canonical}?utm_source=${channel}&utm_medium=share&utm_campaign=blog`;
  const track = (channel: ShareChannel) => trackBlogCta({ articleId, ctaType: 'share', placement: 'share', destination: id ? `card:${id}:${channel}` : channel });
  const heading = id ? document.getElementById(id)?.querySelector('h1,h2,h3,h4')?.textContent?.replace(/\s+/g, ' ').trim() : '';
  const articleTitle = section?.dataset.shareTitle || document.title, title = heading ? `${heading} · ${articleTitle}` : articleTitle;
  const copy = async () => {
    const url = tagged('copy');
    if (await copyText(url)) { say(status, 'Link copied.', 3000); track('copy'); } else say(status, `Copy this link: ${url}`, 20000);
  };
  // Phones open their share sheet straight from the tap: nothing may be awaited first, or the browser refuses it.
  if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
    navigator.share({ title, url: tagged('native') }).then(() => track('native'), (error: unknown) => { if (!(error instanceof DOMException && error.name === 'AbortError')) void copy(); });
    return;
  }
  void copy();
}
// Listing pages (/blog, topics, authors, search results). Typing in the search box filters the stories on this page
// (Enter or Search still asks the server, which looks through every story), and the next workshop's date is shown in
// the reader's own time zone (showLocalDates, as on the article's workshop bar). Hooked only to our own search form:
// this script also runs on imported designs, which may have search boxes of their own.
const NO_MATCH = 'No stories on this page match — tap Search to look through all stories.';
export function initBlogListing(): void {
  if (!document.querySelector('.lb-home')) return;
  showLocalDates();
  const form = document.querySelector<HTMLFormElement>('.lb-home form[data-lb-search]'), home = form?.closest<HTMLElement>('.lb-home');
  const input = form?.querySelector<HTMLInputElement>('input[name="q"]');
  if (!form || !home || !input || form.dataset.lbFilter) return;
  form.dataset.lbFilter = 'ready';
  const status = home.querySelector<HTMLElement>('[data-lb-filter-status]');
  const stories = [...home.querySelectorAll<HTMLElement>('.lb-story[data-search]')], sections = [...home.querySelectorAll<HTMLElement>('.lb-featured, .lb-stories-section')];
  // While a filter runs the featured stories show as a plain grid, so hidden cards leave no holes, and a section with no
  // match is hidden with its heading.
  const apply = () => {
    const words = searchWords(input.value), active = words.length > 0;
    let shown = 0;
    for (const story of stories) {
      story.hidden = active && !matchesSearch(story.dataset.search ?? '', words);
      if (!story.hidden) shown++;
    }
    for (const section of sections) section.hidden = active && !section.querySelector('.lb-story:not([hidden])');
    home.classList.toggle('lb-home--filtering', active);
    if (status) status.textContent = active && !shown ? NO_MATCH : '';
  };
  input.addEventListener('input', apply);
  // Closing the box puts the query back as the page was served (empty, or the search on a results page).
  form.closest('details')?.addEventListener('toggle', event => {
    if (event.currentTarget instanceof HTMLDetailsElement && !event.currentTarget.open) { input.value = input.defaultValue; apply(); }
  });
  // Text the browser restores (back button, reload) filters too.
  addEventListener('pageshow', apply);
  apply();
}
// Dates the server wrote in UTC (the workshop phone bar), shown in the reader's own time zone.
function showLocalDates() {
  for (const time of document.querySelectorAll<HTMLTimeElement>('time[data-lb-local-date]')) {
    const date = new Date(time.dateTime);
    if (!Number.isNaN(date.getTime())) time.textContent = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }
}
