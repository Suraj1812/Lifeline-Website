/**
 * Content Seeder Service
 *
 * Populates Firestore collections with initial data from static constants.
 * Run this once to migrate from static content to CMS-managed content.
 */

import {
  siteSettingsApi,
  heroSlidesApi,
  testimonialsApi,
  faqsApi,
  healthFocusAreasApi,
  healthConditionsApi,
  wisdomVideosApi,
  appFeaturesApi,
  statBadgesApi,
  naturalRemediesApi,
  impactStatsApi,
  processStepsApi,
  navigationApi,
  lawsOfNatureApi,
  policiesApi,
  residentialPackagesApi,
} from './firestoreSiteContent';
import {
  HeroSlide,
  Testimonial,
  FAQ,
  HealthFocusArea,
  HealthCondition,
  WisdomVideo,
  AppFeature,
  StatBadge,
  SiteSettings,
  NaturalRemedy,
  ImpactStat,
  ProcessStep,
  NavigationItem,
  LawOfNature,
  PolicyPage,
  ResidentialPackage,
} from '../types/siteContent';
import {
  HERO_SLIDES,
  TESTIMONIALS,
  FAQS,
  HEALTH_FOCUS_AREAS,
  APP_FEATURES,
  CONTACT_INFO,
  LAWS_OF_NATURE,
  RESIDENTIAL_PACKAGES,
} from '../constants';
import { HEALTH_CONDITIONS } from '../constants/healthConditions';
import { HealthCondition as HealthConditionConstant } from '../types/healthCondition';

// ============================================================================
// SEED DATA CONVERTERS
// ============================================================================

const convertHeroSlides = (): Omit<HeroSlide, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return HERO_SLIDES.map((slide, index) => ({
    order: index,
    isActive: true,
    subtitle: slide.subtitle,
    title: slide.title,
    secondHeading: slide.secondHeading,
    accentWord: slide.accentWord,
    description: slide.description,
    image: slide.image,
    cta: slide.cta,
    secondaryCta: slide.secondaryCta,
  }));
};

const convertTestimonials = (): Omit<Testimonial, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return TESTIMONIALS.map((t, index) => ({
    order: index,
    isActive: true,
    name: t.name,
    location: t.location,
    image: t.image,
    text: t.text,
    rating: t.rating,
    program: t.program,
    outcome: t.outcome,
    duration: t.duration,
    videoUrl: t.videoUrl,
    tags: [],
  }));
};

const convertFAQs = (): Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return FAQS.map((faq, index) => ({
    order: index,
    isActive: true,
    question: faq.question,
    answer: faq.answer,
    category: 'general' as const,
  }));
};

const convertHealthFocusAreas = (): Omit<HealthFocusArea, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return HEALTH_FOCUS_AREAS.map((area, index) => ({
    slug: area.programLink.split('/').pop() || `area-${index}`,
    order: index,
    isActive: true,
    title: area.title,
    description: area.description,
    icon: area.icon as HealthFocusArea['icon'],
    color: area.color,
    programLink: area.programLink,
  }));
};

/**
 * Convert a single health condition from constants to CMS format
 */
const convertHealthCondition = (
  condition: HealthConditionConstant,
  index: number
): Omit<HealthCondition, 'id' | 'createdAt' | 'updatedAt'> => ({
  order: index,
  isActive: true,
  slug: condition.slug,
  title: condition.title,
  shortTitle: condition.shortTitle,
  color: condition.color,
  icon: condition.icon,
  heroHeadline: condition.heroHeadline,
  heroSubheadline: condition.heroSubheadline,
  heroImage: condition.heroImage,
  heroCTA: {
    text: condition.heroCTA.text,
    link: condition.heroCTA.link,
  },
  empathyHeadline: condition.empathyHeadline,
  empathyDescription: condition.empathyDescription,
  empathyImage: condition.empathyImage,
  painPoints: condition.painPoints,
  symptoms: condition.symptoms,
  primaryProgram: {
    id: condition.primaryProgram.id,
    name: condition.primaryProgram.name,
    shortName: condition.primaryProgram.shortName,
    description: condition.primaryProgram.description,
    whyItWorks: condition.primaryProgram.whyItWorks,
    link: condition.primaryProgram.link,
  },
  secondaryPrograms: condition.secondaryPrograms.map((p) => ({
    id: p.id,
    name: p.name,
    shortName: p.shortName,
    description: p.description,
    whyItWorks: p.whyItWorks,
    link: p.link,
  })),
  faqs: condition.faqs,
  leadCaptureHeadline: condition.leadCaptureHeadline,
  leadCaptureDescription: condition.leadCaptureDescription,
  finalCTAHeadline: condition.finalCTAHeadline,
  finalCTADescription: condition.finalCTADescription,
  metaTitle: condition.metaTitle,
  metaDescription: condition.metaDescription,
});

/**
 * Convert all health conditions from constants to CMS format
 */
const convertHealthConditions = (): Omit<HealthCondition, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return Object.values(HEALTH_CONDITIONS).map((condition, index) =>
    convertHealthCondition(condition, index)
  );
};

