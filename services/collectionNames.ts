/**
 * Staging-aware and region-aware Firestore collection names
 *
 * In staging mode, CRM-related collections get a "staging_" prefix
 * to keep staging data separate from production data.
 *
 * For the India market, collections get an "india_" (or "india_staging_") prefix
 * to keep India operations separate from global operations.
 */

const isStaging = import.meta.env.VITE_STAGING_MODE === 'true';
const prefix = isStaging ? 'staging_' : '';

export type Region = 'india' | 'global' | 'all';

/**
 * Collection names that are environment-aware (global region, backward compatible).
 * Public pages and non-admin contexts should use this static export.
 */
export const COLLECTIONS = {
  // CRM collections
  leads: `${prefix}lifeline_leads`,
  leadActivities: `${prefix}lifeline_lead_activities`,
  leadLists: `${prefix}lifeline_lead_lists`,
  leadTags: `${prefix}lifeline_lead_tags`,
  formSubmissions: `${prefix}lifeline_form_submissions`,
  programEnrollments: `${prefix}lifeline_program_enrollments`,
  enrollmentsAudited: `${prefix}lifeline_enrollments_audited`,
  enrollmentsAuditedMeta: `${prefix}lifeline_enrollments_audited_meta`,
  // Donations (staging-separated, money-adjacent)
  donations: `${prefix}lifeline_donations`,
  // E-commerce collections
  products: `${prefix}lifeline_products`,
  orders: `${prefix}orders`,
  inventoryTransactions: `${prefix}inventory_transactions`,
  subscriptions: `${prefix}subscriptions`,
  coupons: `${prefix}lifeline_coupons`,
  // CRM payments ledger (Ontraport-style) — staging-separated (payment attempts + audit)
  payments: `${prefix}lifeline_payments`,
  // Program payment links catalog — shared (env-agnostic links, not staging-separated)
  paymentLinks: 'lifeline_payment_links',
  // Invoices (Ontraport-style) — staging-separated (money)
  invoices: `${prefix}lifeline_invoices`,
  // Sequential number counters (invoice #, payment #) — staging-separated so test numbers never pollute prod
  counters: `${prefix}lifeline_counters`,
  // Saved offers (reusable invoice line-item templates) — shared
  offers: 'lifeline_offers',
  // Journey analytics collections
  journeyEvents: `${prefix}lifeline_journey_events`,
  journeySessions: `${prefix}lifeline_journey_sessions`,
  journeyDailyStats: `${prefix}lifeline_journey_daily_stats`,
  // App events and per-user app activity (written by POST /api/journey/app-events only)
  appEvents: `${prefix}lifeline_app_events`,
  appActivity: `${prefix}lifeline_app_activity`,
  visitors: `${prefix}lifeline_visitors`,
  // Lifeline Blog reader events (written by POST /api/journey/blog-events only)
  blogEvents: `${prefix}lifeline_blog_events`,
  kyhFollowups: `${prefix}lifeline_kyh_followups`,
  kyhFollowupSends: `${prefix}lifeline_kyh_followup_sends`,
  // Consent forms + signatures (queue release W9): staging_ on the staging site, unprefixed in production
  consentForms: `${prefix}lifeline_consent_forms`,
  consentSignatures: `${prefix}lifeline_consent_signatures`,
  // Shared config collections (not staging-separated — same data for staging & prod)
  // Region-separated for India only
  programs: 'lifeline_programs',
  programSchedules: 'lifeline_program_schedules',
  emailTemplates: 'lifeline_email_templates',
  automations: 'lifeline_crm_automations',
  automationRuns: `${prefix}lifeline_automation_runs`,
  automationQueue: `${prefix}lifeline_automation_queue`,
  emailLogs: `${prefix}lifeline_email_logs`,
  scheduledEmails: `${prefix}lifeline_scheduled_emails`,
  emailCampaigns: `${prefix}lifeline_email_campaigns`,
  // Referral rewards (staging-separated, money-adjacent)
  userRewards: `${prefix}user_rewards`,
  // WhatsApp collections
  whatsappTemplates: 'lifeline_whatsapp_templates',  // shared (not staging-separated)
  whatsappLogs: `${prefix}lifeline_whatsapp_logs`,   // staging-separated (legacy delivery audit)
  whatsappCampaigns: `${prefix}lifeline_whatsapp_campaigns`, // staging-separated
  // Two-way WhatsApp inbox (CRM) — staging-separated (conversation/message PII)
  whatsappConversations: `${prefix}lifeline_whatsapp_conversations`,
  whatsappMessages: `${prefix}lifeline_whatsapp_messages`,
  // WhatsApp conversation flows — shared (region-aware backend-side, not staging-separated;
  // the runtime is the prod-global webhook, mirroring whatsappTemplates)
  whatsappFlows: 'lifeline_whatsapp_flows',
  whatsappFlowVersions: 'lifeline_whatsapp_flow_versions',
  whatsappFlowStats: 'lifeline_whatsapp_flow_stats',
  whatsappInboundConfig: 'lifeline_whatsapp_inbound_config',
  // DSAR (CCPA "delete my data") requests — staging-separated (PII-adjacent)
  dsarRequests: `${prefix}lifeline_dsar_requests`,
  // Stripe webhook event idempotency store (7-day TTL) — NOT staging-separated
  // because the same webhook endpoint serves both envs via session.metadata.isStaging.
  stripeWebhookEvents: `${prefix}stripe_webhook_events`,
  // Ad-pixel event attribution log (for CAPI reconciliation) — staging-separated
  adPixelEvents: `${prefix}lifeline_ad_pixel_events`,
  // Admin export audit log — staging-separated, metadata only (no PHI)
  adminExports: `${prefix}lifeline_admin_exports`,
  // New CRM (Ontraport clone) — staging-separated (reference stage/tag values that differ per env)
  contactGroups: `${prefix}lifeline_contact_groups`,
  contactGroupFavorites: `${prefix}lifeline_contact_group_favorites`,
  contactColumnLayouts: `${prefix}lifeline_contact_column_layouts`,
  // Graph automations (Ontraport-style visual builder) — ALL staging + region separated.
  // Frontend reads/writes go through the authenticated backend API; these keys exist for
  // typed Performance-Mode reads and to keep both collectionNames files in sync.
  automationGraphs: `${prefix}lifeline_automation_graphs`,
  automationGraphVersions: `${prefix}lifeline_automation_graph_versions`,
  automationLocks: `${prefix}lifeline_automation_locks`,
  automationGraphRuns: `${prefix}lifeline_automation_graph_runs`,
  automationEnrollQueue: `${prefix}lifeline_automation_enroll_queue`,
  automationWaits: `${prefix}lifeline_automation_waits`,
  automationSendClaims: `${prefix}lifeline_automation_send_claims`,
  automationEvents: `${prefix}lifeline_automation_events`,
  automationNodeStats: `${prefix}lifeline_automation_node_stats`,
  // Daily market-signal findings (one doc per YYYY-MM-DD) — staging-separated.
  // Written only by the local marketSignalPull/agent job against prod, so the
  // staging admin screen legitimately renders empty.
  marketSignal: `${prefix}lifeline_market_signal`,
  // Saved summary (One Record A1) — staging separated; server-written; ids and facts only
  customerSummary: `${prefix}lifeline_customer_summary`,
  customerSummaryQueue: `${prefix}lifeline_customer_summary_queue`,
  customerSummaryRuns: `${prefix}lifeline_customer_summary_runs`,
  customerSummaryLocks: `${prefix}lifeline_customer_summary_locks`,
} as const;

