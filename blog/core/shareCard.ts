// One card of an imported design can be shared on its own: /blog/<slug>?card=<id>#<id>. The id is the card element's
// own id. The server (preview tags), the page script (share links) and the importer (save checks) all use these rules.
export const SHARE_CARD_ID = /^[A-Za-z][\w-]{0,79}$/;
// Only a single string is a card id: Express turns ?card=a&card=b into an array and ?card[x]=1 into an object.
export const shareCardId = (value: unknown): string | null => typeof value === 'string' && SHARE_CARD_ID.test(value) ? value : null;
// The card a share link points at: its data-share-card value, then its #hash, then the closest figure, article, li or
// [data-share-target] that has an id. Not validated here: callers check the result with shareCardId.
export function shareCardTarget(link: Element): string {
  const own = (link.getAttribute('data-share-card') ?? '').trim();
  if (own) return own;
  const href = (link.getAttribute('href') ?? '').trim();
  if (href.startsWith('#') && href.length > 1) return href.slice(1);
  return link.closest('figure[id],article[id],li[id],[data-share-target][id]')?.id ?? '';
}