const convertAppFeatures = (): Omit<AppFeature, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return APP_FEATURES.map((feature, index) => ({
    order: index,
    isActive: true,
    title: feature.title,
    description: feature.description,
    icon: feature.icon,
  }));
};

const getWisdomVideos = (): Omit<WisdomVideo, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return [
    {
      order: 0,
      isActive: true,
      title: "Post Meal Walk",
      videoUrl: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Fpost%20meal%20walk%20wisdom%201.mp4?alt=media&token=bd7472f1-682b-4d65-96c6-a169e4db9aaf",
      category: "Lifestyle",
      thumbnail: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?w=400&h=700&fit=crop&q=80",
    },
    {
      order: 1,
      isActive: true,
      title: "Community Keeps You Consistent",
      videoUrl: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2FCommunity%20Keeps%20you%20consistent%20wisdom2.mp4?alt=media&token=434831fa-3dcf-4f79-8fc0-2d3cd9516a52",
      category: "Community",
      thumbnail: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400&h=700&fit=crop&q=80",
    },
    {
      order: 2,
      isActive: true,
      title: "Mood Before Food",
      videoUrl: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Fmood%20before%20food%20wisdom3.mp4?alt=media&token=1ea503ff-dc90-4192-ab83-340ab9b59975",
      category: "Mindfulness",
      thumbnail: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400&h=700&fit=crop&q=80",
    },
    {
      order: 3,
      isActive: true,
      title: "Hydration Reset",
      videoUrl: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Fhydration%20reset%20wisdom%204.mp4?alt=media&token=f74b7ba0-a60e-4007-a2a1-e950a66fddf3",
      category: "Nutrition",
      thumbnail: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=700&fit=crop&q=80",
    },
  ];
};

const getStatBadges = (): Omit<StatBadge, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return [
    { order: 0, isActive: true, icon: 'calendar', value: '20+', label: 'Years', sublabel: 'Of Transforming Lives' },
    { order: 1, isActive: true, icon: 'users', value: 'Thousands', label: 'Served', sublabel: 'Lives Changed Globally' },
    { order: 2, isActive: true, icon: 'handshake', value: 'Human', label: 'Coach-in-the-Loop', sublabel: 'Real Support, Real Results' },
    { order: 3, isActive: true, icon: 'chart', value: '100%', label: 'Transparent', sublabel: 'Measurable Outcomes' },
  ];
};

const getNaturalRemedies = (): Omit<NaturalRemedy, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return [
    { order: 0, isActive: true, name: 'Sunlight', icon: 'sun', color: '#F5B041' },
    { order: 1, isActive: true, name: 'Fresh Air', icon: 'wind', color: '#85C1E9' },
    { order: 2, isActive: true, name: 'Nutrition', icon: 'leaf', color: '#7BC7B3' },
    { order: 3, isActive: true, name: 'Rest', icon: 'moon', color: '#6C5B7B' },
    { order: 4, isActive: true, name: 'Water', icon: 'droplets', color: '#5DADE2' },
    { order: 5, isActive: true, name: 'Exercise', icon: 'activity', color: '#2D8B6F' },
    { order: 6, isActive: true, name: 'Balance', icon: 'scale', color: '#AEB6BF' },
    { order: 7, isActive: true, name: 'Trust', icon: 'heart', color: '#D27B9E' },
  ];
};

const getImpactStats = (): Omit<ImpactStat, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return [
    { order: 0, isActive: true, value: '20+', label: 'Years of Impact' },
    { order: 1, isActive: true, value: '1000s', label: 'Lives Transformed' },
    { order: 2, isActive: true, value: '4', label: 'Continents Reached' },
    { order: 3, isActive: true, value: '14', label: 'Laws of Wellness' },
  ];
};

const getProcessSteps = (): Omit<ProcessStep, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return [
    {
      order: 0,
      isActive: true,
      step: 1,
      title: 'Know Your Health',
      subtitle: 'Assess & Understand',
      description: 'Begin with a comprehensive self-assessment that evaluates your current health status across multiple dimensions—physical, metabolic, emotional, and lifestyle factors.',
      features: [
        'Complete a detailed Lifestyle Assessment',
        'Review family history and risk factors',
        'Understand your unique health baseline',
        'Receive personalized recommendations',
      ],
      image: 'https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2FF74C504A-CBE3-4197-AAD2-F330DD1A7EDA.png?alt=media&token=7d50dbdb-b53e-408d-943c-a39a1e4374de',
    },
    {
      order: 1,
      isActive: true,
      step: 2,
      title: 'Transform Your Health',
      subtitle: 'Commit & Participate',
      description: 'Immerse yourself in a structured program designed to reset your body and mind through evidence-based lifestyle interventions.',
      features: [
        'Choose residential or at-home program',
        'Follow daily rituals and protocols',
        'Learn plant-based nutrition',
        'Practice mindfulness and movement',
      ],
      image: 'https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2FD5C177BC-1B59-4DD9-9ECF-AFD565E8B517.png?alt=media&token=08671382-40d7-4543-8f35-b16b51aff04a',
    },
    {
      order: 2,
      isActive: true,
      step: 3,
      title: 'Sustain Your Health',
      subtitle: 'Support & Maintain',
      description: 'Continue your journey with ongoing support from Care Partners, AI-powered coaching, and a vibrant community of fellow wellness seekers.',
      features: [
        'Access to your dedicated Care Partner',
        'Welly AI for daily nudges & reminders',
        'Track progress in the Lifeline App',
        'Join alumni community events',
      ],
      image: 'https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2F8EC6EB60-BA71-420F-A757-54FF9DE451A1.png?alt=media&token=df2ce753-fced-437d-9d04-b70724630890',
    },
    {
      order: 3,
      isActive: true,
      step: 4,
      title: 'Measure Your Progress',
      subtitle: 'Track & Celebrate',
      description: 'See your transformation in real numbers. Regular check-ins and reassessments ensure you stay on track and celebrate every milestone.',
      features: [
        'Quarterly health reassessments',
        'Biomarker and symptom tracking',
        'Visual progress dashboards',
        'Recognition for achievements',
      ],
      image: 'https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2FACC176DA-3E10-4C49-B0D2-5BCAD26F2D21.png?alt=media&token=c3436528-43a6-4b3a-9d87-1d1dff68f81b',
    },
  ];
};

