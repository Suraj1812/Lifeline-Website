// in_review, changes_requested and approved are legacy statuses from the retired review gate. They read as "Draft".
export type BlogStatus = 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'scheduled' | 'published';
export type BlogCapability = 'write' | 'publish';
export interface BlogActor { id: string; name: string; capabilities: BlogCapability[] }
export interface BlogNode {
  type: string;
  text?: string;
  attrs?: Record<string, string | number | boolean | null>;
  marks?: Array<{ type: string; attrs?: Record<string, string | number | boolean | null> }>;
  content?: BlogNode[];
}
export type BlogCtaType = 'kyh' | 'program' | 'quiz' | 'workshop' | 'product';
// targetId: program slug for 'program', product id for 'product', '' otherwise ('workshop' means the next upcoming one).
export interface BlogCtaChoice { type: BlogCtaType; targetId: string; label: string }
// Imported designs: 'auto' adds our CTA blocks only when the design has none of its own.
export type BlogSiteCtaMode = 'auto' | 'on' | 'off';
export interface BlogContent {
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  authorId: string;
  // Snapshots of the author profile, refreshed by the server on save and publish.
  authorName: string;
  authorCredentials: string;
  reviewedById: string;
  lastReviewedAt: string;
  coverUrl: string;
  coverAlt: string;
  seoTitle: string;
  seoDescription: string;
  takeaways: string[];
  sources: Array<{ label: string; url: string }>;
  cta: BlogCtaChoice;
  siteCta: BlogSiteCtaMode;
  // Legacy input only: validateContent maps ctaUrl to `cta` and always outputs ''.
  ctaLabel: string;
  ctaUrl: string;
  document: BlogNode;
  sourceHtml?: string;
}
export interface BlogAuthor {
  id: string; slug: string; name: string; credentials: string; jobTitle: string; bio: string;
  photoUrl: string; photoAlt: string; sameAs: string[]; createdAt: string; updatedAt: string;
}
export interface BlogRevision { id: string; hash: string; content: BlogContent; createdAt: string; createdBy: string }
export interface BlogApproval { revisionId: string; hash: string; reviewerId: string; reviewerName: string; reviewedAt: string; note: string }
export interface PublishedArticle {
  postId: string;
  revisionId: string;
  content: BlogContent;
  html: string;
  text: string;
  readingMinutes: number;
  approval?: BlogApproval;
  publishedAt: string;
  updatedAt: string;
  // The last substantive update: equals publishedAt on first publish and changes only on a significant update.
  contentUpdatedAt: string;
}
export interface BlogAuditEntry { id: string; action: string; actorName: string; at: string; note: string; revisionId: string }
export interface BlogPost {
  summaryOnly?: boolean;
  id: string;
  version: number;
  status: BlogStatus;
  contributors: string[];
  current: BlogRevision;
  revisions: BlogRevision[];
  approval: BlogApproval | null;
  published: PublishedArticle | null;
  scheduledFor: string | null;
  scheduledRevisionId: string | null;
  createdAt: string;
  updatedAt: string;
  audit: BlogAuditEntry[];
}
export type BlogAction = 'save' | 'publish' | 'schedule' | 'cancel_schedule' | 'unpublish';
export interface BlogCommand { action: BlogAction; expectedVersion: number; content?: unknown; note?: string; scheduledFor?: string; significantUpdate?: boolean }
export interface BlogSlug { slug: string; postId: string; state: 'active' | 'redirect' | 'gone'; target?: string }
export interface BlogChannelText { linkedinText: string; emailSubject: string; emailPreview: string; emailText: string }
export interface BlogChannelDraft { postId: string; revisionId: string; version: number; fields: BlogChannelText }
export interface BlogDatabase { schemaVersion: 1; posts: BlogPost[]; slugs: BlogSlug[]; channelDrafts?: BlogChannelDraft[]; trash?: BlogPost[]; authors?: BlogAuthor[] }
export interface BlogArticleSummary {
  id: string; title: string; slug: string; excerpt: string; category: string; categorySlug: string; authorName: string; authorSlug: string;
  coverUrl: string; coverAlt: string; publishedAt: string; contentUpdatedAt: string; readingMinutes: number;
}
export interface BlogDistribution extends BlogChannelText { revisionId: string; draftVersion: number; originalUrl: string; mediumHtml: string; emailHtml: string }
export interface ResolvedCta { type: BlogCtaType; label: string; href: string; description: string }
export interface BlogHealthTopic { slug: string; label: string }
export interface ArticleRenderContext {
  author: BlogAuthor | null; reviewer: BlogAuthor | null; related: BlogArticleSummary[];
  cta: ResolvedCta; healthTopic: BlogHealthTopic | null; subscribeFormId: string /* '' if the form doesn't exist */;
  // Read only when needed: a workshop CTA or a visit through a shared card (the workshop phone bar).
  nextWorkshop?: BlogDestinations['nextWorkshop'];
}
export interface BlogDestinations {
  programs: Array<{ slug: string; title: string }>; products: Array<{ id: string; name: string }>;
  nextWorkshop: { id: string; title: string; startsAt: string } | null;
}
export interface BlogStats {
  postId: string; computedAt: string; views: number; uniqueVisitors: number; avgScrollPercent: number;
  ctaClicks: Record<BlogCtaType | 'share', number>; emailSignups: number;
  conversions: { kyhBooking: number; programEnrolled: number; quizLead: number; workshopRegistered: number; orderPlaced: number };
  aiVisits: Record<'chatgpt' | 'perplexity' | 'gemini' | 'copilot' | 'claude', number>;
  series: Array<{ date: string; views: number; ctaClicks: number }>; today: { views: number; ctaClicks: number };
}

export const BLOG_NAME = 'Lifeline Blog';
export const BLOG_CATEGORIES = ['Inside Lifeline', 'Healthy Living', 'Digestive & Gut Health', 'Metabolic & Heart Health', 'Emotional Wellbeing', 'Hormonal Health', 'Cancer Support', 'Liver & Kidney Health'];
export const BLOG_STATUS_LABELS: Record<BlogStatus, string> = { draft: 'Draft', in_review: 'Draft', changes_requested: 'Draft', approved: 'Draft', scheduled: 'Scheduled', published: 'Published' };
