// Health Condition Types for condition-specific landing pages

export interface HealthConditionSymptom {
  name: string;
  description: string;
  icon: string;
}

export interface HealthConditionPainPoint {
  text: string;
}

export interface HealthConditionFAQ {
  question: string;
  answer: string;
}

export interface RecommendedProgram {
  id: string;
  name: string;
  shortName: string;
  description: string;
  whyItWorks: string;
  isPrimary: boolean;
  link: string;
}

export interface HealthConditionTestimonial {
  id: number;
  name: string;
  image: string;
  text: string;
  rating: number;
  program: string;
  outcome: string;
  duration: string;
  videoUrl?: string;
}

export interface HealthCondition {
  // URL and identification
  slug: string;
  id: string;

  // Display info
  title: string;
  shortTitle: string;
  color: string;
  icon: string;

  // Facility-only program flag
  facilityOnly?: boolean;

  // Hero section
  heroHeadline: string;
  heroSubheadline: string;
  heroImage: string;
  heroCTA: {
    text: string;
    link: string;
  };

  // Empathy section
  empathyHeadline: string;
  empathyDescription: string;
  painPoints: HealthConditionPainPoint[];
  empathyImage: string;

  // Symptoms grid
  symptoms: HealthConditionSymptom[];

  // Recommended programs
  primaryProgram: RecommendedProgram;
  secondaryPrograms: RecommendedProgram[];

  // FAQs specific to this condition
  faqs: HealthConditionFAQ[];

  // Lead capture
  leadCaptureHeadline: string;
  leadCaptureDescription: string;

  // Final CTA
  finalCTAHeadline: string;
  finalCTADescription: string;

  // SEO
  metaTitle: string;
  metaDescription: string;
}

// Concern dropdown options for lead capture form
export interface ConcernOption {
  value: string;
  label: string;
}

export const CONCERN_OPTIONS: ConcernOption[] = [
  { value: 'digestive', label: 'Digestive & Gut Issues' },
  { value: 'metabolic', label: 'Metabolic & Heart Health' },
  { value: 'cancer', label: 'Cancer Care & Recovery' },
  { value: 'hormonal', label: 'Hormonal & Reproductive' },
  { value: 'emotional', label: 'Emotional Well-Being' },
  { value: 'detox', label: 'Liver, Kidney & Detox' },
  { value: 'other', label: 'Other' },
];
