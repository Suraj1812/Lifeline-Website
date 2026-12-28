/**
 * Site Content Context
 *
 * Global provider for site content with caching and fallback to constants.
 * Loads critical content on app initialization and provides hooks for components.
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  siteSettingsApi,
  heroSlidesApi,
  testimonialsApi,
  faqsApi,
  healthFocusAreasApi,
  healthConditionsApi,
  wisdomVideosApi,
  navigationApi,
  appFeaturesApi,
  statBadgesApi,
  lawsOfNatureApi,
  processStepsApi,
  pageContentApi,
  naturalRemediesApi,
  impactStatsApi,
} from '../services/firestoreSiteContent';
import {
  SiteSettings,
  HeroSlide,
  Testimonial,
  FAQ,
  HealthFocusArea,
  HealthCondition,
  WisdomVideo,
  NavigationItem,
  AppFeature,
  StatBadge,
  LawOfNature,
  ProcessStep,
  PageContent,
  NaturalRemedy,
  ImpactStat,
} from '../types/siteContent';
import {
  HERO_SLIDES,
  TESTIMONIALS,
  FAQS,
  HEALTH_FOCUS_AREAS,
  APP_FEATURES,
  CONTACT_INFO,
  LAWS_OF_NATURE,
  PROCESS_STEPS,
} from '../constants';
import { HEALTH_CONDITIONS, getConditionBySlug } from '../constants/healthConditions';
import { HealthCondition as HealthConditionConstant } from '../types/healthCondition';

// ============================================================================
// CONSTANTS FALLBACK CONVERTERS
// ============================================================================

/**
 * Convert constant hero slides to HeroSlide type
 */
