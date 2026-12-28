// Site-wide SEO configuration

export const seoConfig = {
  siteName: 'Lifeline Wellness Institute',
  siteUrl: 'https://www.atlifeline.org',
  defaultTitle: 'Lifeline Wellness Institute | Transform Your Health',
  defaultDescription:
    'Transform your health with Lifeline Wellness Institute. Expert-guided wellness programs including KYH, TYH at home, SYH, and DYH. 20+ years of helping thousands achieve lasting wellness through natural lifestyle transformation.',
  defaultImage: 'https://www.atlifeline.org/og-image.jpg',
  locale: 'en_US',

  // Organization info
  organization: {
    name: 'Lifeline Wellness Institute',
    legalName: 'Lifeline Wellness Institute LLC',
    // The dark-text logo (600 x 273): /logo.png is white text, invisible on white backgrounds.
    logo: 'https://www.atlifeline.org/logo-dark.png',
    logoWidth: 600,
    logoHeight: 273,
    description:
      'A leading wellness institution providing transformative health programs for over 20 years. We offer personalized programs including Know Your Health (KYH), Transform Your Health (TYH at home), Sustain Your Health (SYH), and Detox Your Health (DYH).',
    foundingDate: '2002',
    email: 'cs@atlifeline.org',
    telephone: '+1-309-289-2150',
    priceRange: '$$',
  },

  // Physical address
  address: {
    streetAddress: '407 N Hebard St',
    streetAddress2: '', // Apt/Suite if any
    city: 'Knoxville',
    state: 'IL',
    postalCode: '61448',
    country: 'US',
  },

  // Geo coordinates
  geo: {
    latitude: 40.9129,
    longitude: -90.2815,
  },

  // Business hours
  openingHours: [
    'Mo-Fr 09:00-17:00',
  ],

  // Social media links
  socialLinks: [
    'https://www.facebook.com/lifelinewellnessinstitute',
    'https://www.instagram.com/lifelinewellnessinstitute',
    'https://www.youtube.com/@lifelinewellnessinstitute',
    'https://www.linkedin.com/company/lifeline-wellness-institute-knoxville',
    'https://www.wikidata.org/wiki/Q142083815',
  ],

  // Keywords
  defaultKeywords: [
    'wellness',
    'health transformation',
    'detox',
    'lifestyle change',
    'holistic health',
    'Lifeline Wellness',
    'weight loss',
    'natural healing',
    'wellness programs',
    'health coaching',
  ],
};

