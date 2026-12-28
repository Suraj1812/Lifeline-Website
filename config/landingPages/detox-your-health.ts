/**
 * DYH — "Detox Your Health" 7-Day Program Landing Page config.
 *
 * Content copy is taken VERBATIM from Shivani's marketing doc
 * (per Aditya instruction: use marketing copy as-is). FAQ answers
 * weave in BOFU keywords from the Google Ads keyword research
 * (liver detox, gallbladder cleanse, body cleanse, 7-day detox,
 *  women's detox, body cleansing spa, gut reset, detoxification program).
 *
 * Keyword variants swap H1/subhead/metaTitle/metaDescription/faqOrder
 * via the ?kw= URL param. See config/landingPages/types.ts for shape.
 */

import { CAMPAIGN_SOURCE_BY_SLUG } from '../../constants/landingPages';
import type { LandingPageEntry } from './types';

const SLUG = 'detox-your-health';

export const dyhLandingPage: LandingPageEntry = {
  config: {
    slug: SLUG,
    programSlug: 'dyh',
    requiresShipping: true,
    leadSource: 'landing-page-ads',
    campaignSource: CAMPAIGN_SOURCE_BY_SLUG[SLUG],
    disableExitIntent: true,
    keywordEcho: true,

    hero: {
      // "2A" gallery layout (lead-capture / call-close): square image gallery
      // on the left, eyebrow + H1 + subhead + rating + lead form on the right.
      layout: 'gallery',
      eyebrow: 'At-Home · Nature-Based · 7-Day Programme',
      h1: 'Detox Your Body in Just 7 Days',
      subhead: 'An at-home 7-day reset — cleanse your liver, reset your gut, and boost your energy with a kit, app, and your own coach.',
      priceNote: 'Programs start at $600 for two — your coach confirms your offer on the call.',
      securityBadge: true,
      payNow: true,
      bullets: [
        '7-Day structured detox program',
        'Gallbladder, Liver & gut cleanse',
        'Daily guided support',
        'Works for weight loss, mental clarity & energy boost',
      ],
      imageUrl: '/landing/dyh-kit.jpg',
      imageAlt: 'The Lifeline 7-Day Detox Kit — magnesium, AMLA fruit powder, organic castor oil, L-Malic acid, herbal teas and vegetable broth, delivered to your door.',
      // Square gallery. #1 = the real kit photo. (More real shots — app screen,
      // food/lifestyle, care-partner call — to be added by Aditya.)
      gallery: [
        {
          // Slide #1 = baked "cover" infographic (headline + benefits + woman + kit
          // all designed in) — Maharishi-style. No HTML callouts (text is baked).
          imageUrl: '/landing/dyh-cover.jpg',
          imageAlt: 'Lifeline 7-Day Detox — a gentle reset for less bloating, more energy, mental clarity and natural balance, with the full kit included.',
        },
        {
          imageUrl: '/landing/dyh-kit.jpg',
          imageAlt: 'The Lifeline 7-Day Detox Kit — magnesium, AMLA fruit powder, organic castor oil, L-Malic acid, herbal teas and vegetable broth, delivered to your door.',
          // In-image infographic — maps the products.
          callouts: [
            { label: 'AMLA Fruit Powder', sub: 'natural vitamin C', top: '12%', side: 'left' },
            { label: 'Magnesium Chloride', sub: 'calms & supports the cleanse', top: '45%', side: 'left' },
            { label: 'Herbal teas & broth', sub: 'gentle daily support', top: '82%', side: 'left' },
            { label: 'Organic Castor Oil', sub: 'gentle internal cleanse', top: '29%', side: 'right' },
            { label: 'L-Malic Acid', sub: 'daily GBL prep', top: '63%', side: 'right' },
          ],
        },
        {
          imageUrl: '/landing/dyh-call.jpg',
          imageAlt: 'A Lifeline care-partner catch-up call — real participants and their care partner checking in together during the 7-day program.',
          // In-image infographic — maps the people & support (only Ramon named; his
          // name is already on-screen. Others stay generic — no invented names).
          callouts: [
            { label: 'Real cohort, real people', top: '15%', side: 'left' },
            { label: 'Ramon — Your Care Partner', top: '14%', side: 'right' },
            { label: 'Daily catch-ups · all 7 days', top: '84%', side: 'left' },
          ],
        },
        {
          imageUrl: '/landing/dyh-app.jpg',
          imageAlt: 'The Lifeline app — your day-by-day 7-day plan with daily tasks, check-ins, and guided video.',
          // In-image infographic — maps the app experience.
          callouts: [
            { label: 'Your 7-day plan', sub: 'one day at a time', top: '20%', side: 'left' },
            { label: 'Daily video guidance', top: '25%', side: 'right' },
            { label: 'Just check off your tasks', top: '67%', side: 'right' },
          ],
        },
      ],
      // icon = lucide icon name (rendered as a clean line-icon in a green circle).
      badges: [
        { icon: 'Award', label: '20+ Years of Experience' },
        { icon: 'MessageCircle', label: 'Daily Catch-ups' },
        { icon: 'Leaf', label: 'Natural & Safe' },
      ],
      galleryCaption: 'The kit · the app · daily plan · real results — tap to view',
      primaryCtaLabel: 'Start 7-Day Detox Now',
      secondaryCtaLabel: 'View Program Details',
      priceLabel: 'Limited-time offer',
      // Gallery layout shows NO price in the hero (lead-first); the value-stack
      // mid-page carries price. priceDisplay is ignored by the gallery layout.
      priceDisplay: 'hidden',
      goalField: {
        // `label` is the screen-reader-only accessible name; the visible prompt
        // now lives INSIDE the box as the placeholder (no separate label line).
        label: 'Briefly describe your health challenge',
        placeholder:
          'Briefly describe your health challenge — the more we understand your situation, the better we can support you.',
        required: true,
      },
      // Optional post-submit step: after the lead is captured, let them pick a
      // preferred callback time (shown to the rep on LP-Conversions). DYH only.
      callbackPreference: {
        enabled: true,
        heading: 'Pick a good time for your free call',
        subheading: 'Choose when you’d like your Detox Coach to call. Times are shown in your local time zone — and you can skip this if any time works.',
      },
      contactBar: {
        phone: '309-289-2150',
        phoneHref: '+13092892150',
        email: 'Contact@atlifeline.org',
      },
    },

    trustBar: {
      items: [
        { value: '6,000+', label: 'individuals trusted', ariaLabel: 'more than six thousand individuals trusted us' },
        { value: '20+ Yrs', label: 'of experience' },
        { value: 'Expert', label: 'guided program' },
        { value: 'Safe', label: 'natural methods' },
      ],
      rating: { value: 4.8, outOf: 5, label: '4.8 out of 5 average rating' },
    },

    painSolution: {
      eyebrow: 'This is for you if',
      headline: 'Why You Still Feel Bloated, Tired, or Stuck',
      subline: 'You’ve tried diets. Detox plans. Supplements. But nothing lasts.',
      variant: 'numbered',
      painItems: [
        { text: 'Feeling bloated & low energy?' },
        { text: 'Tried detox plans that didn’t work?' },
        { text: 'Struggling with weight loss?' },
        { text: 'Poor digestion & gut issues?' },
      ],
      solutionHeadline: 'Not Another Detox Trend — A System That Actually Works',
      solutionPoints: [
        { text: 'Structured system, not random detox tips' },
        { text: 'Guided daily plan, no confusion' },
        { text: 'Holistic body cleanse approach' },
      ],
      ctaLabel: 'Start My Detox',
    },

    whyThisWorks: {
      headline: 'Why This Works',
      ours: {
        title: 'Lifeline 7-Day Detox',
        rows: [
          'Guided daily by a real care partner',
          'Gentle, natural & food-based',
          'Whole-body reset — liver, gut & gallbladder',
          'A plan to sustain it beyond Day 7',
        ],
      },
      theirs: {
        title: 'Crash Diets / Juice Cleanses',
        rows: [
          'You’re on your own',
          'Extreme & hard to stick to',
          'Just liquids — leaves you drained',
          'Weight comes right back',
        ],
      },
    },

    whatChanges: {
      eyebrow: 'What to expect',
      headline: 'What Changes in Just 7 Days (Yes, You’ll Feel It)',
      items: [
        { title: 'Fat metabolism boost', icon: 'Flame' },
        { title: 'Liver detox support', icon: 'Leaf' },
        { title: 'Reduced bloating & acid reflux', icon: 'Wind' },
        { title: 'Increased energy', icon: 'Zap' },
        { title: 'Mental clarity', icon: 'Brain' },
        { title: 'Better sleep', icon: 'Moon' },
      ],
    },

    howItWorks: {
      eyebrow: 'How it works',
      headline: 'No Guesswork. No Confusion. Just Follow the System.',
      features: [
        { title: 'Detox Kit Delivered to Your Door', description: 'Supports liver, gut & cleansing process.', icon: 'Package' },
        { title: 'Step-by-Step App Guidance', description: 'Daily protocols, recipes, tracking.', icon: 'Smartphone' },
        { title: 'Care Partner', description: 'Personal guidance + accountability.', icon: 'Users' },
        { title: 'AI Support + Nudges', description: 'Stay consistent without effort.', icon: 'Sparkles' },
        { title: 'Wellness Community', description: 'Stay motivated with others & participate in wellness workshops.', icon: 'Heart' },
        { title: 'Post-Detox Plan', description: 'So results don’t disappear.', icon: 'TrendingUp' },
      ],
    },

    choosePath: {
      eyebrow: 'Your detox, your way',
      headline: 'Choose Your Goal',
      paths: [
        {
          id: 'weight-loss-reset',
          title: 'Weight Loss Reset',
          description: 'Kickstart fat metabolism and shed water weight.',
          bullets: ['Kickstart fat metabolism', 'Reduce bloating & water retention'],
          icon: 'Scale',
          ctaLabel: 'Choose This Path',
        },
        {
          id: 'gut-digestive-reset',
          title: 'Gut & Digestive Reset',
          description: 'Reset digestion and end daily discomfort.',
          bullets: ['Improve digestion', 'Reduce acidity & discomfort'],
          icon: 'Smile',
          ctaLabel: 'Choose This Path',
        },
        {
          id: 'lifestyle-reset',
          title: 'Lifestyle Reset',
          description: 'Break unhealthy patterns and restore balance.',
          bullets: ['Break unhealthy patterns', 'Restore balance'],
          icon: 'Sunrise',
          ctaLabel: 'Choose This Path',
        },
      ],
    },

    fourSteps: {
      eyebrow: 'Simple start',
      headline: 'From Signup to Results in 4 Simple Steps',
      steps: [
        { number: 1, title: 'Sign Up Free', icon: 'UserPlus' },
        { number: 2, title: 'A Detox Coach Calls You', icon: 'Phone' },
        { number: 3, title: 'Your Kit Ships to Your Door', icon: 'Package' },
        { number: 4, title: 'Follow Your Plan — Results in 7 Days', icon: 'Sparkles' },
      ],
    },

    testimonials: {
      eyebrow: 'Real voices from the program',
      headline: 'Don’t Just Take Our Word for It — See What Others Experienced',
      // Text items kept as the rollback fallback — flip useVideoTestimonials:false
      // to re-surface these if the video path breaks in production.
      items: [
        {
          id: 'placeholder-1',
          quote: 'I felt lighter and more energetic by day 7 — without ever feeling deprived.',
          attribution: 'Verified participant',
          subAttribution: 'Day 7 of DYH',
          result: 'More energy • Less bloating',
        },
        {
          id: 'placeholder-2',
          quote: 'My bloating is gone and I sleep through the night again.',
          attribution: 'Verified participant',
          subAttribution: 'Day 7 of DYH',
          result: 'Gut reset • Better sleep',
        },
        {
          id: 'placeholder-3',
          quote: 'The app made it effortless — I always knew exactly what to do next.',
          attribution: 'Verified participant',
          subAttribution: 'Day 7 of DYH',
          result: 'Mental clarity',
        },
      ],
      useVideoTestimonials: true,
      videoItems: [
        {
          id: 'dyh-v1',
          videoMp4Url: '/testimonials/dyh-v1.mp4',
          videoWebmUrl: '/testimonials/dyh-v1.webm',
          posterUrl: '/testimonials/dyh-v1.jpg',
          posterAlt: 'Viveka Mansata, 7-day DYH participant',
          name: 'Viveka Mansata',
          role: '7-day DYH participant',
          summary: 'Shares what the 7-day reset felt like day by day and what changed in how she felt after.',
          aspectRatio: 'portrait',
          durationSeconds: 47,
        },
        {
          id: 'dyh-v2',
          videoMp4Url: '/testimonials/dyh-v2.mp4',
          videoWebmUrl: '/testimonials/dyh-v2.webm',
          posterUrl: '/testimonials/dyh-v2.jpg',
          posterAlt: 'Ramon Irizarry, Lifeline Wellness Institute',
          name: 'Ramon Irizarry',
          role: 'Lifeline care partner · Program director',
          summary: 'Walks through the science behind the 7-day protocol and what to expect during the program.',
          aspectRatio: 'video',
          durationSeconds: 90,
        },
        {
          id: 'dyh-v3',
          videoMp4Url: '/testimonials/dyh-v3.mp4',
          videoWebmUrl: '/testimonials/dyh-v3.webm',
          posterUrl: '/testimonials/dyh-v3.jpg',
          posterAlt: 'Jamie and his wife, DYH participants',
          name: 'Jamie & his wife',
          role: 'DYH participants · Husband & wife',
          summary: 'A couple describes going through the program together and the changes they noticed by day 7.',
          aspectRatio: 'portrait',
          durationSeconds: 60,
        },
        {
          id: 'dyh-v4',
          videoMp4Url: '/testimonials/dyh-v4.mp4',
          videoWebmUrl: '/testimonials/dyh-v4.webm',
          posterUrl: '/testimonials/dyh-v4.jpg',
          posterAlt: 'Ram Ramanan, Lifeline program participant',
          name: 'Ram Ramanan',
          role: 'Lifeline program participant',
          summary: 'Shares his experience with the program and what he observed during the daily check-ins.',
          aspectRatio: 'video',
          durationSeconds: 90,
        },
      ],
      microDisclaimer:
        '*Real participants. Individual experiences shared with consent. Results may vary and testimonials are not typical.',
    },

    // Rev 2 / Shivani: pricing is hidden from the LP ("no payment prompting on page").
    // These numbers remain for (a) future LP reversal and (b) cohort countdown data contract
    // (CohortCountdownBlock reads `offerEndsAt` / cohort schedule via /api/landing/next-cohort,
    // not from this struct). DO NOT delete — framework reusability + Stripe fallback.
    offer: {
      // $1,800 → $600 is the SINGLE price anchor across the page (matches the
      // value-stack total). The cohort block renders originalPriceCents struck →
      // offerPriceCents. Keep these two in sync with valueTable totals.
      originalPriceCents: 180000,
      offerPriceCents: 60000,
      currency: 'USD',
      promoLine: '2 People Can Join for the Price of 1',
      stripePriceId: undefined,
      stripeCouponCode: undefined,
    },

    // Cohort countdown shows the offer (price-soft happens in the hero; the actual
    // $600 + 2-for-1 lands here, near the closing CTA, after value is built).
    // CTA scrolls to the hero lead form (call-close funnel — never on-page checkout).
    cohort: {
      showOffer: true,
      ctaLabel: 'Claim My Spot',
    },

    specs: {
      items: [
        { icon: 'Leaf', label: 'Guided by', value: 'Experts + 1:1 consult' },
        { icon: 'Clock', label: 'Daily time', value: '20–30 minutes' },
        { icon: 'CalendarDays', label: 'Duration', value: '7 Days' },
        { icon: 'Sparkles', label: 'Difficulty', value: 'Beginner friendly' },
        { icon: 'Smartphone', label: 'Format', value: 'App + guidance + kit' },
      ],
    },

    // Full day-by-day timeline (replaces the whatChanges grid for DYH). Copy is
    // taken from the marketing doc verbatim. Add `video` once the preview clip URL
    // + poster are provided.
    timeline: {
      eyebrow: 'What changes, day by day',
      headline: 'What Changes in Just 7 Days (Yes, You’ll Feel It)',
      subline: 'A guided, phase-by-phase reset — here’s what most participants notice along the way.',
      phases: [
        {
          dayRange: 'Days 1–2',
          title: 'Prepare & Restore',
          body: 'The journey begins by reducing the burden on your digestive system and introducing nourishing, plant-based foods and wellness rituals.',
          experiencesLabel: 'What your body experiences',
          experiences: [
            'Improved hydration',
            'Reduced digestive stress',
            'Less bloating and heaviness',
            'Support for healthy bowel function',
            'Early improvements in energy and mental clarity',
          ],
          note: 'As your body shifts away from processing heavy, inflammatory foods, more energy becomes available for repair, recovery, and restoration.',
        },
        {
          dayRange: 'Days 3–4',
          title: 'Digestive & Intestinal Reset',
          body: 'This phase focuses on supporting the digestive tract and helping the body release accumulated waste through guided cleansing practices.',
          experiencesLabel: 'What your body experiences',
          experiences: [
            'Feels lighter',
            'Reduced abdominal discomfort',
            'Improved regularity',
            'Less puffiness and water retention',
            'Greater comfort after meals',
          ],
          note: 'Many participants describe this phase as the point where they begin to notice a significant shift in how their body feels.',
        },
        {
          dayRange: 'Days 4–7',
          title: 'Deep Cellular Nourishment & Cleansing Support',
          body: 'During this phase, the body receives concentrated nourishment while the digestive system gets a chance to rest. Specialized protocols support the body’s major cleansing and filtration systems — liver, gallbladder, digestive tract, kidneys, and lymphatic system.',
          experiencesLabel: 'What your body experiences',
          experiences: [
            'Increased energy',
            'Greater mental clarity',
            'Reduced bloating',
            'Better digestion',
            'Improved sleep quality',
            'A lighter, cleaner feeling throughout the body',
            'Enhanced overall wellbeing',
          ],
          note: 'This phase is often described as a “reset” that helps participants reconnect with how good their body is meant to feel.',
        },
        {
          dayRange: 'Day 7 & beyond',
          title: 'Complete the Journey Strong',
          body: 'The final day continues the cleansing and restoration process while preparing your body to transition back to regular eating. The end of the detox isn’t the end of the journey — from Day 8 you’ll gradually reintroduce light, nourishing foods while applying the habits and routines you’ve learned.',
          experiencesLabel: 'What you take forward',
          experiences: [
            'Better eating habits',
            'Increased awareness of your body’s needs',
            'More consistent energy',
            'Improved digestive health',
            'Practical wellness rituals that fit everyday life',
            'A renewed sense of control over your health',
          ],
          note: 'The goal isn’t simply to complete a detox — it’s to create the foundation for lasting wellbeing.',
        },
      ],
      // Real Lifeline program walkthrough (hosted on Firebase Storage).
      // Poster uses the real cover so the section looks final at rest; the
      // video only loads/plays on click (preload="none" → zero page-load cost).
      video: {
        posterUrl: '/landing/dyh-video-poster.jpg',
        posterAlt: 'Ramon from Lifeline explains the 7-Day Detox program',
        mp4Url: 'https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/landing%2Fwhat_is_dyh_v1%20(1080p).mp4?alt=media&token=348e6b94-0a6d-4382-b455-3b4ff9a17554',
        label: 'What is Detox Your Health? A quick look at how your 7 days work.',
        orientation: 'portrait',
      },
    },

    valueTable: {
      eyebrow: 'Limited-period offer',
      headline: 'Everything You Get for $600',
      subline: 'You pay for the kit and your guided program — everything else is included free. One enrollment covers two people.',
      rows: [
        { item: '7-Day Liver, Gallbladder & Gut Cleanse Kit', subtext: 'Shipped to your door', realValue: '', youPay: '$150' },
        { item: 'Guided Program + Daily Care Partner', subtext: 'Daily catch-ups, check-ins & updates with your care partner — all 7 days', realValue: '', youPay: '$450' },
        { item: '1:1 Consultation & Health Assessment', subtext: 'Personalized pre-detox review', realValue: '$150', youPay: 'Free' },
        { item: 'App · AI Diet Maker · Recipe Library', subtext: 'Daily cue cards, progress tracking, personalized meal planning', realValue: '$250', youPay: 'Free' },
        { item: '7-Day Post-Detox Plan', subtext: 'Your roadmap to keep the results beyond Day 7', realValue: '$100', youPay: 'Free' },
        { item: 'Bring one person free (1+1)', subtext: 'Doubles everything above for a partner', realValue: '$700', youPay: 'Free' },
      ],
      totalValueText: '$1,800',
      youPayText: '$600',
      savingsText: 'Save $1,200',
      footnote: 'Your Detox Coach confirms your personalized offer on your call — no payment needed to get started.',
      ctaLabel: 'Start My Detox',
    },

    consultCta: {
      eyebrow: 'Not sure yet?',
      headline: 'Not Sure Where to Start?',
      body: 'Talk to a Lifeline wellness expert. Get guidance based on your goals and which path is right for you — no pressure, no payment required.',
      ctaLabel: 'Talk to a Detox Coach',
      imageUrl: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1000&q=80',
      imageAlt: 'A calming space to talk through your 7-day detox with a Lifeline wellness expert.',
    },

    // Care team — real Lifeline people + photos in public/landing/. Bios omitted
    // for now (member.bio is optional); add later by dropping a `bio` line.
    careTeam: {
      eyebrow: 'Meet your team',
      headline: 'Real People Guiding You — Every Day',
      subline: 'You’re never doing this alone. A dedicated care partner and coaching team check in with you daily through your 7 days.',
      members: [
        {
          name: 'Ramon Irizarry',
          title: 'Director',
          imageUrl: '/landing/dyh-team-ramon.jpg',
          imageAlt: 'Ramon Irizarry, Director at Lifeline',
        },
        {
          name: 'Miguelina Heavener',
          title: 'Care Partner',
          imageUrl: '/landing/dyh-team-miguelina.jpg',
          imageAlt: 'Miguelina Heavener, Care Partner at Lifeline',
        },
        {
          name: 'Rajesh',
          title: 'Care Partner',
          imageUrl: '/landing/dyh-team-rajesh.jpg',
          imageAlt: 'Rajesh, Care Partner at Lifeline',
        },
      ],
    },

    // About section — real Lifeline facility/team photos in public/landing/.
    about: {
      eyebrow: 'About Lifeline Wellness Institute',
      headline: 'A Real Institute, Not Just an App',
      body: [
        'Lifeline Wellness Institute has guided thousands of people through structured, nature-based detox and wellness programs — backed by a real care team, a real facility, and 20+ years of combined experience.',
        'Your 7-day reset is delivered at home with a kit, the Lifeline app, and daily human support — the same standards we hold at our wellness center.',
      ],
      stats: [
        { value: '6,000+', label: 'People guided' },
        { value: '20+ yrs', label: 'Experience' },
        { value: '4.8★', label: 'Avg rating' },
      ],
      images: [
        { url: '/landing/dyh-about-1.jpg', alt: 'Lifeline Wellness Institute' },
        { url: '/landing/dyh-about-2.jpg', alt: 'Inside Lifeline Wellness Institute' },
        { url: '/landing/dyh-about-3.jpg', alt: 'The Lifeline team and facility' },
      ],
    },

    finalCta: {
      eyebrow: 'Your reset starts now',
      headline: 'Your Body Is Already Asking for This Reset.',
      subline: 'The question is — will you listen? No more just any random detox plan. Start a guided system that works.',
      // Rev 2 / C-5: lead-only page; CTA copy must not imply payment commitment.
      ctaLabel: 'Start My 7-Day Reset',
    },

    faq: {
      eyebrow: 'Got questions?',
      headline: 'We’ve Got You Covered',
      items: [
        {
          id: 'is-it-safe',
          question: 'Is this 7-day detox program safe?',
          answer:
            'Yes. Our detoxification program is designed and supervised by wellness experts and follows safe, natural protocols. The liver & gut cleanse uses food-based and gentle-supplement support — not harsh laxatives or crash diets. We recommend consulting your physician if you are pregnant, nursing, or on medication.',
        },
        {
          id: 'will-i-lose-weight',
          question: 'Will I lose weight on this body cleanse?',
          answer:
            'Most participants see a noticeable drop in bloating and water retention within the first 3 days and continue to see gradual fat-metabolism gains through day 7. This is a detox cleanse program that supports weight loss — not a crash diet. Results vary based on starting point and adherence.',
        },
        {
          id: 'what-do-i-eat',
          question: 'What do I eat during the 7-day detox?',
          answer:
            'You follow a simple, anti-inflammatory menu of whole foods — leafy greens, light proteins, healing broths, hydrating teas, and targeted supplements (magnesium, L-malic acid) for liver and gallbladder cleanse support. The app sends you daily recipes and grocery lists — no guesswork.',
        },
        {
          id: 'beginner-friendly',
          question: 'Is the program beginner friendly?',
          answer:
            'Absolutely. Whether this is your first detox cleanse or you’ve tried body cleansing programs before, the app walks you through each step with daily nudges, a care partner on call, and a supportive community. You don’t need any prior detox experience.',
        },
        {
          id: 'after-7-days',
          question: 'What happens after the 7 days?',
          answer:
            'Your post-detox plan kicks in automatically. You get a structured reintroduction protocol, long-term wellness habits, and ongoing access to the Lifeline community so the gains don’t disappear. Many participants return for a seasonal reset every 3 months.',
        },
        {
          id: 'liver-safety',
          question: 'Is a liver detox actually effective?',
          answer:
            'A well-designed liver detox supports the body’s natural Phase I and Phase II detoxification pathways using specific nutrients (L-malic acid, magnesium, sulfur-rich vegetables). Our 7-day liver cleanse isn’t about a miracle flush — it’s about giving your liver the rest and raw materials it needs to do its job better.',
        },
        {
          id: 'gallbladder-question',
          question: 'Can I do this if I’ve had gallbladder issues?',
          answer:
            'Our gallbladder cleanse protocol is gentle — but if you have known gallstones, a prior surgery, or active gallbladder disease, please consult your physician before starting. We’ll happily help you pick a gentler path.',
        },
        {
          id: 'spa-vs-at-home',
          question: 'How does this compare to a body cleansing spa?',
          answer:
            'A spa gives you one great day. A structured 7-day body cleanse program gives you 7 days of guided protocol, a kit at your door, and a post-detox plan — at a fraction of the cost. It’s the spa outcome, delivered into your home.',
        },
      ],
    },

    seo: {
      metaTitle: '7-Day Detox Program | Liver + Gut Cleanse | Lifeline',
      metaDescription:
        'A nature-based, expert-guided 7-day detox program with liver & gallbladder cleanse, daily app support, and a kit at your door. Trusted by 6,000+ individuals. Limited-time $600 offer.',
      canonicalUrl: 'https://www.atlifeline.org/lp/detox-your-health',
      ogImageUrl: 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80',
      keywords: [
        'detox program',
        '7 day detox',
        'liver detox',
        'gallbladder cleanse',
        'body cleanse',
        'detox cleanse',
        'body cleansing spa',
        "women's detox",
        'gut reset',
        'detoxification program',
      ],
      seoIndex: true,
    },
  },

  variants: [
    {
      kw: 'liver-detox',
      heroH1: 'Liver Detox in 7 Days — Naturally Guided',
      heroSubhead: 'A nature-based 7-day liver detox program with a kit, app, and expert care partner to guide you each day.',
      metaTitle: '7-Day Liver Detox Program | Lifeline',
      metaDescription:
        'A nature-based, expert-guided 7-day liver detox with daily app support, supplement kit, and care partner. Trusted by 6,000+ individuals. Limited-time $600 offer.',
      faqOrder: ['liver-safety', 'is-it-safe', 'what-do-i-eat', 'will-i-lose-weight', 'beginner-friendly'],
    },
    {
      kw: 'gallbladder-cleanse',
      heroH1: 'Gallbladder Cleanse in 7 Days — Safe & Guided',
      heroSubhead: 'A gentle, structured gallbladder + liver cleanse protocol with daily guidance and a kit at your door.',
      metaTitle: '7-Day Gallbladder Cleanse | Lifeline Detox',
      metaDescription:
        'A safe, 7-day gallbladder + liver cleanse program with supplement kit, daily app guidance, and expert care partner. Limited-time $600 offer.',
      faqOrder: ['gallbladder-question', 'is-it-safe', 'what-do-i-eat', 'will-i-lose-weight', 'liver-safety'],
    },
    {
      kw: '7-day-detox',
      heroH1: '7-Day Detox Program That Actually Works',
      heroSubhead: 'Cleanse your liver, reset your gut, and kickstart weight loss with expert guidance — in just 7 days.',
      metaTitle: 'The Best 7-Day Detox Program | Lifeline',
      metaDescription:
        'A structured, expert-designed 7-day detox program with kit, app, and care partner. Liver, gallbladder, gut — all in one reset. $600 limited-time offer.',
    },
    {
      kw: 'body-cleanse-weight-loss',
      heroH1: 'Body Cleanse & Reset for Weight Loss — 7 Days',
      heroSubhead: 'Kickstart fat metabolism, reduce bloating, and reset your body with a guided 7-day body cleanse.',
      metaTitle: '7-Day Body Cleanse for Weight Loss | Lifeline',
      metaDescription:
        'A body cleanse program designed to support weight loss — gentle, structured, 7 days. Kit delivered, app guidance, care partner. $600 limited-time offer.',
      faqOrder: ['will-i-lose-weight', 'what-do-i-eat', 'is-it-safe', 'beginner-friendly', 'after-7-days'],
    },
    {
      kw: 'womens-detox',
      heroH1: "A Women’s Detox That Actually Feels Good",
      heroSubhead: 'A 7-day guided detox for women — liver, gut, and hormones — gentle, food-based, and sustainable.',
      metaTitle: "Women’s 7-Day Detox Program | Lifeline",
      metaDescription:
        "A women’s detox that’s structured, gentle, and expert-designed. 7 days, kit + app + care partner. Trusted by 6,000+ individuals. $600 limited-time offer.",
    },
    {
      kw: 'body-cleansing-spa',
      heroH1: 'A Body Cleansing Spa Experience — Delivered Home',
      heroSubhead: 'Skip the spa. A 7-day body cleanse program with kit at your door and daily expert guidance.',
      metaTitle: 'At-Home Body Cleansing Spa Alternative | Lifeline',
      metaDescription:
        'The spa-level body cleanse — delivered to your door. 7-day guided program with supplement kit, app guidance, and care partner. $600 limited-time offer.',
      faqOrder: ['spa-vs-at-home', 'is-it-safe', 'what-do-i-eat', 'beginner-friendly', 'after-7-days'],
    },
    {
      kw: 'gut-reset',
      heroH1: 'Gut Reset in 7 Days — Guided Protocol',
      heroSubhead: 'Reset your digestion, reduce bloating, and rebuild gut balance in a guided 7-day program.',
      metaTitle: '7-Day Gut Reset Program | Lifeline',
      metaDescription:
        'A guided 7-day gut reset program with kit, app, and care partner. Reduce bloating, reset digestion, restore balance. $600 limited-time offer.',
    },
    {
      kw: 'detoxification-program',
      heroH1: 'A Detoxification Program, Done Right',
      heroSubhead: 'An expert-designed, 7-day detoxification program with supplement kit, daily app, and expert care partner.',
      metaTitle: 'Expert 7-Day Detoxification Program | Lifeline',
      metaDescription:
        'Structured 7-day detoxification program: liver, gut, gallbladder. Kit delivered. App guidance. Care partner. $600 limited-time offer.',
    },
  ],
};
