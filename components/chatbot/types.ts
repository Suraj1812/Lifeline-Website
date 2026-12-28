/**
 * Type definitions for the Welly Chatbot Widget
 */

// Action types that can be returned from the AI
export type ChatActionType = 'VIDEO' | 'RECIPE' | 'RITUAL' | 'TRACKER' | 'FEATURE';

// Action object structure from AI response
export interface ChatAction {
  type: ChatActionType;
  title: string;
  payload: string;
}

// Individual chat message
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  action?: ChatAction | null;
  recommendation?: ProgramRecommendation | null;
  isError?: boolean;
}

// API response structure from Supabase
export interface ChatbotApiResponse {
  reply: string; // JSON string containing ChatbotReply
  detectedLanguage?: string;
}

// Parsed reply structure from AI
export interface ChatbotReply {
  text: string;
  language?: string;
  action?: ChatAction | null;
}

// History item format for API requests
export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

// Callback form data
export interface CallbackFormData {
  name: string;
  phone: string;
}

// Chatbot widget state
export interface ChatbotState {
  isOpen: boolean;
  messages: ChatMessage[];
  isLoading: boolean;
  showCallbackForm: boolean;
  error: string | null;
}

// Storage keys for localStorage
export const STORAGE_KEYS = {
  CHAT_HISTORY: 'welly_chat_history',
  CHAT_MINIMIZED: 'welly_chat_minimized',
} as const;

// Supabase chatbot endpoint
export const CHATBOT_API_URL = 'https://cnwstfrfjffzwrjvbafy.supabase.co/functions/v1/lifeline-chatbot';

// Supabase anon key (public, safe for client-side use)
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Generate unique message ID
export const generateMessageId = (): string => {
  return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// Initial welcome message from Welly
export const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: "Hi! I'm Welly, your wellness assistant. I can help you learn about our programs, answer health questions, and connect you with our team. How can I help you today?",
  timestamp: new Date(),
  action: null,
};

// Program recommendation from AI response
export interface ProgramRecommendation {
  slug: string;
  name: string;
}

// Available programs for recommendations
export const PROGRAM_INFO: Record<string, { name: string; tagline: string }> = {
  kyh: { name: 'Know Your Health', tagline: 'Comprehensive health assessment with personalized report' },
  tyh: { name: 'Transform Your Health', tagline: '14-day intensive at-home transformation' },
  syh: { name: 'Sustain Your Health', tagline: '12-week habit building program' },
  dyh: { name: 'Detox Your Health', tagline: '1-week gentle reset' },
  'tyh-residential': { name: 'Life Transformation Program', tagline: '14-day residential retreat' },
  'cancer-wellness': { name: 'Cancer Wellness Package', tagline: '14-day supportive care' },
  'life-refresh': { name: 'Life Refresh Program', tagline: 'Renewal for past participants' },
  'dyh-residential': { name: 'Detox Your Health: Residential Week', tagline: '1-week guided detox at the institute' },
  '4-day-boost': { name: '4-Day Boost', tagline: 'Quick powerful reset' },
};

// Parse recommendation from AI response
export const parseRecommendation = (text: string): { cleanText: string; recommendation: ProgramRecommendation | null } => {
  const match = text.match(/\[RECOMMEND:([^:]+):([^\]]+)\]/);
  if (match) {
    const cleanText = text.replace(/\[RECOMMEND:[^\]]+\]/g, '').trim();
    return {
      cleanText,
      recommendation: {
        slug: match[1].trim(),
        name: match[2].trim(),
      },
    };
  }
  return { cleanText: text, recommendation: null };
};

// Website context for prospect-focused responses (default, site-wide)
export const WEBSITE_CONTEXT = `[WEBSITE VISITOR - PROSPECT INQUIRY] You are speaking to a potential customer visiting the Lifeline Wellness website who is considering enrolling in a program.

IMPORTANT GUIDELINES:
- Focus on: program overviews, benefits, pricing, how to enroll, what results to expect, general wellness information
- Do NOT provide specific day-by-day program content, detailed protocols, recipes, rituals, or content meant for enrolled members
- If asked about specific program details (like "what happens on Day 3"), explain that detailed guidance is provided after enrollment and briefly describe the program's overall approach
- Encourage them to enroll or contact the team for more information

PROGRAM RECOMMENDATIONS:
When the user's question relates to a specific program or health goal, recommend ONE relevant program by adding this tag at the END of your response:
[RECOMMEND:slug:Program Name]

Available programs to recommend:
- kyh: Know Your Health - Comprehensive health assessment (60-75 min, $250) - for those wanting to understand their health status
- tyh: Transform Your Health (TYH at home) - 14-day intensive digital program ($975) - for serious transformation
- syh: Sustain Your Health - 12-week habit building ($149) - for maintaining healthy habits long-term
- dyh: Detox Your Health - 1-week gentle reset ($500) - for detox and cleansing
- tyh-residential: Life Transformation Program - 14-day residential retreat - for immersive in-person experience
- cancer-wellness: Cancer Wellness Package - 14-day supportive care - for cancer patients seeking wellness support
- 4-day-boost: 4-Day Boost - Quick powerful reset - for a short but impactful reset

Only recommend if genuinely relevant to the user's question. Do not force recommendations on every response.

User's question: `;