// Page-specific SEO configurations
export const pageSEO: Record<string, { title: string; description: string; keywords?: string[] }> = {
  '/': {
    title: 'Natural Wellness Center | Lifeline Wellness Institute',
    description:
      'Discover Lifeline, a natural wellness center offering whole-food, natural and plant-based wellness programs at home and through residential stays.',
  },
  '/programs': {
    title: 'Wellness Programs at Home & Residential | Lifeline',
    description:
      'Explore Lifeline wellness programs built around whole-food, natural and plant-based approaches, with guided support at home or through residential stays.',
    keywords: ['wellness programs', 'health programs', 'KYH', 'TYH at home', 'SYH', 'DYH', 'lifestyle transformation'],
  },
  '/store': {
    title: 'Wellness Products & Natural Supplements | Lifeline Store',
    description:
      'Shop curated wellness products to support your health transformation: quality supplements, health foods, and wellness essentials from Lifeline.',
    keywords: ['wellness products', 'health supplements', 'natural products', 'wellness store'],
  },
  '/about': {
    title: 'About Us | Lifeline Wellness Institute',
    description:
      'Learn about Lifeline Wellness Institute\'s 20+ year mission to transform lives through holistic health programs, our team, and our approach to lasting wellness.',
    keywords: ['about lifeline', 'wellness mission', 'health philosophy', 'holistic approach'],
  },
  '/contact': {
    title: 'Contact Us | Lifeline Wellness Institute',
    description:
      'Get in touch with Lifeline Wellness Institute. Schedule a consultation, ask questions about our programs, or visit our campus in Knoxville, Illinois.',
    keywords: ['contact lifeline', 'wellness consultation', 'health inquiry'],
  },
  '/quiz': {
    title: 'Wellness Assessment Quiz | Lifeline Wellness Institute',
    description:
      'Take our free wellness assessment to discover your current health status and get personalized program recommendations. Start your transformation journey today.',
    keywords: ['wellness quiz', 'health assessment', 'wellness evaluation'],
  },
  '/testimonials': {
    title: 'Real Health Transformations | Lifeline Wellness Institute',
    description:
      'Read inspiring success stories from thousands who have transformed their health with Lifeline Wellness Institute. Real results from real people.',
    keywords: ['testimonials', 'success stories', 'health transformations', 'client reviews'],
  },
  '/facilities': {
    title: 'Wellness Retreat Campus in Knoxville, IL | Lifeline',
    description:
      'Tour our state-of-the-art wellness campus in Knoxville, Illinois. Modern facilities designed for your comfort and optimal health transformation.',
    keywords: ['wellness campus', 'facilities', 'Knoxville Illinois', 'retreat center'],
  },
  '/pricing': {
    title: 'Program Pricing | Lifeline Wellness Institute',
    description:
      'View transparent pricing for all Lifeline Wellness programs. Flexible payment options and packages available for your health investment.',
    keywords: ['wellness pricing', 'program costs', 'health investment'],
  },
  '/login': {
    title: 'Login | Lifeline Wellness Institute',
    description: 'Access your Lifeline Wellness Institute account to track your progress, manage orders, and connect with your wellness community.',
  },
  '/signup': {
    title: 'Create Account | Lifeline Wellness Institute',
    description: 'Join the Lifeline Wellness community. Create your account to access programs, track progress, and begin your health transformation.',
  },
  '/workshops': {
    title: 'Workshops | Lifeline Wellness Institute',
    description: 'Join our live and upcoming wellness workshops. Expert-led sessions on health transformation, nutrition, detox, and holistic wellbeing.',
    keywords: ['workshops', 'wellness workshops', 'live workshops', 'health webinars', 'wellness sessions'],
  },
  '/how-it-works': {
    title: 'How It Works: Step-by-Step Guide | Lifeline Wellness',
    description: 'Learn how Lifeline Wellness programs work, from your first assessment through transformation and ongoing support: the step-by-step process to better health.',
    keywords: ['how it works', 'wellness process', 'health transformation steps', 'program guide'],
  },
  '/assessments': {
    title: 'Health Assessments & Wellness Evaluations | Lifeline',
    description: 'Discover our comprehensive health assessments including Self Care, Joy Care, Haemo Care, and Fit Care evaluations for a complete wellness picture.',
    keywords: ['health assessments', 'wellness evaluation', 'health checkup', 'holistic assessment'],
  },
  '/care-partners': {
    title: 'Become a Care Partner | Lifeline Wellness Institute',
    description: 'Become a Lifeline Care Partner: deliver proven root-cause wellness programs in your own practice. We hand you the programs, tech, training, and products.',
    keywords: ['care partners', 'wellness advocate', 'health coaching', 'wellness certification'],
  },
  '/laws-of-nature': {
    title: 'Laws of Nature: Timeless Health Principles | Lifeline',
    description: 'Explore the fundamental laws of nature that guide our approach to wellness. Timeless principles for nutrition, movement, rest, and holistic health.',
    keywords: ['laws of nature', 'health principles', 'natural wellness', 'holistic living'],
  },
  '/app': {
    title: 'WellM Wellness App: Track Your Health Journey | Lifeline',
    description: 'Download the WellM wellness app to track your health journey, get personalized meal plans, connect with care partners, and stay on track with your goals.',
    keywords: ['wellness app', 'health tracking', 'WellM app', 'wellness journey'],
  },
  '/assessment': {
    title: 'Free Selfcare Assessment: Your Wellness Score | Lifeline',
    description:
      'Take a free 5-minute assessment of your selfcare habits across 9 key wellness domains and get your personal wellness report from Lifeline Wellness Institute.',
  },
};

// Helper function to get page SEO
export function getPageSEO(pathname: string) {
  // Check for exact match
  if (pageSEO[pathname]) {
    return pageSEO[pathname];
  }

  // Check for prefix matches (e.g., /programs/kyh should use /programs config as fallback)
  const pathParts = pathname.split('/').filter(Boolean);
  if (pathParts.length > 1) {
    const basePath = '/' + pathParts[0];
    if (pageSEO[basePath]) {
      return pageSEO[basePath];
    }
  }

  // Return default
  return {
    title: seoConfig.defaultTitle,
    description: seoConfig.defaultDescription,
    keywords: seoConfig.defaultKeywords,
  };
}
