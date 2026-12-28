// One list of testimonials ("stories") for every page where a visitor decides.
//
// Two sources feed it. Staff edit the admin list (Firestore, written from the browser). A fixed
// list in constants.tsx holds eight older stories that were never put in the admin list, and is
// also what the site shows when the admin list cannot be reached.
//
// The database is open, so an admin record is untrusted input: everything a page draws goes
// through sanitizeStory first.
//
// No React and no Firebase here: utils/__tests__/stories.test.ts loads this file with plain node.
import { getOwnVideoUrl, getYouTubeId, youTubeThumbnail } from './youtube.ts';

export type StorySource = 'admin' | 'code';

export interface SiteStory {
  /** Admin record id, or `testimonial_<n>` for a story from the code list. */
  id: string;
  name: string;
  text: string;
  /** Empty when the record has no photo, or a photo that is not on our own hosts. */
  image: string;
  /** A whole number from 1 to 5. */
  rating: number;
  /** The program line as written, for example "TYH Residential". Empty when none. */
  program: string;
  outcome: string;
  duration: string;
  location: string;
  /** The video to play: a YouTube link, or a file in our own testimonial folder. Empty when none. */
  videoUrl: string;
  /** The YouTube video id. Null for a story with no video, and for a video file of ours. */
  videoId: string | null;
  /** The still for the video tile. Empty when the story has no video. */
  videoPoster: string;
  source: StorySource;
}

/** The parts of a program this file needs. A full Program fits. */
export interface StoryProgram {
  slug?: string;
  name?: string;
  type?: string;
}

// People whose story lives in the admin list. Their copy in the code list is used only when
// the admin list cannot be reached, so a story that staff hide stays hidden.
export const ADMIN_OWNED_CODE_IDS: readonly number[] = [1, 3, 4, 5, 13, 14];
// The older stories that exist only in the code list.
export const CODE_ONLY_IDS: readonly number[] = [2, 6, 7, 8, 9, 10, 11, 12];

const MAX_NAME = 60;
const MAX_TEXT = 700;
const MAX_PROGRAM = 60;
const MAX_OUTCOME = 40;
const MAX_DURATION = 24;
const MAX_LOCATION = 60;
const DEFAULT_COUNT = 3;

const OUR_STORAGE_HOST = 'firebasestorage.googleapis.com';
const OUR_STORAGE_PATH = '/v0/b/covid19-coupon-game.appspot.com/o/';
// The folder of this site that holds testimonial pictures, and a stand-in for "this site" to
// work out where a site path really leads.
const SITE_PICTURES = '/testimonials/';
const THIS_SITE = 'https://this-site.invalid';

// Program line (as people type it) -> the program page it belongs to. Compared after
// normalise(), so case, accents, hyphens and extra spaces do not matter.
const PROGRAM_ALIASES: Record<string, string> = {
  'detox your health': 'dyh',
  dyh: 'dyh',
  'transform your health': 'tyh',
  'tyh at home': 'tyh',
  tyh: 'tyh',
  'sustain your health': 'syh',
  syh: 'syh',
  'know your health': 'kyh',
  kyh: 'kyh',
  'tyh residential': 'tyh-residential',
  'life transformation program': 'tyh-residential',
  'cancer wellness package': 'cancer-wellness',
  'cancer wellness': 'cancer-wellness',
  'life refresh program': 'life-refresh',
  'life refresh': 'life-refresh',
  '4 day boost': '4-day-boost',
};

const RESIDENTIAL_SLUGS: readonly string[] = ['tyh-residential', 'cancer-wellness', 'life-refresh', '4-day-boost'];

/** The names the admin offers for a story's program line. Each one is a known program. */
export const STORY_PROGRAM_LABELS: readonly string[] = [
  'Detox Your Health',
  'Transform Your Health',
  'Sustain Your Health',
  'Know Your Health',
  'TYH Residential',
  'Cancer Wellness Package',
  'Life Refresh Program',
  '4-Day Boost',
];