const convertHeroSlides = (): HeroSlide[] => {
  return HERO_SLIDES.map((slide, index) => ({
    id: `hero_${slide.id}`,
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
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
};

/**
 * Convert constant testimonials to Testimonial type
 */
const convertTestimonials = (): Testimonial[] => {
  return TESTIMONIALS.map((t, index) => ({
    id: `testimonial_${t.id}`,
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
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
};

/**
 * Convert constant FAQs to FAQ type
 */
const convertFAQs = (): FAQ[] => {
  return FAQS.map((faq, index) => ({
    id: `faq_${index}`,
    order: index,
    isActive: true,
    question: faq.question,
    answer: faq.answer,
    category: 'general' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
};

/**
 * Convert constant health focus areas to HealthFocusArea type
 */
const convertHealthFocusAreas = (): HealthFocusArea[] => {
  return HEALTH_FOCUS_AREAS.map((area, index) => ({
    id: `health_${area.id}`,
    slug: area.programLink.split('/').pop() || '',
    order: index,
    isActive: true,
    title: area.title,
    description: area.description,
    icon: area.icon as HealthFocusArea['icon'],
    color: area.color,
    programLink: area.programLink,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
};

/**
 * Convert constant app features to AppFeature type
 */
const convertAppFeatures = (): AppFeature[] => {
  return APP_FEATURES.map((feature, index) => ({
    id: `feature_${index}`,
    order: index,
    isActive: true,
    title: feature.title,
    description: feature.description,
    icon: feature.icon,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
};

/**
 * Get default site settings from constants
 */
const getDefaultSiteSettings = (): SiteSettings => ({
  id: 'global',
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
    facebook: 'https://facebook.com/lifelinewellnessinstitute',
    instagram: 'https://instagram.com/lifelinewellnessinstitute',
    youtube: 'https://youtube.com/@lifelinewellnessinstitute',
  },
  seo: {
    defaultTitle: 'Lifeline Wellness Institute | Transform Your Health Naturally',
    defaultDescription: 'Discover lifestyle-based programs for lasting health transformation. 20+ years of helping thousands transform their lives.',
  },
  features: {
    showStore: false,
    showChat: true,
    maintenanceMode: false,
    showGoogleTranslate: true,
    dyhStorePromo: false,
    siteWideStories: false,
  },
  updatedAt: new Date().toISOString(),
});

/**
 * Convert constant laws of nature to LawOfNature type
 */
const convertLawsOfNature = (): LawOfNature[] => {
  return LAWS_OF_NATURE.map((law, index) => ({
    id: `law_${law.number}`,
    order: index,
    isActive: true,
    number: law.number,
    name: law.name,
    description: law.description,
    icon: law.icon,
    color: law.color,
    image: (law as any).image,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
};

/**
 * Convert constant process steps to ProcessStep type
 */
const convertProcessSteps = (): ProcessStep[] => {
  return PROCESS_STEPS.map((step, index) => ({
    id: `step_${step.step}`,
    order: index,
    isActive: true,
    step: step.step,
    title: step.title,
    subtitle: step.subtitle,
    description: step.description,
    features: step.features,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
};

/**
 * Get default stat badges
 */
const getDefaultStatBadges = (): StatBadge[] => [
  { id: 'stat_1', order: 0, isActive: true, icon: 'calendar', value: '20+', label: 'Years', sublabel: 'Of Transforming Lives', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: 'stat_2', order: 1, isActive: true, icon: 'users', value: 'Thousands', label: 'Served', sublabel: 'Lives Changed Globally', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: 'stat_3', order: 2, isActive: true, icon: 'handshake', value: 'Human', label: 'Coach-in-the-Loop', sublabel: 'Real Support, Real Results', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: 'stat_4', order: 3, isActive: true, icon: 'chart', value: '100%', label: 'Transparent', sublabel: 'Measurable Outcomes', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
];

/**
 * Convert constant health condition to HealthCondition type
 */
const convertHealthCondition = (condition: HealthConditionConstant, index: number): HealthCondition => ({
  id: `condition_${condition.slug}`,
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
  heroCTA: condition.heroCTA,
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
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

/**
 * Convert all constant health conditions to HealthCondition type
 */
const convertHealthConditions = (): HealthCondition[] => {
  return Object.values(HEALTH_CONDITIONS).map((condition, index) =>
    convertHealthCondition(condition, index)
  );
};

/**
 * Get a single health condition from constants by slug
 */
const getHealthConditionFromConstants = (slug: string): HealthCondition | null => {
  const condition = getConditionBySlug(slug);
  if (!condition) return null;
  return convertHealthCondition(condition, 0);
};

// ============================================================================
// CACHE CONFIGURATION
// ============================================================================

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const CACHE_KEY_PREFIX = 'lwi_content_';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

// Session storage cache helpers
function getCached<T>(key: string): T | null {
  try {
    const cached = sessionStorage.getItem(CACHE_KEY_PREFIX + key);
    if (!cached) return null;
    const entry: CacheEntry<T> = JSON.parse(cached);
    if (Date.now() - entry.timestamp > CACHE_DURATION) {
      sessionStorage.removeItem(CACHE_KEY_PREFIX + key);
      return null;
    }
    return entry.data;
  } catch {
    return null;
  }
}

function setCache<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = { data, timestamp: Date.now() };
    sessionStorage.setItem(CACHE_KEY_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Ignore storage errors
  }
}

function clearCache(key?: string): void {
  try {
    if (key) {
      sessionStorage.removeItem(CACHE_KEY_PREFIX + key);
    } else {
      // Clear all site content cache
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith(CACHE_KEY_PREFIX))
        .forEach((k) => sessionStorage.removeItem(k));
    }
  } catch {
    // Ignore storage errors
  }
}

// ============================================================================
// CONTEXT TYPES
// ============================================================================

interface SiteContentState {
  // Data
  settings: SiteSettings | null;
  heroSlides: HeroSlide[];
  testimonials: Testimonial[];
  faqs: FAQ[];
  healthFocusAreas: HealthFocusArea[];
  healthConditions: HealthCondition[];
  wisdomVideos: WisdomVideo[];
  navigation: NavigationItem[];
  appFeatures: AppFeature[];
  statBadges: StatBadge[];
  lawsOfNature: LawOfNature[];
  processSteps: ProcessStep[];
  naturalRemedies: NaturalRemedy[];
  impactStats: ImpactStat[];

  // Loading states
  loading: boolean;
  settingsLoading: boolean;
  heroSlidesLoading: boolean;
  testimonialsLoading: boolean;
  faqsLoading: boolean;
  healthAreasLoading: boolean;
  healthConditionsLoading: boolean;
  wisdomVideosLoading: boolean;
  navigationLoading: boolean;
  appFeaturesLoading: boolean;
  statBadgesLoading: boolean;
  lawsOfNatureLoading: boolean;
  processStepsLoading: boolean;
  naturalRemediesLoading: boolean;
  impactStatsLoading: boolean;

  // Error states
  error: string | null;

  // Source tracking
  isFromFirestore: boolean;

  // Actions
  refetch: () => Promise<void>;
  refetchSettings: () => Promise<void>;
  refetchHeroSlides: () => Promise<void>;
  refetchTestimonials: () => Promise<void>;
  refetchFAQs: () => Promise<void>;
  refetchHealthAreas: () => Promise<void>;
  refetchHealthConditions: () => Promise<void>;
  refetchWisdomVideos: () => Promise<void>;
  refetchNavigation: () => Promise<void>;
  refetchAppFeatures: () => Promise<void>;
  refetchStatBadges: () => Promise<void>;
  refetchLawsOfNature: () => Promise<void>;
  refetchProcessSteps: () => Promise<void>;
  refetchNaturalRemedies: () => Promise<void>;
  refetchImpactStats: () => Promise<void>;
  invalidateCache: (key?: string) => void;

  // Page content helpers
  getPageContent: (slug: string) => Promise<PageContent | null>;

  // Health condition specific helpers
  getHealthCondition: (slug: string) => Promise<HealthCondition | null>;
}

const SiteContentContext = createContext<SiteContentState | null>(null);

// ============================================================================
// PROVIDER
// ============================================================================

export type SiteContentPreloadKey =
  | 'settings'
  | 'heroSlides'
  | 'testimonials'
  | 'faqs'
  | 'healthAreas'
  | 'healthConditions'
  | 'wisdomVideos'
  | 'navigation'
  | 'appFeatures'
  | 'statBadges'
  | 'lawsOfNature'
  | 'processSteps'
  | 'naturalRemedies'
  | 'impactStats';

interface SiteContentProviderProps {
  children: React.ReactNode;
  // Collections to load on mount. Defaults to all of them; collections left out are not fetched
  // (e.g. the blog pages' site chrome only needs settings and navigation).
  preload?: SiteContentPreloadKey[];
  // Navigation to start with, and to keep if loading it finds none: the blog pages pass the CMS navigation their
  // server-rendered navbar already shows, so the React Navbar never swaps in the built-in menu.
  initialNavigation?: NavigationItem[];
}

export function SiteContentProvider({ children, preload, initialNavigation }: SiteContentProviderProps) {
  // Data states
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [faqs, setFAQs] = useState<FAQ[]>([]);
  const [healthFocusAreas, setHealthFocusAreas] = useState<HealthFocusArea[]>([]);
  const [healthConditions, setHealthConditions] = useState<HealthCondition[]>([]);
  const [wisdomVideos, setWisdomVideos] = useState<WisdomVideo[]>([]);
  const [navigation, setNavigation] = useState<NavigationItem[]>(initialNavigation ?? []);
  const initialNavigationRef = useRef(initialNavigation);
  const [appFeatures, setAppFeatures] = useState<AppFeature[]>([]);
  const [statBadges, setStatBadges] = useState<StatBadge[]>([]);
  const [lawsOfNature, setLawsOfNature] = useState<LawOfNature[]>([]);
  const [processSteps, setProcessSteps] = useState<ProcessStep[]>([]);
  const [naturalRemedies, setNaturalRemedies] = useState<NaturalRemedy[]>([]);
  const [impactStats, setImpactStats] = useState<ImpactStat[]>([]);

  // Loading states
  const [loading, setLoading] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [heroSlidesLoading, setHeroSlidesLoading] = useState(true);
  const [testimonialsLoading, setTestimonialsLoading] = useState(true);
  const [faqsLoading, setFAQsLoading] = useState(true);
  const [healthAreasLoading, setHealthAreasLoading] = useState(true);
  const [healthConditionsLoading, setHealthConditionsLoading] = useState(true);
  const [wisdomVideosLoading, setWisdomVideosLoading] = useState(true);
  const [navigationLoading, setNavigationLoading] = useState(true);
  const [appFeaturesLoading, setAppFeaturesLoading] = useState(true);
  const [statBadgesLoading, setStatBadgesLoading] = useState(true);
  const [lawsOfNatureLoading, setLawsOfNatureLoading] = useState(true);
  const [processStepsLoading, setProcessStepsLoading] = useState(true);
  const [naturalRemediesLoading, setNaturalRemediesLoading] = useState(true);
  const [impactStatsLoading, setImpactStatsLoading] = useState(true);

  // Error and source tracking
  const [error, setError] = useState<string | null>(null);
  const [isFromFirestore, setIsFromFirestore] = useState(false);

  // Fetch functions
  const fetchSettings = useCallback(async () => {
    setSettingsLoading(true);
    try {
      // Check cache first
      const cached = getCached<SiteSettings>('settings');
      if (cached) {
        setSettings(cached);
        setSettingsLoading(false);
        return;
      }

      const data = await siteSettingsApi.get();
      if (data) {
        setSettings(data);
        setCache('settings', data);
        setIsFromFirestore(true);
      } else {
        setSettings(getDefaultSiteSettings());
      }
    } catch (err) {
      console.error('Error fetching site settings:', err);
      setSettings(getDefaultSiteSettings());
    } finally {
      setSettingsLoading(false);
    }
  }, []);

  const fetchHeroSlides = useCallback(async () => {
    setHeroSlidesLoading(true);
    try {
      const cached = getCached<HeroSlide[]>('heroSlides');
      if (cached) {
        setHeroSlides(cached);
        setHeroSlidesLoading(false);
        return;
      }

      const { items } = await heroSlidesApi.list({ isActive: true });
      if (items.length > 0) {
        setHeroSlides(items);
        setCache('heroSlides', items);
        setIsFromFirestore(true);
      } else {
        setHeroSlides(convertHeroSlides());
      }
    } catch (err) {
      console.error('Error fetching hero slides:', err);
      setHeroSlides(convertHeroSlides());
    } finally {
      setHeroSlidesLoading(false);
    }
  }, []);

  const fetchTestimonials = useCallback(async () => {
    setTestimonialsLoading(true);
    try {
      const cached = getCached<Testimonial[]>('testimonials');
      if (cached) {
        setTestimonials(cached);
        setTestimonialsLoading(false);
        return;
      }

      const { items } = await testimonialsApi.list({ isActive: true });
      if (items.length > 0) {
        setTestimonials(items);
        setCache('testimonials', items);
        setIsFromFirestore(true);
      } else {
        setTestimonials(convertTestimonials());
      }
    } catch (err) {
      console.error('Error fetching testimonials:', err);
      setTestimonials(convertTestimonials());
    } finally {
      setTestimonialsLoading(false);
    }
  }, []);

  const fetchFAQs = useCallback(async () => {
    setFAQsLoading(true);
    try {
      const cached = getCached<FAQ[]>('faqs');
      if (cached) {
        setFAQs(cached);
        setFAQsLoading(false);
        return;
      }

      const { items } = await faqsApi.list({ isActive: true });
      if (items.length > 0) {
        setFAQs(items);
        setCache('faqs', items);
        setIsFromFirestore(true);
      } else {
        setFAQs(convertFAQs());
      }
    } catch (err) {
      console.error('Error fetching FAQs:', err);
      setFAQs(convertFAQs());
    } finally {
      setFAQsLoading(false);
    }
  }, []);

  const fetchHealthAreas = useCallback(async () => {
    setHealthAreasLoading(true);
    try {
      const cached = getCached<HealthFocusArea[]>('healthAreas');
      if (cached) {
        setHealthFocusAreas(cached);
        setHealthAreasLoading(false);
        return;
      }

      const { items } = await healthFocusAreasApi.list({ isActive: true });
      if (items.length > 0) {
        setHealthFocusAreas(items);
        setCache('healthAreas', items);
        setIsFromFirestore(true);
      } else {
        setHealthFocusAreas(convertHealthFocusAreas());
      }
    } catch (err) {
      console.error('Error fetching health focus areas:', err);
      setHealthFocusAreas(convertHealthFocusAreas());
    } finally {
      setHealthAreasLoading(false);
    }
  }, []);

  const fetchHealthConditions = useCallback(async () => {
    setHealthConditionsLoading(true);
    try {
      const cached = getCached<HealthCondition[]>('healthConditions');
      if (cached) {
        setHealthConditions(cached);
        setHealthConditionsLoading(false);
        return;
      }

      const { items } = await healthConditionsApi.list({ isActive: true });
      if (items.length > 0) {
        setHealthConditions(items);
        setCache('healthConditions', items);
        setIsFromFirestore(true);
      } else {
        // Fallback to static constants
        setHealthConditions(convertHealthConditions());
      }
    } catch (err) {
      console.error('Error fetching health conditions:', err);
      setHealthConditions(convertHealthConditions());
    } finally {
      setHealthConditionsLoading(false);
    }
  }, []);

  const fetchWisdomVideos = useCallback(async () => {
    setWisdomVideosLoading(true);
    try {
      const cached = getCached<WisdomVideo[]>('wisdomVideos');
      if (cached) {
        setWisdomVideos(cached);
        setWisdomVideosLoading(false);
        return;
      }

      const { items } = await wisdomVideosApi.list({ isActive: true });
      if (items.length > 0) {
        setWisdomVideos(items);
        setCache('wisdomVideos', items);
        setIsFromFirestore(true);
      } else {
        // No fallback for wisdom videos - they're optional
        setWisdomVideos([]);
      }
    } catch (err) {
      console.error('Error fetching wisdom videos:', err);
      setWisdomVideos([]);
    } finally {
      setWisdomVideosLoading(false);
    }
  }, []);

  const fetchNavigation = useCallback(async () => {
    setNavigationLoading(true);
    try {
      const cached = getCached<NavigationItem[]>('navigation');
      if (cached) {
        setNavigation(cached);
        setNavigationLoading(false);
        return;
      }

      const { items } = await navigationApi.list({ isActive: true });
      if (items.length > 0) {
        setNavigation(items);
        setCache('navigation', items);
        setIsFromFirestore(true);
      } else {
        // No fallback for navigation - will use hardcoded navigation
        setNavigation(initialNavigationRef.current ?? []);
      }
    } catch (err) {
      console.error('Error fetching navigation:', err);
      setNavigation(initialNavigationRef.current ?? []);
    } finally {
      setNavigationLoading(false);
    }
  }, []);

  const fetchAppFeatures = useCallback(async () => {
    setAppFeaturesLoading(true);
    try {
      const cached = getCached<AppFeature[]>('appFeatures');
      if (cached) {
        setAppFeatures(cached);
        setAppFeaturesLoading(false);
        return;
      }

      const { items } = await appFeaturesApi.list({ isActive: true });
      if (items.length > 0) {
        setAppFeatures(items);
        setCache('appFeatures', items);
        setIsFromFirestore(true);
      } else {
        setAppFeatures(convertAppFeatures());
      }
    } catch (err) {
      console.error('Error fetching app features:', err);
      setAppFeatures(convertAppFeatures());
    } finally {
      setAppFeaturesLoading(false);
    }
  }, []);

  const fetchStatBadges = useCallback(async () => {
    setStatBadgesLoading(true);
    try {
      const cached = getCached<StatBadge[]>('statBadges');
      if (cached) {
        setStatBadges(cached);
        setStatBadgesLoading(false);
        return;
      }

      const { items } = await statBadgesApi.list({ isActive: true });
      if (items.length > 0) {
        setStatBadges(items);
        setCache('statBadges', items);
        setIsFromFirestore(true);
      } else {
        setStatBadges(getDefaultStatBadges());
      }
    } catch (err) {
      console.error('Error fetching stat badges:', err);
      setStatBadges(getDefaultStatBadges());
    } finally {
      setStatBadgesLoading(false);
    }
  }, []);

  const fetchLawsOfNature = useCallback(async () => {
    setLawsOfNatureLoading(true);
    try {
      const cached = getCached<LawOfNature[]>('lawsOfNature');
      if (cached) {
        setLawsOfNature(cached);
        setLawsOfNatureLoading(false);
        return;
      }

      const { items } = await lawsOfNatureApi.list({ isActive: true });
      if (items.length > 0) {
        setLawsOfNature(items);
        setCache('lawsOfNature', items);
        setIsFromFirestore(true);
      } else {
        setLawsOfNature(convertLawsOfNature());
      }
    } catch (err) {
      console.error('Error fetching laws of nature:', err);
      setLawsOfNature(convertLawsOfNature());
    } finally {
      setLawsOfNatureLoading(false);
    }
  }, []);

  const fetchProcessSteps = useCallback(async () => {
    setProcessStepsLoading(true);
    try {
      const cached = getCached<ProcessStep[]>('processSteps');
      if (cached) {
        const uniqueCached = cached.reduce<ProcessStep[]>((acc, item) => {
          if (!acc.some(s => s.step === item.step)) acc.push(item);
          return acc;
        }, []);
        setProcessSteps(uniqueCached);
        setProcessStepsLoading(false);
        return;
      }

      const { items } = await processStepsApi.list({ isActive: true });
      // Deduplicate by step number (in case of duplicate Firestore docs)
      const uniqueItems = items.reduce<ProcessStep[]>((acc, item) => {
        if (!acc.some(s => s.step === item.step)) acc.push(item);
        return acc;
      }, []);
      if (uniqueItems.length > 0) {
        setProcessSteps(uniqueItems);
        setCache('processSteps', uniqueItems);
        setIsFromFirestore(true);
      } else {
        setProcessSteps(convertProcessSteps());
      }
    } catch (err) {
      console.error('Error fetching process steps:', err);
      setProcessSteps(convertProcessSteps());
    } finally {
      setProcessStepsLoading(false);
    }
  }, []);

  const fetchNaturalRemedies = useCallback(async () => {
    setNaturalRemediesLoading(true);
    try {
      const cached = getCached<NaturalRemedy[]>('naturalRemedies');
      if (cached) {
        setNaturalRemedies(cached);
        setNaturalRemediesLoading(false);
        return;
      }

      const { items } = await naturalRemediesApi.list({ isActive: true });
      if (items.length > 0) {
        setNaturalRemedies(items);
        setCache('naturalRemedies', items);
        setIsFromFirestore(true);
      } else {
        // No fallback - admin needs to seed data
        setNaturalRemedies([]);
      }
    } catch (err) {
      console.error('Error fetching natural remedies:', err);
      setNaturalRemedies([]);
    } finally {
      setNaturalRemediesLoading(false);
    }
  }, []);

  const fetchImpactStats = useCallback(async () => {
    setImpactStatsLoading(true);
    try {
      const cached = getCached<ImpactStat[]>('impactStats');
      if (cached) {
        setImpactStats(cached);
        setImpactStatsLoading(false);
        return;
      }

      const { items } = await impactStatsApi.list({ isActive: true });
      if (items.length > 0) {
        setImpactStats(items);
        setCache('impactStats', items);
        setIsFromFirestore(true);
      } else {
        // No fallback - admin needs to seed data
        setImpactStats([]);
      }
    } catch (err) {
      console.error('Error fetching impact stats:', err);
      setImpactStats([]);
    } finally {
      setImpactStatsLoading(false);
    }
  }, []);

  // Get page content by slug (with caching)
  const getPageContent = useCallback(async (slug: string): Promise<PageContent | null> => {
    // Check cache
    const cacheKey = `pageContent_${slug}`;
    const cached = getCached<PageContent>(cacheKey);
    if (cached) return cached;

    // Fetch from Firestore
    try {
      const page = await pageContentApi.getBySlug(slug);
      if (page) {
        setCache(cacheKey, page);
        return page;
      }
    } catch (err) {
      console.error('Error fetching page content:', err);
    }

    return null;
  }, []);

  // Get single health condition by slug (with caching and fallback)
  const getHealthCondition = useCallback(async (slug: string): Promise<HealthCondition | null> => {
    // Check if we already have it in state
    const fromState = healthConditions.find((c) => c.slug === slug);
    if (fromState) return fromState;

    // Check cache
    const cacheKey = `healthCondition_${slug}`;
    const cached = getCached<HealthCondition>(cacheKey);
    if (cached) return cached;

    // Fetch from Firestore
    try {
      const condition = await healthConditionsApi.getBySlug(slug);
      if (condition) {
        setCache(cacheKey, condition);
        return condition;
      }
    } catch (err) {
      console.error('Error fetching health condition:', err);
    }

    // Fallback to constants
    return getHealthConditionFromConstants(slug);
  }, [healthConditions]);

  // Fetch all content
  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      await Promise.all([
        fetchSettings(),
        fetchHeroSlides(),
        fetchTestimonials(),
        fetchFAQs(),
        fetchHealthAreas(),
        fetchHealthConditions(),
        fetchWisdomVideos(),
        fetchNavigation(),
        fetchAppFeatures(),
        fetchStatBadges(),
        fetchLawsOfNature(),
        fetchProcessSteps(),
        fetchNaturalRemedies(),
        fetchImpactStats(),
      ]);
    } catch (err) {
      console.error('Error fetching site content:', err);
      setError('Failed to load some content');
    } finally {
      setLoading(false);
    }
  }, [
    fetchSettings,
    fetchHeroSlides,
    fetchTestimonials,
    fetchFAQs,
    fetchHealthAreas,
    fetchHealthConditions,
    fetchWisdomVideos,
    fetchNavigation,
    fetchAppFeatures,
    fetchStatBadges,
    fetchLawsOfNature,
    fetchProcessSteps,
    fetchNaturalRemedies,
    fetchImpactStats,
  ]);

  // Invalidate cache
  const invalidateCache = useCallback((key?: string) => {
    clearCache(key);
  }, []);

  // Initial fetch on mount
  const preloadKeys = preload?.join(',');
  useEffect(() => {
    if (preloadKeys === undefined) {
      fetchAll();
      return;
    }
    const fetchers: Record<SiteContentPreloadKey, () => Promise<void>> = {
      settings: fetchSettings,
      heroSlides: fetchHeroSlides,
      testimonials: fetchTestimonials,
      faqs: fetchFAQs,
      healthAreas: fetchHealthAreas,
      healthConditions: fetchHealthConditions,
      wisdomVideos: fetchWisdomVideos,
      navigation: fetchNavigation,
      appFeatures: fetchAppFeatures,
      statBadges: fetchStatBadges,
      lawsOfNature: fetchLawsOfNature,
      processSteps: fetchProcessSteps,
      naturalRemedies: fetchNaturalRemedies,
      impactStats: fetchImpactStats,
    };
    const requested = preloadKeys.split(',');
    const keys = (Object.keys(fetchers) as SiteContentPreloadKey[]).filter((key) => requested.includes(key));
    setLoading(true);
    Promise.all(keys.map((key) => fetchers[key]())).finally(() => setLoading(false));
  }, [
    preloadKeys,
    fetchAll,
    fetchSettings,
    fetchHeroSlides,
    fetchTestimonials,
    fetchFAQs,
    fetchHealthAreas,
    fetchHealthConditions,
    fetchWisdomVideos,
    fetchNavigation,
    fetchAppFeatures,
    fetchStatBadges,
    fetchLawsOfNature,
    fetchProcessSteps,
    fetchNaturalRemedies,
    fetchImpactStats,
  ]);

  // Context value
  const value = useMemo<SiteContentState>(
    () => ({
      // Data
      settings,
      heroSlides,
      testimonials,
      faqs,
      healthFocusAreas,
      healthConditions,
      wisdomVideos,
      navigation,
      appFeatures,
      statBadges,
      lawsOfNature,
      processSteps,
      naturalRemedies,
      impactStats,

      // Loading states
      loading,
      settingsLoading,
      heroSlidesLoading,
      testimonialsLoading,
      faqsLoading,
      healthAreasLoading,
      healthConditionsLoading,
      wisdomVideosLoading,
      navigationLoading,
      appFeaturesLoading,
      statBadgesLoading,
      lawsOfNatureLoading,
      processStepsLoading,
      naturalRemediesLoading,
      impactStatsLoading,

      // Error and source
      error,
      isFromFirestore,

      // Actions
      refetch: fetchAll,
      refetchSettings: fetchSettings,
      refetchHeroSlides: fetchHeroSlides,
      refetchTestimonials: fetchTestimonials,
      refetchFAQs: fetchFAQs,
      refetchHealthAreas: fetchHealthAreas,
      refetchHealthConditions: fetchHealthConditions,
      refetchWisdomVideos: fetchWisdomVideos,
      refetchNavigation: fetchNavigation,
      refetchAppFeatures: fetchAppFeatures,
      refetchStatBadges: fetchStatBadges,
      refetchLawsOfNature: fetchLawsOfNature,
      refetchProcessSteps: fetchProcessSteps,
      refetchNaturalRemedies: fetchNaturalRemedies,
      refetchImpactStats: fetchImpactStats,
      invalidateCache,

      // Health condition helpers
      getHealthCondition,

      // Page content helpers
      getPageContent,
    }),
    [
      settings,
      heroSlides,
      testimonials,
      faqs,
      healthFocusAreas,
      healthConditions,
      wisdomVideos,
      navigation,
      appFeatures,
      statBadges,
      lawsOfNature,
      processSteps,
      naturalRemedies,
      impactStats,
      loading,
      settingsLoading,
      heroSlidesLoading,
      testimonialsLoading,
      faqsLoading,
      healthAreasLoading,
      healthConditionsLoading,
      wisdomVideosLoading,
      navigationLoading,
      appFeaturesLoading,
      statBadgesLoading,
      lawsOfNatureLoading,
      processStepsLoading,
      naturalRemediesLoading,
      impactStatsLoading,
      error,
      isFromFirestore,
      fetchAll,
      fetchSettings,
      fetchHeroSlides,
      fetchTestimonials,
      fetchFAQs,
      fetchHealthAreas,
      fetchHealthConditions,
      fetchWisdomVideos,
      fetchNavigation,
      fetchAppFeatures,
      fetchStatBadges,
      fetchLawsOfNature,
      fetchProcessSteps,
      fetchNaturalRemedies,
      fetchImpactStats,
      invalidateCache,
      getHealthCondition,
      getPageContent,
    ]
  );

  return <SiteContentContext.Provider value={value}>{children}</SiteContentContext.Provider>;
}

// ============================================================================
// HOOKS
// ============================================================================

/**
 * Use the full site content context
 */
export function useSiteContent(): SiteContentState {
  const context = useContext(SiteContentContext);
  if (!context) {
    throw new Error('useSiteContent must be used within a SiteContentProvider');
  }
  return context;
}

/**
 * Use site settings
 */
export function useSiteSettings() {
  const { settings, settingsLoading, refetchSettings, isFromFirestore } = useSiteContent();
  return {
    settings,
    loading: settingsLoading,
    refetch: refetchSettings,
    isFromFirestore,
  };
}

/**
 * Use hero slides
 */
export function useHeroSlides() {
  const { heroSlides, heroSlidesLoading, refetchHeroSlides, isFromFirestore } = useSiteContent();
  return {
    slides: heroSlides,
    loading: heroSlidesLoading,
    refetch: refetchHeroSlides,
    isFromFirestore,
  };
}

/**
 * Use testimonials
 */
export function useTestimonials(options?: { limit?: number; tags?: string[] }) {
  const { testimonials, testimonialsLoading, refetchTestimonials, isFromFirestore } = useSiteContent();

  const filtered = useMemo(() => {
    let result = [...testimonials];

    if (options?.tags && options.tags.length > 0) {
      result = result.filter((t) => t.tags?.some((tag) => options.tags?.includes(tag)));
    }

    if (options?.limit) {
      result = result.slice(0, options.limit);
    }

    return result;
  }, [testimonials, options?.limit, options?.tags]);

  return {
    testimonials: filtered,
    loading: testimonialsLoading,
    refetch: refetchTestimonials,
    isFromFirestore,
  };
}

/**
 * Use FAQs
 */
export function useFAQs(options?: { category?: string; page?: string }) {
  const { faqs, faqsLoading, refetchFAQs, isFromFirestore } = useSiteContent();

  const filtered = useMemo(() => {
    let result = [...faqs];

    if (options?.category) {
      result = result.filter((faq) => faq.category === options.category);
    }

    if (options?.page) {
      result = result.filter(
        (faq) => !faq.pages || faq.pages.length === 0 || faq.pages.includes(options.page!)
      );
    }

    return result;
  }, [faqs, options?.category, options?.page]);

  return {
    faqs: filtered,
    loading: faqsLoading,
    refetch: refetchFAQs,
    isFromFirestore,
  };
}

/**
 * Use health focus areas
 */
export function useHealthFocusAreas() {
  const { healthFocusAreas, healthAreasLoading, refetchHealthAreas, isFromFirestore } = useSiteContent();
  return {
    areas: healthFocusAreas,
    loading: healthAreasLoading,
    refetch: refetchHealthAreas,
    isFromFirestore,
  };
}

/**
 * Use all health conditions
 */
export function useHealthConditions() {
  const { healthConditions, healthConditionsLoading, refetchHealthConditions, isFromFirestore } = useSiteContent();
  return {
    conditions: healthConditions,
    loading: healthConditionsLoading,
    refetch: refetchHealthConditions,
    isFromFirestore,
  };
}

/**
 * Use a single health condition by slug
 */
export function useHealthCondition(slug: string) {
  const { healthConditions, healthConditionsLoading, getHealthCondition, isFromFirestore } = useSiteContent();
  const [condition, setCondition] = useState<HealthCondition | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // First check if we already have it in state
    const fromState = healthConditions.find((c) => c.slug === slug);
    if (fromState) {
      setCondition(fromState);
      setLoading(false);
      return;
    }

    // If not in state and conditions are still loading, wait
    if (healthConditionsLoading) {
      return;
    }

    // Otherwise fetch it
    setLoading(true);
    getHealthCondition(slug)
      .then((c) => {
        setCondition(c);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [slug, healthConditions, healthConditionsLoading, getHealthCondition]);

  return {
    condition,
    loading: loading || healthConditionsLoading,
    isFromFirestore,
  };
}

/**
 * Use wisdom videos
 */
export function useWisdomVideos(options?: { category?: string; limit?: number }) {
  const { wisdomVideos, wisdomVideosLoading, refetchWisdomVideos, isFromFirestore } = useSiteContent();

  const filtered = useMemo(() => {
    let result = [...wisdomVideos];

    if (options?.category) {
      result = result.filter((v) => v.category === options.category);
    }

    if (options?.limit) {
      result = result.slice(0, options.limit);
    }

    return result;
  }, [wisdomVideos, options?.category, options?.limit]);

  return {
    videos: filtered,
    loading: wisdomVideosLoading,
    refetch: refetchWisdomVideos,
    isFromFirestore,
  };
}

/**
 * Use navigation
 */
export function useNavigation() {
  const { navigation, navigationLoading, refetchNavigation, isFromFirestore } = useSiteContent();

  const headerNav = useMemo(
    () => navigation.filter((item) => item.showInHeader).sort((a, b) => a.order - b.order),
    [navigation]
  );

  const footerNav = useMemo(
    () => navigation.filter((item) => item.showInFooter).sort((a, b) => a.order - b.order),
    [navigation]
  );

  const mobileNav = useMemo(
    () => navigation.filter((item) => item.showInMobile).sort((a, b) => a.order - b.order),
    [navigation]
  );

  return {
    navigation,
    headerNav,
    footerNav,
    mobileNav,
    loading: navigationLoading,
    refetch: refetchNavigation,
    isFromFirestore,
  };
}

/**
 * Use app features
 */
export function useAppFeatures() {
  const { appFeatures, appFeaturesLoading, refetchAppFeatures, isFromFirestore } = useSiteContent();
  return {
    features: appFeatures,
    loading: appFeaturesLoading,
    refetch: refetchAppFeatures,
    isFromFirestore,
  };
}

/**
 * Use stat badges
 */
export function useStatBadges() {
  const { statBadges, statBadgesLoading, refetchStatBadges, isFromFirestore } = useSiteContent();
  return {
    badges: statBadges,
    loading: statBadgesLoading,
    refetch: refetchStatBadges,
    isFromFirestore,
  };
}

/**
 * Use laws of nature
 */
export function useLawsOfNature() {
  const { lawsOfNature, lawsOfNatureLoading, refetchLawsOfNature, isFromFirestore } = useSiteContent();
  return {
    laws: lawsOfNature,
    loading: lawsOfNatureLoading,
    refetch: refetchLawsOfNature,
    isFromFirestore,
  };
}

/**
 * Use process steps (How It Works page)
 */
export function useProcessSteps() {
  const { processSteps, processStepsLoading, refetchProcessSteps, isFromFirestore } = useSiteContent();
  return {
    steps: processSteps,
    loading: processStepsLoading,
    refetch: refetchProcessSteps,
    isFromFirestore,
  };
}

/**
 * Use page content by slug (for static pages like About, Facilities)
 */
export function usePageContent(slug: string) {
  const { getPageContent, isFromFirestore } = useSiteContent();
  const [pageContent, setPageContent] = useState<PageContent | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getPageContent(slug)
      .then((content) => {
        setPageContent(content);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [slug, getPageContent]);

  return {
    pageContent,
    loading,
    isFromFirestore,
  };
}

/**
 * Use natural remedies (About Page - Eight Remedies)
 */
export function useNaturalRemedies() {
  const { naturalRemedies, naturalRemediesLoading, refetchNaturalRemedies, isFromFirestore } = useSiteContent();
  return {
    remedies: naturalRemedies,
    loading: naturalRemediesLoading,
    refetch: refetchNaturalRemedies,
    isFromFirestore,
  };
}

/**
 * Use impact stats (About Page)
 */
export function useImpactStats() {
  const { impactStats, impactStatsLoading, refetchImpactStats, isFromFirestore } = useSiteContent();
  return {
    stats: impactStats,
    loading: impactStatsLoading,
    refetch: refetchImpactStats,
    isFromFirestore,
  };
}

export default SiteContentContext;
