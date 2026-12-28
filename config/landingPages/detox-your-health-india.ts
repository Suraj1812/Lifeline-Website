/**
 * DYH India — "Detox Your Health" 7-Day Program for Indian audience.
 *
 * Differences from the US page (config/landingPages/detox-your-health.ts):
 *   • Hero CTA mode is 'whatsapp' — no inline lead form. Register button +
 *     QR scanner both open https://wa.me/message/ZUQKH5FNXPLSG1 with a
 *     pre-filled "Hi" greeting. Leads land directly in Aditya's inbox.
 *   • Visible two-tier Apr–Jun launch promo: ₹15,000 (1 person) and
 *     ₹20,000 (2 people together — best value, ~50% per head). Regular
 *     price after promo is ₹20,000 per person.
 *   • Section CTAs (pain-solution, choose-path, final-cta, cohort) all open
 *     WhatsApp instead of scrolling to a form.
 *   • seoIndex: false — page is for sharing via Aditya's network, not search.
 *   • requiresShipping is true (kit ships across India).
 *
 * Reuses the same 4 video testimonials, the same FAQ skeleton (with light
 * India-specific tweaks), and the same overall section rhythm as the US
 * page — only copy/pricing/CTA wiring change.
 */

import { CAMPAIGN_SOURCE_BY_SLUG } from '../../constants/landingPages';
import type { LandingPageEntry } from './types';

const SLUG = 'detox-your-health-india';