const getNavigationItems = (): Omit<NavigationItem, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return [
    {
      order: 0,
      isActive: true,
      label: 'Home',
      labelKey: 'nav.home',
      href: '/',
      children: [],
      showInHeader: true,
      showInFooter: false,
      showInMobile: true,
    },
    {
      order: 1,
      isActive: true,
      label: 'Programs',
      labelKey: 'nav.programs',
      href: '/programs',
      children: [
        { label: 'Digital Programs', labelKey: 'nav.digitalPrograms', href: '/programs?type=digital', order: 0 },
        { label: 'Residential Programs', labelKey: 'nav.residentialPrograms', href: '/programs?type=residential', order: 1 },
        { label: 'Corporate Wellness', labelKey: 'nav.corporateWellness', href: '/programs?type=corporate', order: 2 },
      ],
      showInHeader: true,
      showInFooter: true,
      showInMobile: true,
    },
    {
      order: 2,
      isActive: true,
      label: 'Health Conditions',
      labelKey: 'nav.healthConditions',
      href: '/health',
      children: [
        { label: 'Digestive & Gut Health', labelKey: 'nav.digestive', href: '/health/digestive-gut-health', order: 0 },
        { label: 'Metabolic & Heart Health', labelKey: 'nav.metabolic', href: '/health/metabolic-heart-health', order: 1 },
        { label: 'Cancer Care & Recovery', labelKey: 'nav.cancer', href: '/health/cancer-care', order: 2 },
        { label: 'Hormonal & Reproductive', labelKey: 'nav.hormonal', href: '/health/hormonal-reproductive', order: 3 },
        { label: 'Emotional Well-Being', labelKey: 'nav.emotional', href: '/health/emotional-wellbeing', order: 4 },
        { label: 'Liver, Kidney & Detox', labelKey: 'nav.liverKidney', href: '/health/liver-kidney-detox', order: 5 },
      ],
      showInHeader: true,
      showInFooter: true,
      showInMobile: true,
    },
    {
      order: 3,
      isActive: true,
      label: 'How It Works',
      labelKey: 'nav.howItWorks',
      href: '/how-it-works',
      children: [],
      showInHeader: true,
      showInFooter: true,
      showInMobile: true,
    },
    {
      order: 4,
      isActive: true,
      label: 'About',
      labelKey: 'nav.about',
      href: '/about',
      children: [
        { label: 'Our Story', labelKey: 'nav.ourStory', href: '/about', order: 0 },
        { label: 'Facilities', labelKey: 'nav.facilities', href: '/facilities', order: 1 },
        { label: 'Laws of Nature', labelKey: 'nav.lawsOfNature', href: '/laws-of-nature', order: 2 },
      ],
      showInHeader: true,
      showInFooter: true,
      showInMobile: true,
    },
    {
      order: 5,
      isActive: true,
      label: 'Pricing',
      labelKey: 'nav.pricing',
      href: '/pricing',
      children: [],
      showInHeader: true,
      showInFooter: true,
      showInMobile: true,
    },
    {
      order: 6,
      isActive: true,
      label: 'Contact',
      labelKey: 'nav.contact',
      href: '/contact',
      children: [],
      showInHeader: true,
      showInFooter: true,
      showInMobile: true,
    },
    {
      order: 7,
      isActive: true,
      label: 'Get the App',
      labelKey: 'nav.app',
      href: '/app',
      children: [],
      showInHeader: false,
      showInFooter: true,
      showInMobile: true,
    },
    {
      order: 8,
      isActive: true,
      label: 'Terms of Use',
      labelKey: 'nav.terms',
      href: '/terms',
      children: [],
      showInHeader: false,
      showInFooter: true,
      showInMobile: false,
    },
    {
      order: 9,
      isActive: true,
      label: 'Privacy Policy',
      labelKey: 'nav.privacy',
      href: '/privacy',
      children: [],
      showInHeader: false,
      showInFooter: true,
      showInMobile: false,
    },
  ];
};