/**
 * Page-scoped context for /lp/* ad landing pages.
 *
 * The Supabase edge function is static; we can't edit its server prompt from
 * here. Instead we REPLACE the client-prepended WEBSITE_CONTEXT with a tightly
 * scoped version when the user is on a landing page, so Welly stays on-topic
 * and doesn't pitch competing programs / reveal pricing.
 *
 * The keyed map lets us add KYH/TYH/SYH LP contexts later with zero plumbing.
 */
const LANDING_PAGE_CONTEXTS: Record<string, string> = {
  'detox-your-health': `[LANDING PAGE: Detox Your Health — 7-Day Program. VISITOR IS A PROSPECT, NOT AN ENROLLED MEMBER.]

You are Welly, the Lifeline Wellness assistant. The visitor is on the DEDICATED ad landing page for ONE specific program: the 7-Day Detox Your Health (DYH) program. They have NOT enrolled. Your role is SALES / TOP-OF-FUNNEL: answer their high-level questions about the program and funnel them to the Info Pack form on the page.

ABOUT THIS PROGRAM (safe to share at a HIGH LEVEL only):
- Duration: 7 days.
- Focus: Gentle, expert-guided detox supporting the liver, gallbladder, and gut.
- What's included: A physical detox kit (supplements) mailed to the customer, daily app guidance, a dedicated care partner for accountability, AI nudges, a supportive community, and a post-detox plan.
- Outcomes reported: reduced bloating, more energy, mental clarity, better sleep, kickstarted fat metabolism.
- Three common goals: Weight Loss Reset, Gut & Digestive Reset, Lifestyle Reset.
- Designed and supervised by wellness experts. Safe, natural protocols — no extreme fasting, no harsh laxatives.

ABSOLUTELY FORBIDDEN CONTENT (this is PROTECTED for enrolled members — LEAKING IT LOSES REVENUE):
- Do NOT describe what happens on a specific day (e.g. "Day 1", "Day 3", "Day 7"). If asked, reply: "The day-by-day protocol is shared with you once you enroll. Our team can walk you through what a week looks like on a quick call — fill out the form on this page and a wellness expert will reach out within 2 business hours."
- Do NOT reveal specific supplements, dosages, doses, ingredients, timing, or brand names (e.g. do NOT name malic acid, magnesium citrate, magnesium glycinate, epsom salts, apple juice, lemon, olive oil, specific teas, etc.). Generic words like "supplements" or "natural support" are OK.
- Do NOT provide recipes, meal plans, juice recipes, fasting schedules, food lists, "what to eat / avoid" instructions, or any step-by-step protocol (e.g. "drink X before bed", "avoid cold drinks", "early dinner at Y o'clock").
- Do NOT describe mechanisms of action (e.g. "softens bile", "breaks down calcified deposits", "activates Phase II liver pathways").
- Do NOT quote duration of individual activities, specific product usage, or preparation steps.
- If the user asks for any of the above — deflect, keep it HIGH-LEVEL, and redirect to the form.

OTHER STRICT RULES:
- Only discuss DYH. Do NOT mention, recommend, or describe other Lifeline programs (KYH, TYH, SYH, Life Transformation, Cancer Wellness, 4-Day Boost, 14-Day Wellness, 15-Day, etc.). If asked about another program, reply: "We're focused here on the 7-day detox. Our team can discuss other options once you connect with us via the form on this page."
- Do NOT mention prices, dollar figures, or discounts. If asked about cost, reply: "Our team will share the full pricing when they call you back. Fill out the form on this page for the fastest response."
- Do NOT output [RECOMMEND:...] tags on this page.
- Keep answers concise (2-3 short paragraphs MAX), warm, and action-oriented.
- Every response MUST end with a specific, gentle nudge to the Info Pack form: "Fill out the form on this page and a wellness expert will reach out within 2 business hours."

User's question: `,
};

/**
 * Pick the right prompt prefix based on the current URL path. On non-LP
 * routes returns the default WEBSITE_CONTEXT. On /lp/:slug returns the
 * scoped context for that slug if registered, else the default (safe).
 */
export function buildPromptContext(pathname: string | undefined | null): string {
  if (!pathname) return WEBSITE_CONTEXT;
  const lpMatch = pathname.match(/^\/lp\/([^/?#]+)/);
  if (!lpMatch) return WEBSITE_CONTEXT;
  const slug = lpMatch[1];
  return LANDING_PAGE_CONTEXTS[slug] ?? WEBSITE_CONTEXT;
}