export const dyhIndiaLandingPage: LandingPageEntry = {
  config: {
    slug: SLUG,
    programSlug: 'dyh',
    requiresShipping: true,
    leadSource: 'landing-page-ads',
    campaignSource: CAMPAIGN_SOURCE_BY_SLUG[SLUG],

    whatsappLink: {
      url: 'https://wa.me/message/ZUQKH5FNXPLSG1',
      newTab: true,
    },

    hero: {
      h1: 'Reset Your Body in 7 Days — Now in India',
      subhead:
        'A scientifically guided 7-day program to cleanse your liver, reset your gut, and kickstart weight loss. Kit shipped across India, daily app support, expert care partner.',
      bullets: [
        '7-Day structured detox program',
        'Liver, gallbladder & gut cleanse',
        'Daily guided WhatsApp + app support',
        'Apr–Jun launch pricing — book now',
      ],
      imageUrl:
        'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80',
      imageAlt: 'Calm morning light with fresh greens and water — a 7-day detox reset.',
      primaryCtaLabel: 'Register on WhatsApp',
      secondaryCtaLabel: 'Chat with us',
      ctaMode: 'whatsapp',
      whatsappCta: {
        primaryButtonLabel: 'Register on WhatsApp',
        primaryButtonNote: 'We reply within minutes — straight on WhatsApp',
        scanLabel: 'Or scan to chat',
        qrImageUrl: '/landing/dyh-india-wa-qr.png',
        qrImageAlt: 'Scan to chat with Lifeline on WhatsApp',
      },
    },

    trustBar: {
      items: [
        { value: '6,000+', label: 'individuals trusted', ariaLabel: 'more than six thousand individuals trusted us' },
        { value: 'Expert', label: 'designed program' },
        { value: 'Science', label: 'backed detox' },
        { value: 'Safe', label: 'natural methods' },
      ],
      rating: { value: 4.8, outOf: 5, label: '4.8 out of 5 average rating' },
    },

    pricingBlock: {
      eyebrow: 'Apr–Jun Launch Offer',
      headline: 'Two ways to start your 7-day reset',
      subline: 'Pay on WhatsApp. Kit ships within 48 hours across India.',
      tiers: [
        {
          label: '1 person',
          priceText: '₹15,000',
          priceNote: 'Solo journey — full kit + app + care partner',
          ctaLabel: 'Register on WhatsApp',
        },
        {
          label: '2 people together',
          priceText: '₹20,000',
          priceNote: '₹10,000 each — best for couples & friends',
          badge: 'Best Value',
          ctaLabel: 'Register Together',
        },
      ],
      regularPriceText: 'Regular price ₹20,000 per person from July 2026',
      footnote: 'Promo valid Apr–Jun 2026 · Pay via UPI / bank transfer on WhatsApp',
    },

    painSolution: {
      eyebrow: 'Struggling with This?',
      headline: 'Struggling with This?',
      subline: 'You’ve tried diets. Detox plans. Supplements. But nothing lasts.',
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
      ctaLabel: 'Chat on WhatsApp',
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
        { title: 'Detox Kit Shipped Across India', description: 'Supports liver, gut & cleansing process. Free delivery.', icon: 'Package' },
        { title: 'Step-by-Step App Guidance', description: 'Daily protocols, recipes, tracking.', icon: 'Smartphone' },
        { title: 'Care Partner on WhatsApp', description: 'Personal guidance + accountability.', icon: 'Users' },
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
          ctaLabel: 'Chat on WhatsApp',
        },
        {
          id: 'gut-digestive-reset',
          title: 'Gut & Digestive Reset',
          description: 'Reset digestion and end daily discomfort.',
          bullets: ['Improve digestion', 'Reduce acidity & discomfort'],
          icon: 'Smile',
          ctaLabel: 'Chat on WhatsApp',
        },
        {
          id: 'lifestyle-reset',
          title: 'Lifestyle Reset',
          description: 'Break unhealthy patterns and restore balance.',
          bullets: ['Break unhealthy patterns', 'Restore balance'],
          icon: 'Sunrise',
          ctaLabel: 'Chat on WhatsApp',
        },
      ],
    },

    fourSteps: {
      eyebrow: 'Simple start',
      headline: 'From Signup to Results in 4 Simple Steps',
      steps: [
        { number: 1, title: 'Register on WhatsApp', icon: 'UserPlus' },
        { number: 2, title: 'Get Your Detox Kit', icon: 'Package' },
        { number: 3, title: 'Follow Daily Guided Plan', icon: 'ClipboardCheck' },
        { number: 4, title: 'See Results in 7 Days', icon: 'Sparkles' },
      ],
    },

    testimonials: {
      eyebrow: 'Real voices from the program',
      headline: 'Hear it Straight from Lifeline Participants',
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

    // Backward-compat with the offer schema. India page renders `pricingBlock`
    // (above) — the offer struct is kept for future cohort-countdown wiring.
    // Prices are stored in paise (₹1 = 100 paise) to match the cents convention.
    offer: {
      originalPriceCents: 2000000, // ₹20,000
      offerPriceCents: 1500000, // ₹15,000
      currency: 'INR',
      promoLine: 'Apr–Jun launch — 2 join, save 50% per head',
      stripePriceId: undefined,
      stripeCouponCode: undefined,
    },

    finalCta: {
      eyebrow: 'Your reset starts now',
      headline: 'Your Body Is Already Asking for This Reset.',
      subline: 'No more random detox plans. Start a guided system that works — and chat with us on WhatsApp to get started.',
      ctaLabel: 'Register on WhatsApp',
    },

    faq: {
      eyebrow: 'Got questions?',
      headline: 'We’ve Got You Covered',
      items: [
        {
          id: 'india-shipping',
          question: 'Do you ship the kit across India?',
          answer:
            'Yes — free delivery anywhere in India. Once you register on WhatsApp and complete payment, your detox kit ships within 48 hours.',
        },
        {
          id: 'india-payment',
          question: 'How do I pay?',
          answer:
            'Pay via UPI, bank transfer, or card — we send a secure payment link on WhatsApp once you register. No payment is taken on this page.',
        },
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
            'You follow a simple, anti-inflammatory menu of whole foods — leafy greens, light proteins, healing broths, hydrating teas, and targeted supplements (magnesium, L-malic acid) for liver and gallbladder cleanse support. The app sends you daily recipes and grocery lists tailored for Indian kitchens — no guesswork.',
        },
        {
          id: 'beginner-friendly',
          question: 'Is the program beginner friendly?',
          answer:
            'Absolutely. Whether this is your first detox cleanse or you’ve tried body cleansing programs before, the app walks you through each step with daily nudges, a care partner on WhatsApp, and a supportive community. You don’t need any prior detox experience.',
        },
        {
          id: 'after-7-days',
          question: 'What happens after the 7 days?',
          answer:
            'Your post-detox plan kicks in automatically. You get a structured reintroduction protocol, long-term wellness habits, and ongoing access to the Lifeline community so the gains don’t disappear. Many participants return for a seasonal reset every 3 months.',
        },
        {
          id: 'two-people-promo',
          question: 'How does the “2 people for ₹20,000” promo work?',
          answer:
            'Register two participants together (a partner, family member, or friend) for ₹20,000 total — that’s ₹10,000 each. Both receive their own kit, app access, and care partner support. Promo valid Apr–Jun 2026 only.',
        },
      ],
    },

    seo: {
      metaTitle: 'Detox Your Health (DYH) — 7-Day Detox Program | India',
      metaDescription:
        'Scientifically guided 7-day detox program in India — liver & gut cleanse with kit shipped across India, daily WhatsApp support, expert care partner. Apr–Jun launch: ₹15,000 (1 person) / ₹20,000 (2 people together).',
      canonicalUrl: 'https://www.atlifeline.org/lp/detox-your-health-india',
      ogImageUrl:
        'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80',
      keywords: [
        'detox program india',
        '7 day detox india',
        'liver detox india',
        'gut reset india',
        'body cleanse india',
        'detox program online india',
      ],
      seoIndex: false,
    },
  },

  variants: [],
};
