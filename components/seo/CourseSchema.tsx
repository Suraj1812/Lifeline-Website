import React from 'react';
import JsonLd from './JsonLd';
import { seoConfig } from '@/constants/seoConfig';
import type { CourseSchemaData } from '@/types/seo';

interface CourseSchemaProps {
  name: string;
  description: string;
  image?: string;
  courseMode?: 'online' | 'onsite' | 'blended';
  duration?: string; // ISO 8601 duration format (e.g., "P7D" for 7 days)
  price?: number;
  currency?: string;
  startDate?: string;
  endDate?: string;
  prerequisites?: string;
  educationalLevel?: string;
}

/**
 * Course schema for program pages
 */
export default function CourseSchema({
  name,
  description,
  image,
  courseMode = 'blended',
  duration,
  price,
  currency = 'USD',
  startDate,
  endDate,
  prerequisites,
  educationalLevel,
}: CourseSchemaProps) {
  const courseModeMap = {
    online: 'online',
    onsite: 'onsite',
    blended: 'blended',
  };

  const schema: CourseSchemaData = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name,
    description,
    image,
    provider: {
      '@type': 'Organization',
      name: seoConfig.organization.name,
      sameAs: seoConfig.siteUrl,
    },
    coursePrerequisites: prerequisites,
    educationalLevel: educationalLevel,
    timeRequired: duration,
    ...(price && {
      offers: {
        '@type': 'Offer',
        price,
        priceCurrency: currency,
        availability: 'https://schema.org/InStock',
        url: seoConfig.siteUrl + '/programs',
      },
    }),
    hasCourseInstance: [
      {
        '@type': 'CourseInstance',
        courseMode: courseModeMap[courseMode],
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
        location: courseMode === 'onsite' ? {
          '@type': 'PostalAddress',
          streetAddress: seoConfig.address.streetAddress,
          addressLocality: seoConfig.address.city,
          addressRegion: seoConfig.address.state,
          postalCode: seoConfig.address.postalCode,
          addressCountry: seoConfig.address.country,
        } : {
          '@type': 'VirtualLocation',
          url: seoConfig.siteUrl + '/app',
        },
      },
    ],
  };

  return <JsonLd data={schema} />;
}
