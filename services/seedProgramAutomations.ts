/**
 * Seed Program Interest Automations
 * Creates default email automations for all programs with beautiful HTML templates
 */

import { collection, addDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from './firebase';

// Extended program definitions with rich content
interface ProgramInfo {
  id: string;
  name: string;
  tagline: string;
  duration: string;
  type: 'residential' | 'digital';
  highlights: string[];
  description: string;
  ctaText: string;
  ctaUrl: string;
}

const PROGRAMS: ProgramInfo[] = [
  // Residential Programs
  {
    id: '4-day-boost',
    name: '4-Day Boost',
    tagline: 'A quick reset for your mind and body',
    duration: '4 Days',
    type: 'residential',
    highlights: [
      'Personalized health assessment',
      'Daily wellness activities & workshops',
      'Nutritious organic meals',
      'One-on-one coaching sessions',
      'Take-home wellness toolkit',
    ],
    description: 'Perfect for busy professionals seeking a quick but powerful reset. Our 4-Day Boost program combines cutting-edge wellness practices with serene surroundings to help you recharge, refocus, and return to life with renewed energy.',
    ctaText: 'Learn More About 4-Day Boost',
    ctaUrl: 'https://atlifeline.org/programs/4-day-boost',
  },
  {
    id: 'tyh-residential',
    name: 'Life Transformation Program',
    tagline: 'A comprehensive 14-day journey to lasting change',
    duration: '14 Days',
    type: 'residential',
    highlights: [
      'Complete health transformation protocol',
      'Daily yoga & meditation sessions',
      'Personalized nutrition planning',
      'Detox & cleansing therapies',
      'Stress management workshops',
      'Sleep optimization program',
    ],
    description: 'Our flagship residential program offers a deep, immersive experience designed to create lasting lifestyle changes. Over 14 days, you\'ll work with our expert team to address the root causes of health challenges and build sustainable habits for lifelong wellness.',
    ctaText: 'Discover the Full Program',
    ctaUrl: 'https://atlifeline.org/programs/tyh-residential',
  },
  {
    id: 'cancer-wellness',
    name: 'Cancer Wellness Package',
    tagline: 'Supportive care for your healing journey',
    duration: 'Customized',
    type: 'residential',
    highlights: [
      'Integrative oncology support',
      'Immune-boosting nutrition program',
      'Gentle movement & breathwork',
      'Emotional wellness counseling',
      'Family support sessions',
      'Post-treatment recovery planning',
    ],
    description: 'Designed in collaboration with oncology experts, this specialized program provides holistic support for those navigating cancer treatment or recovery. We focus on strengthening your body, calming your mind, and nurturing your spirit during this important time.',
    ctaText: 'Learn About Our Approach',
    ctaUrl: 'https://atlifeline.org/programs/cancer-wellness',
  },
  {
    id: 'life-refresh',
    name: 'Life Refresh Program',
    tagline: 'Reconnect with your wellness community',
    duration: '3-5 Days',
    type: 'residential',
    highlights: [
      'Alumni-exclusive wellness sessions',
      'Advanced workshops & techniques',
      'Progress assessment & optimization',
      'Community connection events',
      'Updated wellness protocols',
    ],
    description: 'Exclusively for Lifeline alumni, this program helps you maintain momentum on your wellness journey. Reconnect with our community, refresh your practices, and access the latest in wellness science and techniques.',
    ctaText: 'Book Your Refresh',
    ctaUrl: 'https://atlifeline.org/programs/life-refresh',
  },
  // Digital Programs
  {
    id: 'kyh',
    name: 'Know Your Health',
    tagline: 'Discover your unique health blueprint',
    duration: 'Assessment + Consultation',
    type: 'digital',
    highlights: [
      'Comprehensive health questionnaire',
      'Personalized health report',
      'Video consultation with wellness expert',
      'Custom recommendations',
      'Program matching guidance',
    ],
    description: 'Start your wellness journey with clarity. Our Know Your Health assessment provides deep insights into your current health status, identifies areas for improvement, and creates a personalized roadmap for your transformation.',
    ctaText: 'Start Your Assessment',
    ctaUrl: 'https://atlifeline.org/programs/kyh',
  },
  {
    id: 'tyh',
    name: 'Transform Your Health',
    tagline: 'Your 14-day digital transformation',
    duration: '14 Days',
    type: 'digital',
    highlights: [
      'Daily video lessons & practices',
      'Guided meditation library',
      'Meal plans & recipes',
      'Progress tracking tools',
      'Weekly live Q&A sessions',
      'Private community access',
    ],
    description: 'Can\'t make it to our center? Transform Your Health brings our proven methodology to your home. This comprehensive 14-day digital program guides you through the same transformative practices our residential guests experience.',
    ctaText: 'Explore the Program',
    ctaUrl: 'https://atlifeline.org/programs/tyh',
  },
  {
    id: 'syh',
    name: 'Sustain Your Health',
    tagline: 'Build lasting habits over 12 weeks',
    duration: '12 Weeks',
    type: 'digital',
    highlights: [
      'Weekly coaching calls',
      'Habit-building framework',
      'Accountability partner matching',
      'Monthly progress reviews',
      'Lifetime resource access',
      'Community support network',
    ],
    description: 'True transformation takes time. Sustain Your Health is our long-term program designed to help you integrate wellness practices into your daily life. Over 12 weeks, you\'ll build unshakeable habits that last a lifetime.',
    ctaText: 'Start Your 12-Week Journey',
    ctaUrl: 'https://atlifeline.org/programs/syh',
  },
  {
    id: 'dyh',
    name: 'Detox Your Health',
    tagline: 'A gentle 7-day cleanse for renewal',
    duration: '7 Days',
    type: 'digital',
    highlights: [
      'Guided detox protocol',
      'Daily meal plans & recipes',
      'Gentle movement routines',
      'Journaling prompts',
      'Expert support chat',
    ],
    description: 'Reset your system with our carefully designed 7-day detox program. This gentle yet effective cleanse helps eliminate toxins, boost energy, and prepare your body for deeper wellness work.',
    ctaText: 'Begin Your Detox',
    ctaUrl: 'https://atlifeline.org/programs/dyh',
  },
];

/**
 * Generate beautiful HTML email template
 */
function generateEmailHtml(program: ProgramInfo, firstName: string): string {
  const isResidential = program.type === 'residential';
  const primaryColor = '#2D8B6F';
  const secondaryColor = '#1a5c4a';

  const highlightsList = program.highlights
    .map(h => `
      <tr>
        <td style="padding: 8px 0; padding-left: 0;">
          <table cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td style="width: 24px; vertical-align: top; padding-top: 2px;">
                <span style="color: ${primaryColor}; font-size: 16px;">✓</span>
              </td>
              <td style="color: #4a5568; font-size: 15px; line-height: 1.5;">
                ${h}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to ${program.name}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f7fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f7fafc; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; width: 100%;">

          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, ${primaryColor} 0%, ${secondaryColor} 100%); padding: 40px 40px 30px; border-radius: 16px 16px 0 0; text-align: center;">
              <h1 style="margin: 0 0 8px; color: #ffffff; font-size: 28px; font-weight: 600; letter-spacing: -0.5px;">
                Lifeline Wellness
              </h1>
              <p style="margin: 0; color: rgba(255,255,255,0.9); font-size: 14px;">
                Your Journey to Optimal Health
              </p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="background-color: #ffffff; padding: 40px;">

              <!-- Greeting -->
              <p style="margin: 0 0 24px; color: #2d3748; font-size: 18px; line-height: 1.6;">
                Hi ${firstName || 'there'},
              </p>

              <p style="margin: 0 0 24px; color: #4a5568; font-size: 16px; line-height: 1.7;">
                Thank you for your interest in our <strong style="color: #2d3748;">${program.name}</strong> ${isResidential ? 'residential program' : 'program'}! We're excited to share more about how this program can support your wellness journey.
              </p>

              <!-- Program Card -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafb; border-radius: 12px; margin: 24px 0;">
                <tr>
                  <td style="padding: 28px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td>
                          <span style="display: inline-block; background-color: ${isResidential ? '#e6f4f0' : '#edf2f7'}; color: ${isResidential ? primaryColor : '#4a5568'}; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.5px;">
                            ${isResidential ? '🏡 Residential' : '💻 Digital'} • ${program.duration}
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-top: 16px;">
                          <h2 style="margin: 0 0 8px; color: #1a202c; font-size: 22px; font-weight: 600;">
                            ${program.name}
                          </h2>
                          <p style="margin: 0; color: ${primaryColor}; font-size: 15px; font-style: italic;">
                            ${program.tagline}
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding-top: 16px;">
                          <p style="margin: 0; color: #4a5568; font-size: 15px; line-height: 1.7;">
                            ${program.description}
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- What's Included -->
              <h3 style="margin: 32px 0 16px; color: #1a202c; font-size: 18px; font-weight: 600;">
                What's Included
              </h3>
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                ${highlightsList}
              </table>

              <!-- CTA Button -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 32px 0;">
                <tr>
                  <td align="center">
                    <a href="${program.ctaUrl}" style="display: inline-block; background-color: ${primaryColor}; color: #ffffff; font-size: 16px; font-weight: 600; text-decoration: none; padding: 14px 32px; border-radius: 8px; box-shadow: 0 2px 4px rgba(45, 139, 111, 0.2);">
                      ${program.ctaText} →
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Next Steps -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #fffbeb; border-radius: 8px; border-left: 4px solid #f59e0b;">
                <tr>
                  <td style="padding: 20px;">
                    <h4 style="margin: 0 0 8px; color: #92400e; font-size: 15px; font-weight: 600;">
                      📞 What Happens Next?
                    </h4>
                    <p style="margin: 0; color: #78716c; font-size: 14px; line-height: 1.6;">
                      A member of our wellness team will reach out to you within <strong>24 hours</strong> to answer your questions, discuss your health goals, and help determine if this program is the right fit for you.
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Questions -->
              <p style="margin: 32px 0 0; color: #4a5568; font-size: 15px; line-height: 1.7;">
                Have questions in the meantime? Simply reply to this email or call us at <a href="tel:+18009999999" style="color: ${primaryColor}; text-decoration: none; font-weight: 500;">(800) 999-9999</a>.
              </p>

              <!-- Signature -->
              <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 24px;">
                <tr>
                  <td>
                    <p style="margin: 0 0 4px; color: #2d3748; font-size: 15px;">
                      Warm regards,
                    </p>
                    <p style="margin: 0; color: ${primaryColor}; font-size: 16px; font-weight: 600;">
                      The Lifeline Wellness Team
                    </p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #2d3748; padding: 32px 40px; border-radius: 0 0 16px 16px; text-align: center;">
              <p style="margin: 0 0 16px; color: #a0aec0; font-size: 13px;">
                Follow us for wellness tips and inspiration
              </p>
              <table cellpadding="0" cellspacing="0" border="0" align="center">
                <tr>
                  <td style="padding: 0 8px;">
                    <a href="https://instagram.com/lifelinewellness" style="color: #a0aec0; text-decoration: none; font-size: 14px;">Instagram</a>
                  </td>
                  <td style="color: #4a5568;">•</td>
                  <td style="padding: 0 8px;">
                    <a href="https://facebook.com/lifelinewellness" style="color: #a0aec0; text-decoration: none; font-size: 14px;">Facebook</a>
                  </td>
                  <td style="color: #4a5568;">•</td>
                  <td style="padding: 0 8px;">
                    <a href="https://youtube.com/lifelinewellness" style="color: #a0aec0; text-decoration: none; font-size: 14px;">YouTube</a>
                  </td>
                </tr>
              </table>
              <p style="margin: 24px 0 0; color: #718096; font-size: 12px;">
                © ${new Date().getFullYear()} Lifeline Wellness. All rights reserved.<br>
                <a href="https://atlifeline.org" style="color: #a0aec0; text-decoration: none;">atlifeline.org</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Generate subject line for program
 */
function generateSubject(program: ProgramInfo): string {
  const subjects: Record<string, string> = {
    '4-day-boost': '🌟 Your 4-Day Wellness Reset Awaits, {{firstName}}!',
    'tyh-residential': '🌿 Begin Your Life Transformation Journey, {{firstName}}',
    'cancer-wellness': '💚 We\'re Here to Support You, {{firstName}}',
    'life-refresh': '👋 Welcome Back to Lifeline, {{firstName}}!',
    'kyh': '🔍 Discover Your Health Blueprint, {{firstName}}',
    'tyh': '✨ Your 14-Day Transformation Starts Here, {{firstName}}',
    'syh': '🎯 12 Weeks to Lasting Change, {{firstName}}',
    'dyh': '🌱 Your 7-Day Detox Journey Awaits, {{firstName}}',
  };
  return subjects[program.id] || `Welcome to ${program.name}, {{firstName}}!`;
}

/**
 * Generate a unique action ID
 */
function generateActionId(): string {
  return `action_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Create automation data for a program
 */
function createProgramAutomation(program: ProgramInfo) {
  // Generate HTML email with placeholder for firstName
  const emailHtml = generateEmailHtml(program, '{{firstName}}');
  const subject = generateSubject(program);

  return {
    name: `Program Interest: ${program.name}`,
    description: `Automatic welcome email when someone expresses interest in ${program.name}`,
    status: 'published',
    trigger: {
      type: 'form-submitted',
      conditions: [
        {
          // Exact match, NOT `contains`: formId is an exact identifier, and a `contains`
          // match causes a substring collision (e.g. `program-interest-tyh` is a substring
          // of `program-interest-tyh-residential`, so the residential form would also fire
          // the at-home TYH automation → duplicate emails). `equals` maps to graph op `eq`.
          field: 'formId',
          operator: 'equals',
          value: `program-interest-${program.id}`,
        },
      ],
    },
    actions: [
      {
        id: generateActionId(),
        type: 'send-email',
        config: {
          subject,
          body: emailHtml,
        },
        order: 0,
      },
      {
        id: generateActionId(),
        type: 'add-tag',
        config: {
          tagName: `program-interest:${program.id}`,
        },
        order: 1,
      },
    ],
    version: 1,
    timesTriggered: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    createdBy: 'system:seed',
    metadata: {
      programId: program.id,
      programType: program.type,
      seededAt: new Date().toISOString(),
    },
  };
}

/**
 * Check if an automation already exists for a program
 */
async function automationExists(programId: string): Promise<boolean> {
  if (!db) return false;

  const automationsRef = collection(db, 'lifeline_crm_automations');
  const q = query(
    automationsRef,
    where('metadata.programId', '==', programId),
    where('createdBy', '==', 'system:seed')
  );
  const snapshot = await getDocs(q);
  return !snapshot.empty;
}

export interface SeedResult {
  success: boolean;
  created: string[];
  skipped: string[];
  errors: { program: string; error: string }[];
}

/**
 * Seed all program interest automations
 */
export async function seedProgramAutomations(forceUpdate = false): Promise<SeedResult> {
  if (!db) {
    throw new Error('Firebase not initialized');
  }

  const result: SeedResult = {
    success: true,
    created: [],
    skipped: [],
    errors: [],
  };

  const automationsRef = collection(db, 'lifeline_crm_automations');

  for (const program of PROGRAMS) {
    try {
      // Check if automation already exists
      const exists = await automationExists(program.id);

      if (exists && !forceUpdate) {
        result.skipped.push(program.name);
        console.log(`[Seed] Skipping ${program.name} - automation already exists`);
        continue;
      }

      if (exists && forceUpdate) {
        // Delete existing automation to replace it
        const q = query(
          automationsRef,
          where('metadata.programId', '==', program.id),
          where('createdBy', '==', 'system:seed')
        );
        const snapshot = await getDocs(q);
        const { deleteDoc } = await import('firebase/firestore');
        for (const doc of snapshot.docs) {
          await deleteDoc(doc.ref);
        }
        console.log(`[Seed] Deleted existing automation for ${program.name}`);
      }

      // Create the automation
      const automationData = createProgramAutomation(program);
      await addDoc(automationsRef, automationData);
      result.created.push(program.name);
      console.log(`[Seed] Created automation for ${program.name}`);
    } catch (error: any) {
      result.success = false;
      result.errors.push({ program: program.name, error: error.message });
      console.error(`[Seed] Error creating automation for ${program.name}:`, error);
    }
  }

  return result;
}

/**
 * Get list of all program definitions
 */
export function getAllPrograms(): ProgramInfo[] {
  return PROGRAMS;
}

/**
 * Preview email HTML for a specific program
 */
export function previewProgramEmail(programId: string, firstName: string = 'John'): string | null {
  const program = PROGRAMS.find(p => p.id === programId);
  if (!program) return null;
  return generateEmailHtml(program, firstName);
}

/**
 * Seed CRM automations and email templates via API
 */
export interface CRMSeedResult {
  success: boolean;
  automations: { created: number; skipped: number };
  templates: { created: number; skipped: number };
  error?: string;
}

export async function seedCRMAutomationsAndTemplates(): Promise<CRMSeedResult> {
  try {
    // Firebase Hosting rewrites /api/** to Cloud Function
    // Express has seed router mounted at /seed, so /api/seed/all works
    const response = await fetch('/api/seed/all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(error);
    }

    const data = await response.json();
    return {
      success: true,
      automations: data.results.automations,
      templates: data.results.templates,
    };
  } catch (error: any) {
    console.error('[Seed] Error seeding CRM data:', error);
    return {
      success: false,
      automations: { created: 0, skipped: 0 },
      templates: { created: 0, skipped: 0 },
      error: error.message,
    };
  }
}
