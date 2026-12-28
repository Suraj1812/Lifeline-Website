import type { BlogStats } from '../../types/blog.ts';

// Until the nightly rollup exists, every article reports zeros rather than missing data.
export function emptyBlogStats(postId: string): BlogStats {
  return {
    postId, computedAt: '', views: 0, uniqueVisitors: 0, avgScrollPercent: 0,
    ctaClicks: { kyh: 0, program: 0, quiz: 0, workshop: 0, product: 0, share: 0 }, emailSignups: 0,
    conversions: { kyhBooking: 0, programEnrolled: 0, quizLead: 0, workshopRegistered: 0, orderPlaced: 0 },
    aiVisits: { chatgpt: 0, perplexity: 0, gemini: 0, copilot: 0, claude: 0 },
    series: [], today: { views: 0, ctaClicks: 0 },
  };
}
