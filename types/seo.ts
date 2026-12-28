// SEO TypeScript types

export interface SEOHeadProps {
  title?: string;
  description?: string;
  canonical?: string;
  image?: string;
  type?: 'website' | 'article' | 'product';
  noindex?: boolean;
  keywords?: string[];
  author?: string;
  publishedTime?: string;
  modifiedTime?: string;
  // Product specific
  product?: {
    price: number;
    currency?: string;
    availability?: 'InStock' | 'OutOfStock' | 'PreOrder';
    brand?: string;
    sku?: string;
  };
}

// JSON-LD Schema types
export interface BaseSchema {
  '@context': 'https://schema.org';
  '@type': string;
}

export interface OrganizationSchemaData extends BaseSchema {
  '@type': 'Organization' | 'LocalBusiness';
  name: string;
  url: string;
  logo: string;
  description?: string;
  sameAs?: string[];
  address?: PostalAddress;
  contactPoint?: ContactPoint;
  telephone?: string;
  email?: string;
  openingHours?: string[];
  geo?: GeoCoordinates;
  priceRange?: string;
}

export interface PostalAddress {
  '@type': 'PostalAddress';
  streetAddress: string;
  addressLocality: string;
  addressRegion: string;
  postalCode: string;
  addressCountry: string;
}

export interface ContactPoint {
  '@type': 'ContactPoint';
  telephone: string;
  contactType: string;
  email?: string;
  availableLanguage?: string[];
}

export interface GeoCoordinates {
  '@type': 'GeoCoordinates';
  latitude: number;
  longitude: number;
}

export interface ProductSchemaData extends BaseSchema {
  '@type': 'Product';
  name: string;
  description: string;
  image: string | string[];
  sku?: string;
  brand?: {
    '@type': 'Brand';
    name: string;
  };
  offers: {
    '@type': 'Offer';
    url: string;
    priceCurrency: string;
    price: number;
    availability: string;
    itemCondition?: string;
    seller?: {
      '@type': 'Organization';
      name: string;
    };
  };
  aggregateRating?: {
    '@type': 'AggregateRating';
    ratingValue: number;
    reviewCount: number;
  };
}

export interface CourseSchemaData extends BaseSchema {
  '@type': 'Course';
  name: string;
  description: string;
  provider: {
    '@type': 'Organization';
    name: string;
    sameAs?: string;
  };
  image?: string;
  coursePrerequisites?: string;
  educationalLevel?: string;
  timeRequired?: string;
  offers?: {
    '@type': 'Offer';
    price: number;
    priceCurrency: string;
    availability?: string;
    url?: string;
  };
  hasCourseInstance?: {
    '@type': 'CourseInstance';
    courseMode: string;
    startDate?: string;
    endDate?: string;
    location?: PostalAddress | { '@type': 'VirtualLocation'; url?: string };
  }[];
}

export interface FAQSchemaData extends BaseSchema {
  '@type': 'FAQPage';
  mainEntity: FAQQuestion[];
}

export interface FAQQuestion {
  '@type': 'Question';
  name: string;
  acceptedAnswer: {
    '@type': 'Answer';
    text: string;
  };
}

export interface BreadcrumbSchemaData extends BaseSchema {
  '@type': 'BreadcrumbList';
  itemListElement: BreadcrumbItem[];
}

export interface BreadcrumbItem {
  '@type': 'ListItem';
  position: number;
  name: string;
  item?: string;
}

export interface WebsiteSchemaData extends BaseSchema {
  '@type': 'WebSite';
  '@id'?: string;
  name: string;
  url: string;
  potentialAction?: {
    '@type': 'SearchAction';
    target: {
      '@type': 'EntryPoint';
      urlTemplate: string;
    };
    'query-input': string;
  };
}

// Schema types for specific structured data not covered above
export interface HowToSchemaData extends BaseSchema {
  '@type': 'HowTo';
  name: string;
  description: string;
  totalTime?: string;
  image?: string;
  step: Record<string, unknown>[];
}

export interface ReviewSchemaData extends BaseSchema {
  '@type': 'Organization';
  name: string;
  url: string;
  aggregateRating: Record<string, unknown>;
  review: Record<string, unknown>[];
}

export interface VideoSchemaData extends BaseSchema {
  '@type': 'VideoObject';
  name: string;
  description: string;
  thumbnailUrl: string;
  contentUrl: string;
  uploadDate?: string;
  duration?: string;
  publisher: Record<string, unknown>;
}

// Helper type for any schema
export type SchemaData =
  | OrganizationSchemaData
  | ProductSchemaData
  | CourseSchemaData
  | FAQSchemaData
  | BreadcrumbSchemaData
  | WebsiteSchemaData
  | HowToSchemaData
  | ReviewSchemaData
  | VideoSchemaData;
