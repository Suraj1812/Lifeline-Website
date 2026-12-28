// A testimonial's video link is typed in by a person (the list in constants.tsx, or the
// testimonial editor in the admin). Two kinds of link play in a pop-up on this site:
// - a link that is plainly a YouTube video. The player address is built from the video id
//   alone, so nothing else from the link reaches the page;
// - a video file in this site's own storage, in the testimonial folder. Its address is
//   rebuilt from its checked parts.
// Any other link stays a plain link that opens in a new tab.
//
// No imports: utils/__tests__/youtube.test.ts loads this file with plain node.

const SHORT_LINK_HOST = 'youtu.be';
const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com'];
const EMBED_ONLY_HOSTS = ['youtube-nocookie.com', 'www.youtube-nocookie.com'];
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** The 11-character video id when the link is a YouTube video. Otherwise null. */
export function getYouTubeId(url: string | undefined | null): string | null {
  if (typeof url !== 'string') return null;

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  // `javascript://youtu.be/<id>` parses with the host `youtu.be`, so the scheme is checked too.
  if (parsed.protocol !== 'https:') return null;
  if (parsed.port || parsed.username || parsed.password) return null;

  const host = parsed.hostname;
  const parts = parsed.pathname.split('/').filter(Boolean);
  let id: string | null = null;

  if (host === SHORT_LINK_HOST) {
    if (parts.length === 1) id = parts[0];
  } else if (YOUTUBE_HOSTS.includes(host)) {
    if (parts.length === 1 && parts[0] === 'watch') id = parsed.searchParams.get('v');
    else if (parts.length === 2 && (parts[0] === 'shorts' || parts[0] === 'embed')) id = parts[1];
  } else if (EMBED_ONLY_HOSTS.includes(host)) {
    if (parts.length === 2 && parts[0] === 'embed') id = parts[1];
  }

  return id !== null && VIDEO_ID.test(id) ? id : null;
}

// The folder the testimonial editor uploads to, in this site's own storage.
const OWN_STORAGE_HOST = 'firebasestorage.googleapis.com';
const OWN_STORAGE_PATH = '/v0/b/covid19-coupon-game.appspot.com/o/';
const OWN_VIDEO_FOLDER = 'site-content/testimonials/';
// A file name of plain letters, digits, dots, hyphens and underscores, ending in .mp4. No
// folder inside the folder, and no way back out of it.
const OWN_VIDEO_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.mp4$/i;
const DOWNLOAD_TOKEN = /^[A-Za-z0-9-]{8,64}$/;

/** The address of the file when the link is an .mp4 in our own testimonial folder. Otherwise null. */
export function getOwnVideoUrl(url: string | undefined | null): string | null {
  if (typeof url !== 'string') return null;

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;
  if (parsed.port || parsed.username || parsed.password) return null;
  if (parsed.hostname !== OWN_STORAGE_HOST || !parsed.pathname.startsWith(OWN_STORAGE_PATH)) return null;

  // Storage takes the whole file path as ONE part of the address, with its slashes encoded.
  const encodedPath = parsed.pathname.slice(OWN_STORAGE_PATH.length);
  if (encodedPath.includes('/')) return null;
  let filePath: string;
  try {
    filePath = decodeURIComponent(encodedPath);
  } catch {
    return null;
  }
  if (!filePath.startsWith(OWN_VIDEO_FOLDER) || !OWN_VIDEO_NAME.test(filePath.slice(OWN_VIDEO_FOLDER.length))) return null;

  // Without alt=media the storage host answers with a description of the file, not the file.
  if (parsed.searchParams.get('alt') !== 'media') return null;
  const token = parsed.searchParams.get('token');
  if (token !== null && !DOWNLOAD_TOKEN.test(token)) return null;

  return `https://${OWN_STORAGE_HOST}${OWN_STORAGE_PATH}${encodeURIComponent(filePath)}?alt=media${token === null ? '' : `&token=${token}`}`;
}

/** The still picture YouTube keeps for a video. */
export function youTubeThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/**
 * The wide picture of a story's video tile: the still YouTube keeps for a YouTube video, and
 * the story's own photo for any other video (the card of a video file of ours holds a still
 * of that video as its photo). Empty when the story has no video, or no photo to show.
 */
export function videoTilePicture(videoUrl: string | undefined | null, photo: string | undefined | null): string {
  if (typeof videoUrl !== 'string' || !videoUrl.trim()) return '';
  const id = getYouTubeId(videoUrl);
  if (id) return youTubeThumbnail(id);
  return typeof photo === 'string' ? photo.trim() : '';
}

// The parts of a click that decide whether a play link opens the pop-up. A React mouse
// event and a browser MouseEvent both fit.
interface PlayLinkClick {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  /** The link that was clicked. */
  currentTarget?: unknown;
  preventDefault(): void;
}

// Safari does not move focus to a link on a mouse click. The pop-up gives focus back to the
// focused element when it closes, so the clicked link takes focus before the pop-up opens.
function focusClickedLink(link: unknown): void {
  if (typeof link !== 'object' || link === null) return;
  if ('focus' in link && typeof link.focus === 'function') link.focus({ preventScroll: true });
}

/**
 * For the onClick of a play link. A plain left click on a link the pop-up can play is taken
 * over: the browser does not follow the link, and what to hand to the pop-up comes back (the
 * video id of a YouTube link, or the address of a video file of ours). Every other click
 * comes back null and the link behaves as a link: a click with Ctrl, Cmd, Shift or Alt held
 * (open in a new tab or window), another mouse button, and any other link.
 */
export function takeOverPlayClick(event: PlayLinkClick, videoUrl: string | undefined | null): string | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const video = getYouTubeId(videoUrl) ?? getOwnVideoUrl(videoUrl);
  if (video === null) return null;
  event.preventDefault();
  focusClickedLink(event.currentTarget);
  return video;
}