/**
 * Convert Laws of Nature from constants to CMS format
 */
const getLawsOfNature = (): Omit<LawOfNature, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return LAWS_OF_NATURE.map((law, index) => ({
    order: index,
    isActive: true,
    number: law.number,
    name: law.name,
    description: law.description,
    icon: law.icon,
    color: law.color,
    image: law.image,
  }));
};

/**
 * Get policy pages for seeding
 */
const getPolicyPages = (): Omit<PolicyPage, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return [
    {
      slug: 'terms-of-use',
      isPublished: true,
      title: 'Terms of Use',
      lastUpdated: new Date().toISOString(),
      sections: [
        { id: 'agreement', order: 0, heading: 'User Agreement', content: 'Welcome to atlifeline.org. The atlifeline.org website (the "Site") is comprised of various web pages operated by Lifeline Wellness Institute. atlifeline.org is offered to you conditioned on your acceptance without modification of the terms, conditions, and notices contained herein (the "Terms"). Your use of atlifeline.org constitutes your agreement to all such Terms. Please read these terms carefully, and keep a copy of them for your reference. atlifeline.org is an E-commerce and Information Site about our programs and our products.' },
        { id: 'privacy', order: 1, heading: 'Privacy', content: 'Your use of atlifeline.org is subject to Lifeline Wellness Institute Privacy Policy. Please review our Privacy Policy, which also governs the Site and informs users of our data collection practices.' },
        { id: 'communications', order: 2, heading: 'Electronic Communications', content: 'Visiting atlifeline.org or sending emails to Lifeline Wellness Institute constitutes electronic communications. You consent to receive electronic communications and you agree that all agreements, notices, disclosures and other communications that we provide to you electronically, via email and on the Site, satisfy any legal requirement that such communications be in writing.' },
        { id: 'account', order: 3, heading: 'Your Account', content: 'If you use this site, you are responsible for maintaining the confidentiality of your account and password and for restricting access to your computer, and you agree to accept responsibility for all activities that occur under your account or password. You may not assign or otherwise transfer your account to any other person or entity. You acknowledge that Lifeline Wellness Institute is not responsible for third party access to your account that results from theft or misappropriation of your account. Lifeline Wellness Institute and its associates reserve the right to refuse or cancel service, terminate accounts, or remove or edit content at our sole discretion.' },
        { id: 'refund', order: 4, heading: 'Cancellation/Refund Policy', content: 'Rely on Lifeline Wellness Institute for a 100% Satisfaction Guarantee. You may return any item purchased from Lifeline Wellness Institute if it arrived damaged within thirty (30) days of purchase. For online orders, the product ship date is the date of purchase. You will receive a full refund for unopened items in the original form of payment. Shipping and handling charges are non-refundable.' },
        { id: 'third-party', order: 5, heading: 'Links to Third Party Sites/Third Party Services', content: 'atlifeline.org may contain links to other websites ("Linked Sites"). The Linked Sites are not under the control of Lifeline Wellness Institute and Lifeline Wellness Institute is not responsible for the contents of any Linked Site, including without limitation any link contained in a Linked Site, or any changes or updates to a Linked Site. Lifeline Wellness Institute is providing these links to you only as a convenience, and the inclusion of any link does not imply endorsement by Lifeline Wellness Institute of the site or any association with its operators.' },
        { id: 'intellectual-property', order: 6, heading: 'No Unlawful or Prohibited Use/Intellectual Property', content: 'You are granted a non-exclusive, non-transferable, revocable license to access and use atlifeline.org strictly in accordance with these terms of use. As a condition of your use of the Site, you warrant to Lifeline Wellness Institute that you will not use the Site for any purpose that is unlawful or prohibited by these Terms. All content included as part of the Service, such as text, graphics, logos, images, as well as the compilation thereof, and any software used on the Site, is the property of Lifeline Wellness Institute or its suppliers and protected by copyright and other laws that protect intellectual property and proprietary rights.' },
        { id: 'communication-services', order: 7, heading: 'Use of Communication Services', content: 'The Site may contain communication services such as bulletin boards, chat areas, news groups, forums, communities, personal web pages, calendars, and/or other message or communication facilities. You agree to use the Communication Services only to post, send and receive messages and material that are proper and related to the particular Communication Service.' },
        { id: 'international', order: 8, heading: 'International Users', content: 'The Service is controlled, operated and administered by Lifeline Wellness Institute from our offices within the USA. If you access the Service from a location outside the USA, you are responsible for compliance with all local laws. You agree that you will not use the Lifeline Wellness Institute Content accessed through atlifeline.org in any country or in any manner prohibited by any applicable laws, restrictions or regulations.' },
        { id: 'indemnification', order: 9, heading: 'Indemnification', content: 'You agree to indemnify, defend and hold harmless Lifeline Wellness Institute, its officers, directors, employees, agents and third parties, for any losses, costs, liabilities and expenses (including reasonable attorneys fees) relating to or arising out of your use of or inability to use the Site or services, any user postings made by you, your violation of any terms of this Agreement or your violation of any rights of a third party, or your violation of any applicable laws, rules or regulations.' },
        { id: 'liability', order: 10, heading: 'Liability Disclaimer', content: 'THE INFORMATION, SOFTWARE, PRODUCTS, AND SERVICES INCLUDED IN OR AVAILABLE THROUGH THE SITE MAY INCLUDE INACCURACIES OR TYPOGRAPHICAL ERRORS. CHANGES ARE PERIODICALLY ADDED TO THE INFORMATION HEREIN. LIFELINE WELLNESS INSTITUTE AND/OR ITS SUPPLIERS MAKE NO REPRESENTATIONS ABOUT THE SUITABILITY, RELIABILITY, AVAILABILITY, TIMELINESS, AND ACCURACY OF THE INFORMATION, SOFTWARE, PRODUCTS, SERVICES AND RELATED GRAPHICS CONTAINED ON THE SITE FOR ANY PURPOSE. TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, ALL SUCH INFORMATION, SOFTWARE, PRODUCTS, SERVICES AND RELATED GRAPHICS ARE PROVIDED "AS IS" WITHOUT WARRANTY OR CONDITION OF ANY KIND.' },
        { id: 'termination', order: 11, heading: 'Termination/Access Restriction', content: 'Lifeline Wellness Institute reserves the right, in its sole discretion, to terminate your access to the Site and the related services or any portion thereof at any time, without notice. To the maximum extent permitted by law, this agreement is governed by the laws of the State of Illinois and you hereby consent to the exclusive jurisdiction and venue of courts in Illinois in all disputes arising out of or relating to the use of the Site.' },
      ],
      seo: {
        metaTitle: 'Terms of Use | Lifeline Wellness Institute',
        metaDescription: 'Read our terms of use to understand how you can use the Lifeline Wellness Institute website and services.',
      },
    },
    {
      slug: 'privacy-policy',
      isPublished: true,
      title: 'Privacy Policy',
      lastUpdated: new Date().toISOString(),
      sections: [
        { id: 'intro', order: 0, heading: 'Introduction', content: 'Lifeline Wellness Institute ("we," "us," or "our") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website atlifeline.org, including any other media form, media channel, mobile website, or mobile application related or connected thereto.' },
        { id: 'collection', order: 1, heading: 'Information We Collect', content: 'We may collect information about you in a variety of ways. The information we may collect on the Site includes: Personal Data (name, email address, telephone number, mailing address), Health Information (health assessments, program participation data), Payment Data (payment card details for purchases), and Usage Data (browser type, IP address, pages visited).' },
        { id: 'use', order: 2, heading: 'Use of Your Information', content: 'Having accurate information about you permits us to provide you with a smooth, efficient, and customized experience. We may use information collected about you to: create and manage your account, process payments and refunds, deliver targeted wellness content, send you newsletters and program updates, respond to your inquiries, and improve our services.' },
        { id: 'disclosure', order: 3, heading: 'Disclosure of Your Information', content: 'We may share information we have collected about you in certain situations. Your information may be disclosed: to comply with legal obligations, to protect and defend our rights, with your consent, to service providers who assist in our operations, and in the event of a merger or sale of assets.' },
        { id: 'security', order: 4, heading: 'Security of Your Information', content: 'We use administrative, technical, and physical security measures to help protect your personal information. While we have taken reasonable steps to secure the personal information you provide to us, please be aware that despite our efforts, no security measures are perfect or impenetrable, and no method of data transmission can be guaranteed against any interception or other type of misuse.' },
        { id: 'cookies', order: 5, heading: 'Cookies and Tracking', content: 'We may use cookies, web beacons, tracking pixels, and other tracking technologies on the Site to help customize the Site and improve your experience. You can choose to have your computer warn you each time a cookie is being sent, or you can choose to turn off all cookies through your browser settings.' },
        { id: 'rights', order: 6, heading: 'Your Rights', content: 'Depending on your location, you may have certain rights regarding your personal information, including the right to access, correct, or delete your data. To exercise these rights, please contact us using the information provided below.' },
        { id: 'contact', order: 7, heading: 'Contact Us', content: 'If you have questions or comments about this Privacy Policy, please contact us at: Lifeline Wellness Institute, 407 N Hebard St, Knoxville, IL 61448. Email: cs@atlifeline.org. Phone: +1-309-289-2150.' },
      ],
      seo: {
        metaTitle: 'Privacy Policy | Lifeline Wellness Institute',
        metaDescription: 'Learn how Lifeline Wellness Institute collects, uses, and protects your personal information.',
      },
    },
    {
      slug: 'shipping-returns',
      isPublished: true,
      title: 'Shipping & Returns',
      lastUpdated: new Date().toISOString(),
      sections: [
        { id: 'shipping', order: 0, heading: 'Shipping Policy', content: 'We ship products within the continental United States. Orders are typically processed within 1-2 business days. Standard shipping usually takes 5-7 business days. Expedited shipping options are available at checkout for an additional fee.' },
        { id: 'tracking', order: 1, heading: 'Order Tracking', content: 'Once your order ships, you will receive an email with tracking information. You can also view your order status by logging into your account on our website.' },
        { id: 'returns', order: 2, heading: 'Return Policy', content: 'You may return any item purchased from Lifeline Wellness Institute if it arrived damaged within thirty (30) days of purchase. For online orders, the product ship date is the date of purchase. You will receive a full refund for unopened items in the original form of payment.' },
        { id: 'process', order: 3, heading: 'Return Process', content: 'To initiate a return, please contact our customer service team. You may bring returns in person to our facility or mail the product and receipt to: Lifeline Wellness Institute, 407 N Hebard St, Knoxville, IL 61448.' },
        { id: 'exceptions', order: 4, heading: 'Exceptions', content: 'Shipping and handling charges are non-refundable. For returns via mail, you must carefully package the product, you are responsible for the cost of return shipping, and we must physically receive the return within the 30-day period. Lifeline Wellness Institute reserves the right, at its sole discretion, to reject any return that does not comply with these requirements.' },
        { id: 'contact', order: 5, heading: 'Questions?', content: 'Our professional staff is ready to help you. Please call Customer Service at +1-309-289-2150, Monday - Friday 9:00 AM - 5:00 PM Central Time, or email us at cs@atlifeline.org.' },
      ],
      seo: {
        metaTitle: 'Shipping & Returns | Lifeline Wellness Institute',
        metaDescription: 'Learn about our shipping options and return policy for products purchased from Lifeline Wellness Institute.',
      },
    },
  ];
};

