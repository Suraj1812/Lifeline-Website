// Blog search, shared by the server (/blog?q=) and the listing page's live filter (site-chrome/blogPage.ts), so both
// match the same way: case and accents are ignored, punctuation separates words, and every word must appear.
// No imports: the site chrome bundle loads this file in the browser.
export const SEARCH_MAX_LENGTH = 80;

export function normaliseSearchText(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
// The query as the reader typed it: trimmed, inner spaces collapsed, at most 80 characters. '' means no search.
export function cleanSearchQuery(value: string): string {
  return Array.from(value.replace(/\s+/g, ' ').trim()).slice(0, SEARCH_MAX_LENGTH).join('').trim();
}
// What a story is searched by: its title, excerpt and category.
export function storySearchText(story: { title: string; excerpt: string; category: string }): string {
  return normaliseSearchText(`${story.title} ${story.excerpt} ${story.category}`);
}
export const searchWords = (query: string) => normaliseSearchText(query).split(' ').filter(Boolean);
// `text` is already normalised (storySearchText). A query with no letters or digits matches nothing.
export function matchesSearch(text: string, words: string[]): boolean {
  return words.length > 0 && words.every(word => text.includes(word));
}
// The matching stories, in the order given.
export function searchStories<T extends { content: { title: string; excerpt: string; category: string } }>(stories: T[], query: string): T[] {
  const words = searchWords(query);
  return stories.filter(story => matchesSearch(storySearchText(story.content), words));
}