function normalise(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

/** A whole number from 1 to 5, whatever was stored. Missing or unreadable: 5. */
export function safeRating(value: unknown): number {
  if (value === null || value === undefined || value === '') return 5;
  const number = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  if (!Number.isFinite(number)) return 5;
  return Math.min(5, Math.max(1, Math.round(number)));
}

function safeImage(value: unknown): string {
  if (typeof value !== 'string') return '';
  const image = value.trim();
  if (image.startsWith('/')) {
    // A file of this site, for example /testimonials/stories/7.jpg. A browser drops tabs and
    // line breaks from an address and reads a backslash as a slash, so "/<tab>/host/x" leads
    // to another site. The address is worked out the way a browser does it: it must stay on
    // this site, in the testimonial pictures folder.
    let onSite: URL;
    try {
      onSite = new URL(image, THIS_SITE);
    } catch {
      return '';
    }
    if (onSite.origin !== THIS_SITE || !onSite.pathname.startsWith(SITE_PICTURES)) return '';
    return onSite.pathname;
  }
  let parsed: URL;
  try {
    parsed = new URL(image);
  } catch {
    return '';
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) return '';
  if (parsed.hostname !== OUR_STORAGE_HOST || !parsed.pathname.startsWith(OUR_STORAGE_PATH)) return '';
  return parsed.href;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The number of a code story from `7`, "7" or "testimonial_7". Otherwise null. */
function codeNumber(value: unknown): number | null {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  const match = /^(?:testimonial_)?(\d{1,4})$/.exec(text);
  return match ? Number(match[1]) : null;
}

/**
 * The letters shown in place of a photo: the first letter of the first and of the last word,
 * in any alphabet ("Nilesh & Sonal Shah" gives "NS", "Óscar" gives "Ó"). A name with no
 * letter gives its first character. Not text, or empty: nothing.
 */
export function storyInitials(name: unknown): string {
  if (typeof name !== 'string') return '';
  const text = name.trim();
  if (!text) return '';
  const words = text.split(/\s+/).filter((word) => /^\p{L}/u.test(word));
  if (words.length === 0) return ([...text][0] ?? '').toUpperCase();
  const first = [...words[0]][0];
  const last = words.length > 1 ? [...words[words.length - 1]][0] : '';
  return `${first}${last}`.toUpperCase();
}

/** One record made safe to draw. A record with no name or no words gives null. */
export function sanitizeStory(raw: unknown, source: StorySource): SiteStory | null {
  if (!isRecord(raw)) return null;
  const name = cleanText(raw.name, MAX_NAME);
  const text = cleanText(raw.text, MAX_TEXT);
  if (!name || !text) return null;

  let id: string;
  if (source === 'code') {
    const number = codeNumber(raw.id);
    if (number === null) return null;
    id = `testimonial_${number}`;
  } else {
    id = typeof raw.id === 'string' ? raw.id.trim() : '';
    // A number or testimonial_<n> is how a page picks a code story. An admin record of that
    // name would take the code story's place, so it is left out.
    if (!id || codeNumber(id) !== null) return null;
  }

  const image = safeImage(raw.image);
  const link = typeof raw.videoUrl === 'string' ? raw.videoUrl.trim() : '';
  const videoId = getYouTubeId(link);
  // A video file of ours has no still of its own: the story's photo stands in the tile. With
  // no photo of ours there is nothing to draw the tile with, so the story is shown as text.
  const ownVideo = videoId === null && image ? getOwnVideoUrl(link) : null;
  return {
    id,
    name,
    text,
    image,
    rating: safeRating(raw.rating),
    program: cleanText(raw.program, MAX_PROGRAM),
    outcome: cleanText(raw.outcome, MAX_OUTCOME),
    duration: cleanText(raw.duration, MAX_DURATION),
    location: cleanText(raw.location, MAX_LOCATION),
    videoUrl: videoId ? link : ownVideo ?? '',
    videoId,
    videoPoster: videoId ? youTubeThumbnail(videoId) : ownVideo ? image : '',
    source,
  };
}

// Inside one list only the same record twice is a repeat. Two admin cards may share a name on
// purpose: six clips of "Lifeline guests" are six stories.
function cleanList(raw: unknown, source: StorySource): SiteStory[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SiteStory[] = [];
  for (const item of raw) {
    const story = sanitizeStory(item, source);
    if (!story || seen.has(story.id)) continue;
    seen.add(story.id);
    out.push(story);
  }
  return out;
}

/**
 * The one list. Admin stories in admin order, then the eight code-only stories.
 * `adminAvailable` false means the admin list could not be reached: the whole code list is used.
 */
export function buildSiteStories(adminStories: unknown, codeStories: unknown, adminAvailable: boolean): SiteStory[] {
  const code = cleanList(codeStories, 'code');
  if (!adminAvailable) return code;

  const admin = cleanList(adminStories, 'admin');
  const people = new Set(admin.map((story) => normalise(story.name)));
  const codeOnly = code.filter((story) => {
    const number = codeNumber(story.id);
    return number !== null && CODE_ONLY_IDS.includes(number) && !people.has(normalise(story.name));
  });
  return [...admin, ...codeOnly];
}

/** The program pages a story belongs to, read from its program line. Unknown line: none. */
export function storyProgramSlugs(story: { program?: unknown }): string[] {
  const slug = PROGRAM_ALIASES[normalise(story.program)];
  return slug ? [slug] : [];
}

// Every card names the program its story is from. A story with no program line would stand
// unlabelled beside a sign-up box, so no page chooses it by itself. Staff can still pick it.
function hasProgramLine(story: SiteStory): boolean {
  return story.program !== '';
}

function isResidentialStory(story: SiteStory): boolean {
  const slugs = storyProgramSlugs(story);
  if (slugs.length > 0) return slugs.some((slug) => RESIDENTIAL_SLUGS.includes(slug));
  return normalise(story.program).includes('residential');
}

/** The program page a program record is, by its address or its name. Unknown: empty. */
function programKey(program: StoryProgram): string {
  const slug = typeof program.slug === 'string' ? program.slug.trim().toLowerCase().replace(/^india[-_]/, '') : '';
  return PROGRAM_ALIASES[normalise(slug)] || PROGRAM_ALIASES[normalise(program.name)] || slug;
}

/**
 * The stories for one program page: its own stories first, then stories of the same kind of
 * program (at home, or a stay), then the rest. Inside each group a story with a video comes
 * before one without, and otherwise the list order is kept. There is no shuffle, so a new
 * story for one program does not reorder another program's page.
 */
export function pickStoriesForProgram(stories: readonly SiteStory[], program: StoryProgram, count: number = DEFAULT_COUNT): SiteStory[] {
  const wanted = Number.isInteger(count) && count > 0 ? count : DEFAULT_COUNT;
  const key = programKey(program || {});
  const isResidentialProgram = (program || {}).type === 'residential' || RESIDENTIAL_SLUGS.includes(key);

  const group = (story: SiteStory): number => {
    if (key && storyProgramSlugs(story).includes(key)) return 0;
    return isResidentialStory(story) === isResidentialProgram ? 1 : 2;
  };
  const ranked = stories.filter(hasProgramLine).map((story, index) => ({ story, index, group: group(story), video: story.videoUrl ? 0 : 1 }));
  ranked.sort((a, b) => a.group - b.group || a.video - b.video || a.index - b.index);
  return ranked.slice(0, wanted).map((entry) => entry.story);
}

/**
 * The stories for a page that is about all programs (the Programs page): stories with a video
 * first, otherwise the list order, so the admin's stories lead.
 */
export function pickGeneralStories(stories: readonly SiteStory[], count: number = DEFAULT_COUNT): SiteStory[] {
  const wanted = Number.isInteger(count) && count > 0 ? count : DEFAULT_COUNT;
  const ranked = stories.filter(hasProgramLine).map((story, index) => ({ story, index, video: story.videoUrl ? 0 : 1 }));
  ranked.sort((a, b) => a.video - b.video || a.index - b.index);
  return ranked.slice(0, wanted).map((entry) => entry.story);
}

/**
 * Stories picked by id for one page. An id is an admin record id, a number such as 7, or
 * `testimonial_7`. For a person the admin list owns, the number means the admin's copy, so a
 * story hidden in the admin is not brought back. Nothing found: an empty list, and the page
 * falls back to its automatic choice.
 */
export function resolvePinnedStories(ids: unknown, stories: readonly SiteStory[]): SiteStory[] {
  if (!Array.isArray(ids)) return [];
  const out: SiteStory[] = [];
  for (const raw of ids) {
    const id = typeof raw === 'string' ? raw.trim() : typeof raw === 'number' ? String(raw) : '';
    if (!id) continue;
    const number = codeNumber(id);
    let found: SiteStory | undefined;
    if (number === null) {
      found = stories.find((story) => story.id === id);
    } else {
      found = stories.find((story) => story.id === `testimonial_${number}`);
      if (!found && ADMIN_OWNED_CODE_IDS.includes(number)) {
        const person = ADMIN_OWNED_PEOPLE[number];
        found = stories.find((story) => story.source === 'admin' && normalise(story.name) === person);
      }
    }
    if (found && !out.includes(found)) out.push(found);
  }
  return out;
}

// The six people the admin list owns, by their number in the code list.
const ADMIN_OWNED_PEOPLE: Record<number, string> = {
  1: normalise('Debbie Herold'),
  3: normalise('Héctor Muñoz'),
  4: normalise('Reena S.'),
  5: normalise('David K.'),
  13: normalise('Shivi Sabharwal'),
  14: normalise('Miguelina Heavener'),
};

/**
 * The stories for a health page: those whose program line fits one of the page's programs.
 * Fewer than two fit: all stories. A short name such as "TYH" also finds "TYH Residential",
 * as the health pages did before this list existed.
 */
export function pickStoriesForCondition(stories: readonly SiteStory[], programNames: unknown): SiteStory[] {
  const wanted = (Array.isArray(programNames) ? programNames : []).map(normalise).filter(Boolean);
  const wantedSlugs = wanted.map((name) => PROGRAM_ALIASES[name]).filter(Boolean);
  const fits = (story: SiteStory): boolean => {
    const label = normalise(story.program);
    if (!label) return false;
    if (storyProgramSlugs(story).some((slug) => wantedSlugs.includes(slug))) return true;
    return wanted.some((name) => label.includes(name) || name.includes(label));
  };
  const matching = stories.filter(fits);
  return matching.length >= 2 ? matching : stories.filter(hasProgramLine);
}