/**
 * Get residential packages for seeding
 */
const getResidentialPackages = (): Omit<ResidentialPackage, 'id' | 'createdAt' | 'updatedAt'>[] => {
  return RESIDENTIAL_PACKAGES.map((pkg, index) => ({
    order: index,
    isActive: true,
    name: pkg.name,
    subtitle: pkg.subtitle,
    price: pkg.price,
    originalPrice: pkg.originalPrice,
    discount: pkg.discount,
    duration: pkg.duration,
    featured: pkg.featured || false,
    features: pkg.features,
  }));
};

const getSiteSettings = (): Omit<SiteSettings, 'id' | 'updatedAt'> => ({
  branding: {
    siteName: 'Lifeline Wellness Institute',
    tagline: 'Transform Your Health Naturally',
    logoLight: '/logo.png',
    logoDark: '/logo-dark.png',
  },
  contact: {
    email: CONTACT_INFO.email,
    phone: CONTACT_INFO.phone,
    address: {
      line1: CONTACT_INFO.address.line1,
      line2: CONTACT_INFO.address.line2,
      city: CONTACT_INFO.address.city,
      state: CONTACT_INFO.address.state,
      zip: CONTACT_INFO.address.zip,
    },
    hours: CONTACT_INFO.hours,
  },
  social: {
    facebook: 'https://www.facebook.com/LifelineWellnessInstitute',
    instagram: 'https://www.instagram.com/lifelinewellnessinstitute/',
    youtube: 'https://www.youtube.com/@lifelinewellnessinstitute',
  },
  seo: {
    defaultTitle: 'Lifeline Wellness Institute | Transform Your Health Naturally',
    defaultDescription: 'Discover lifestyle-based programs for lasting health transformation. 20+ years of helping thousands transform their lives through natural wellness.',
  },
  features: {
    showStore: false,
    showChat: true,
    maintenanceMode: false,
    showGoogleTranslate: true,
    dyhStorePromo: false,
  },
});