// Ops audit + flag/config docs. These live under `lifeline_ops/*` and
// `lifeline_ops_audit/*` and are shared between prod and staging
// intentionally (ops actions are logged in one place, mirroring how the
// email_sends_paused flag itself has no staging prefix).
export const OPS_COLLECTIONS = {
  opsAudit: 'lifeline_ops_audit',
} as const;

// Singleton ops doc paths (full Firestore paths, not collection-only).
export const OPS_DOCS = {
  emailHoldFlag: 'lifeline_ops/email_sends_paused',
  emailHealthConfig: 'lifeline_ops/email_health_config',
  automationSendsFlag: 'lifeline_ops/automation_sends_paused',
  bulkCampaignHold: 'lifeline_ops/bulk_campaign_hold',
  bulkCampaignHoldStaging: 'lifeline_ops/bulk_campaign_hold_staging',
} as const;

/**
 * Build collection name prefix based on staging mode and region
 */
export function buildPrefix(staging: boolean, region: Region): string {
  if (region === 'india') {
    return staging ? 'india_staging_' : 'india_';
  }
  return staging ? 'staging_' : '';
}

/**
 * Get region-aware collection names for admin pages.
 * Public pages should continue using the static COLLECTIONS export.
 */
export function getRegionCollections(region: Region) {
  // 'all' falls back to 'global' for single-collection operations
  const effectiveRegion = region === 'all' ? 'global' : region;
  const p = buildPrefix(isStaging, effectiveRegion);
  const regionOnly = effectiveRegion === 'india' ? 'india_' : '';

  return {
    // CRM collections
    leads: `${p}lifeline_leads`,
    leadActivities: `${p}lifeline_lead_activities`,
    leadLists: `${p}lifeline_lead_lists`,
    leadTags: `${p}lifeline_lead_tags`,
    formSubmissions: `${p}lifeline_form_submissions`,
    programEnrollments: `${p}lifeline_program_enrollments`,
    enrollmentsAudited: `${p}lifeline_enrollments_audited`,
    enrollmentsAuditedMeta: `${p}lifeline_enrollments_audited_meta`,
    // Donations (staging-separated, money-adjacent)
    donations: `${p}lifeline_donations`,
    // E-commerce collections
    products: `${p}lifeline_products`,
    orders: `${p}orders`,
    inventoryTransactions: `${p}inventory_transactions`,
    subscriptions: `${p}subscriptions`,
    coupons: `${prefix}lifeline_coupons`,
    // CRM payments ledger — staging + region separated
    payments: `${p}lifeline_payments`,
    // Program payment links catalog — shared (env-agnostic)
    paymentLinks: 'lifeline_payment_links',
    // Invoices — staging + region separated
    invoices: `${p}lifeline_invoices`,
    // Sequential number counters — staging + region separated
    counters: `${p}lifeline_counters`,
    // Saved offers — shared
    offers: 'lifeline_offers',
    // Journey analytics
    journeyEvents: `${p}lifeline_journey_events`,
    journeySessions: `${p}lifeline_journey_sessions`,
    journeyDailyStats: `${p}lifeline_journey_daily_stats`,
    // App events and per-user app activity (written by POST /api/journey/app-events only)
    appEvents: `${p}lifeline_app_events`,
    appActivity: `${p}lifeline_app_activity`,
    visitors: `${p}lifeline_visitors`,
    // Lifeline Blog reader events (written by POST /api/journey/blog-events only)
    blogEvents: `${p}lifeline_blog_events`,
    kyhFollowups: `${p}lifeline_kyh_followups`,
    kyhFollowupSends: `${p}lifeline_kyh_followup_sends`,
    // Shared config collections (region-aware but NOT staging-separated)
    programs: `${regionOnly}lifeline_programs`,
    programSchedules: `${regionOnly}lifeline_program_schedules`,
    emailTemplates: `${regionOnly}lifeline_email_templates`,
    automations: `${regionOnly}lifeline_crm_automations`,
    // CRM runtime collections (staging + region separated)
    automationRuns: `${p}lifeline_automation_runs`,
    automationQueue: `${p}lifeline_automation_queue`,
    emailLogs: `${p}lifeline_email_logs`,
    scheduledEmails: `${p}lifeline_scheduled_emails`,
    emailCampaigns: `${p}lifeline_email_campaigns`,
    // Referral rewards (staging-separated, money-adjacent)
    userRewards: `${prefix}user_rewards`,
    // WhatsApp collections
    whatsappTemplates: `${regionOnly}lifeline_whatsapp_templates`,  // shared (region-aware, not staging-separated)
    whatsappLogs: `${p}lifeline_whatsapp_logs`,   // staging-separated (legacy delivery audit)
    whatsappCampaigns: `${p}lifeline_whatsapp_campaigns`, // staging-separated
    // Two-way WhatsApp inbox (CRM) — staging + region separated
    whatsappConversations: `${p}lifeline_whatsapp_conversations`,
    whatsappMessages: `${p}lifeline_whatsapp_messages`,
    // Admin export audit log — staging + region separated, metadata only (no PHI)
    adminExports: `${p}lifeline_admin_exports`,
    // New CRM (Ontraport clone) — staging + region separated
    contactGroups: `${p}lifeline_contact_groups`,
    contactGroupFavorites: `${p}lifeline_contact_group_favorites`,
    contactColumnLayouts: `${p}lifeline_contact_column_layouts`,
    // Daily market-signal findings — staging + region separated
    marketSignal: `${p}lifeline_market_signal`,
  } as const;
}

/**
 * Check if we're in staging mode
 */
export const isStagingMode = isStaging;
