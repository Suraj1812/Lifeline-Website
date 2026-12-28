import type { BlogHealthTopic } from '../../types/blog.ts';

// Labels are the titles of the matching /health/<slug> pages (constants/healthConditions.ts).
export const BLOG_CATEGORY_TOPICS: Record<string, BlogHealthTopic | null> = {
  'Digestive & Gut Health': { slug: 'digestive-gut-health', label: 'Digestive & Gut Health' },
  'Metabolic & Heart Health': { slug: 'metabolic-heart-health', label: 'Metabolic & Heart Health' },
  'Cancer Support': { slug: 'cancer-care', label: 'Cancer Care & Recovery' },
  'Hormonal Health': { slug: 'hormonal-reproductive', label: 'Hormonal & Reproductive' },
  'Emotional Wellbeing': { slug: 'emotional-wellbeing', label: 'Emotional Well-Being' },
  'Liver & Kidney Health': { slug: 'liver-kidney-detox', label: 'Liver, Kidney & Detox' },
  'Healthy Living': null,
  'Inside Lifeline': null,
};
export function healthTopicToCategory(slug: string): string | null {
  return Object.entries(BLOG_CATEGORY_TOPICS).find(([, topic]) => topic?.slug === slug)?.[0] ?? null;
}