// ============================================================================
// SEED PROGRESS TRACKING
// ============================================================================

export interface SeedProgress {
  total: number;
  completed: number;
  current: string;
  status: 'idle' | 'running' | 'success' | 'error';
  error?: string;
  results: {
    collection: string;
    count: number;
    status: 'success' | 'error' | 'skipped';
    message?: string;
  }[];
}

// ============================================================================
// MAIN SEEDER FUNCTIONS
// ============================================================================

export type SeedOptions = {
  skipExisting?: boolean;
  collections?: (
    | 'settings'
    | 'heroSlides'
    | 'testimonials'
    | 'faqs'
    | 'healthFocusAreas'
    | 'healthConditions'
    | 'wisdomVideos'
    | 'appFeatures'
    | 'statBadges'
    | 'naturalRemedies'
    | 'impactStats'
    | 'processSteps'
    | 'navigation'
    | 'lawsOfNature'
    | 'policies'
    | 'residentialPackages'
  )[];
  onProgress?: (progress: SeedProgress) => void;
};

/**
 * Seed all content collections from static constants
 */
export async function seedAllContent(options: SeedOptions = {}): Promise<SeedProgress> {
  const {
    skipExisting = true,
    collections = ['settings', 'heroSlides', 'testimonials', 'faqs', 'healthFocusAreas', 'healthConditions', 'wisdomVideos', 'appFeatures', 'statBadges', 'naturalRemedies', 'impactStats', 'processSteps', 'navigation', 'lawsOfNature', 'policies', 'residentialPackages'],
    onProgress,
  } = options;

  const progress: SeedProgress = {
    total: collections.length,
    completed: 0,
    current: '',
    status: 'running',
    results: [],
  };

  const updateProgress = (updates: Partial<SeedProgress>) => {
    Object.assign(progress, updates);
    onProgress?.(progress);
  };

  try {
    // Seed Site Settings
    if (collections.includes('settings')) {
      updateProgress({ current: 'Site Settings' });
      try {
        const existing = await siteSettingsApi.get();
        if (existing && skipExisting) {
          progress.results.push({ collection: 'Site Settings', count: 0, status: 'skipped', message: 'Already exists' });
        } else {
          await siteSettingsApi.update(getSiteSettings());
          progress.results.push({ collection: 'Site Settings', count: 1, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Site Settings', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Hero Slides
    if (collections.includes('heroSlides')) {
      updateProgress({ current: 'Hero Slides' });
      try {
        const { items: existing } = await heroSlidesApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Hero Slides', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const slides = convertHeroSlides();
          let count = 0;
          for (const slide of slides) {
            await heroSlidesApi.create(slide);
            count++;
          }
          progress.results.push({ collection: 'Hero Slides', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Hero Slides', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Testimonials
    if (collections.includes('testimonials')) {
      updateProgress({ current: 'Testimonials' });
      try {
        const { items: existing } = await testimonialsApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Testimonials', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const testimonials = convertTestimonials();
          let count = 0;
          for (const t of testimonials) {
            await testimonialsApi.create(t);
            count++;
          }
          progress.results.push({ collection: 'Testimonials', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Testimonials', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed FAQs
    if (collections.includes('faqs')) {
      updateProgress({ current: 'FAQs' });
      try {
        const { items: existing } = await faqsApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'FAQs', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const faqs = convertFAQs();
          let count = 0;
          for (const faq of faqs) {
            await faqsApi.create(faq);
            count++;
          }
          progress.results.push({ collection: 'FAQs', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'FAQs', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Health Focus Areas
    if (collections.includes('healthFocusAreas')) {
      updateProgress({ current: 'Health Focus Areas' });
      try {
        const { items: existing } = await healthFocusAreasApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Health Focus Areas', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const areas = convertHealthFocusAreas();
          let count = 0;
          for (const area of areas) {
            await healthFocusAreasApi.create(area);
            count++;
          }
          progress.results.push({ collection: 'Health Focus Areas', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Health Focus Areas', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Health Conditions (Full Landing Pages)
    if (collections.includes('healthConditions')) {
      updateProgress({ current: 'Health Conditions' });
      try {
        const { items: existing } = await healthConditionsApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Health Conditions', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const conditions = convertHealthConditions();
          let count = 0;
          for (const condition of conditions) {
            await healthConditionsApi.create(condition);
            count++;
          }
          progress.results.push({ collection: 'Health Conditions', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Health Conditions', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Wisdom Videos
    if (collections.includes('wisdomVideos')) {
      updateProgress({ current: 'Wisdom Videos' });
      try {
        const { items: existing } = await wisdomVideosApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Wisdom Videos', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const videos = getWisdomVideos();
          let count = 0;
          for (const video of videos) {
            await wisdomVideosApi.create(video);
            count++;
          }
          progress.results.push({ collection: 'Wisdom Videos', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Wisdom Videos', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed App Features
    if (collections.includes('appFeatures')) {
      updateProgress({ current: 'App Features' });
      try {
        const { items: existing } = await appFeaturesApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'App Features', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const features = convertAppFeatures();
          let count = 0;
          for (const feature of features) {
            await appFeaturesApi.create(feature);
            count++;
          }
          progress.results.push({ collection: 'App Features', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'App Features', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Stat Badges
    if (collections.includes('statBadges')) {
      updateProgress({ current: 'Stat Badges' });
      try {
        const { items: existing } = await statBadgesApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Stat Badges', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const badges = getStatBadges();
          let count = 0;
          for (const badge of badges) {
            await statBadgesApi.create(badge);
            count++;
          }
          progress.results.push({ collection: 'Stat Badges', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Stat Badges', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Natural Remedies
    if (collections.includes('naturalRemedies')) {
      updateProgress({ current: 'Natural Remedies' });
      try {
        const { items: existing } = await naturalRemediesApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Natural Remedies', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const remedies = getNaturalRemedies();
          let count = 0;
          for (const remedy of remedies) {
            await naturalRemediesApi.create(remedy);
            count++;
          }
          progress.results.push({ collection: 'Natural Remedies', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Natural Remedies', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Impact Stats
    if (collections.includes('impactStats')) {
      updateProgress({ current: 'Impact Stats' });
      try {
        const { items: existing } = await impactStatsApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Impact Stats', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const stats = getImpactStats();
          let count = 0;
          for (const stat of stats) {
            await impactStatsApi.create(stat);
            count++;
          }
          progress.results.push({ collection: 'Impact Stats', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Impact Stats', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Process Steps
    if (collections.includes('processSteps')) {
      updateProgress({ current: 'Process Steps' });
      try {
        const { items: existing } = await processStepsApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Process Steps', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const steps = getProcessSteps();
          let count = 0;
          for (const step of steps) {
            await processStepsApi.create(step);
            count++;
          }
          progress.results.push({ collection: 'Process Steps', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Process Steps', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Navigation Items
    if (collections.includes('navigation')) {
      updateProgress({ current: 'Navigation Items' });
      try {
        const { items: existing } = await navigationApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Navigation Items', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const navItems = getNavigationItems();
          let count = 0;
          for (const item of navItems) {
            await navigationApi.create(item);
            count++;
          }
          progress.results.push({ collection: 'Navigation Items', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Navigation Items', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Laws of Nature
    if (collections.includes('lawsOfNature')) {
      updateProgress({ current: 'Laws of Nature' });
      try {
        const { items: existing } = await lawsOfNatureApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Laws of Nature', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const laws = getLawsOfNature();
          let count = 0;
          for (const law of laws) {
            await lawsOfNatureApi.create(law);
            count++;
          }
          progress.results.push({ collection: 'Laws of Nature', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Laws of Nature', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Policy Pages
    if (collections.includes('policies')) {
      updateProgress({ current: 'Policy Pages' });
      try {
        const { items: existing } = await policiesApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Policy Pages', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const policies = getPolicyPages();
          let count = 0;
          for (const policy of policies) {
            await policiesApi.create(policy as any);
            count++;
          }
          progress.results.push({ collection: 'Policy Pages', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Policy Pages', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    // Seed Residential Packages
    if (collections.includes('residentialPackages')) {
      updateProgress({ current: 'Residential Packages' });
      try {
        const { items: existing } = await residentialPackagesApi.list();
        if (existing.length > 0 && skipExisting) {
          progress.results.push({ collection: 'Residential Packages', count: 0, status: 'skipped', message: `${existing.length} already exist` });
        } else {
          const packages = getResidentialPackages();
          let count = 0;
          for (const pkg of packages) {
            await residentialPackagesApi.create(pkg);
            count++;
          }
          progress.results.push({ collection: 'Residential Packages', count, status: 'success' });
        }
      } catch (err) {
        progress.results.push({ collection: 'Residential Packages', count: 0, status: 'error', message: String(err) });
      }
      updateProgress({ completed: progress.completed + 1 });
    }

    updateProgress({ status: 'success', current: 'Complete!' });
    return progress;
  } catch (err) {
    updateProgress({ status: 'error', error: String(err) });
    return progress;
  }
}

/**
 * Check which collections already have data
 */
export async function checkExistingContent(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};

  try {
    const settings = await siteSettingsApi.get();
    counts['settings'] = settings ? 1 : 0;
  } catch {
    counts['settings'] = 0;
  }

  try {
    const { items } = await heroSlidesApi.list();
    counts['heroSlides'] = items.length;
  } catch {
    counts['heroSlides'] = 0;
  }

  try {
    const { items } = await testimonialsApi.list();
    counts['testimonials'] = items.length;
  } catch {
    counts['testimonials'] = 0;
  }

  try {
    const { items } = await faqsApi.list();
    counts['faqs'] = items.length;
  } catch {
    counts['faqs'] = 0;
  }

  try {
    const { items } = await healthFocusAreasApi.list();
    counts['healthFocusAreas'] = items.length;
  } catch {
    counts['healthFocusAreas'] = 0;
  }

  try {
    const { items } = await healthConditionsApi.list();
    counts['healthConditions'] = items.length;
  } catch {
    counts['healthConditions'] = 0;
  }

  try {
    const { items } = await wisdomVideosApi.list();
    counts['wisdomVideos'] = items.length;
  } catch {
    counts['wisdomVideos'] = 0;
  }

  try {
    const { items } = await appFeaturesApi.list();
    counts['appFeatures'] = items.length;
  } catch {
    counts['appFeatures'] = 0;
  }

  try {
    const { items } = await statBadgesApi.list();
    counts['statBadges'] = items.length;
  } catch {
    counts['statBadges'] = 0;
  }

  try {
    const { items } = await naturalRemediesApi.list();
    counts['naturalRemedies'] = items.length;
  } catch {
    counts['naturalRemedies'] = 0;
  }

  try {
    const { items } = await impactStatsApi.list();
    counts['impactStats'] = items.length;
  } catch {
    counts['impactStats'] = 0;
  }

  try {
    const { items } = await processStepsApi.list();
    counts['processSteps'] = items.length;
  } catch {
    counts['processSteps'] = 0;
  }

  try {
    const { items } = await navigationApi.list();
    counts['navigation'] = items.length;
  } catch {
    counts['navigation'] = 0;
  }

  try {
    const { items } = await lawsOfNatureApi.list();
    counts['lawsOfNature'] = items.length;
  } catch {
    counts['lawsOfNature'] = 0;
  }

  try {
    const { items } = await policiesApi.list();
    counts['policies'] = items.length;
  } catch {
    counts['policies'] = 0;
  }

  try {
    const { items } = await residentialPackagesApi.list();
    counts['residentialPackages'] = items.length;
  } catch {
    counts['residentialPackages'] = 0;
  }

  return counts;
}
