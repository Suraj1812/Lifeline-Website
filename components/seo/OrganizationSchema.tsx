import React from 'react';
import JsonLd from './JsonLd';
import { seoConfig } from '@/constants/seoConfig';

interface OrganizationSchemaProps {
  type?: 'Organization' | 'LocalBusiness';
}

// The published programs, in their pages' own words. Same list in functions/src/seo/schemaGenerators.ts and index.html.
const PROGRAM_OFFERS: Array<[name: string, description: string, slug: string]> = [
  ['Know Your Health (KYH)', 'A clear snapshot of your health: a 60-75 minute health assessment.', 'kyh'],
  ['Detox Your Health (DYH)', 'A safe, seasonal 7-day reset you follow at home.', 'dyh'],
  ['Transform Your Health (TYH)', 'A focused 14-day program you follow at home to change how you eat, move, sleep and handle stress.', 'tyh'],
  ['Sustain Your Health (SYH)', 'A 12-week program that turns plant-based eating and daily health habits into routines that last.', 'syh'],
  ['Life Transformation Program', 'A 14-day residential stay at the Knoxville, Illinois campus.', 'tyh-residential'],
  ['4-Day Boost', 'A 4-day health reset at the Knoxville, Illinois campus.', '4-day-boost'],
  ['Cancer Wellness Package', 'A 14-day residential lifestyle program for people living with cancer, alongside medical care.', 'cancer-wellness'],
  ['Life Refresh Program', 'A 7-day campus stay for people who have completed a Lifeline residential program.', 'life-refresh'],
];

/**
 * Organization/LocalBusiness schema for site-wide use
 */
export default function OrganizationSchema({ type = 'LocalBusiness' }: OrganizationSchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': type,
    // The same @id as the server's copy, so both are one organization.
    '@id': `${seoConfig.siteUrl}/#organization`,
    name: seoConfig.organization.name,
    url: seoConfig.siteUrl,
    logo: { '@type': 'ImageObject', url: seoConfig.organization.logo, width: seoConfig.organization.logoWidth, height: seoConfig.organization.logoHeight },
    description: seoConfig.organization.description,
    telephone: seoConfig.organization.telephone,
    email: seoConfig.organization.email,
    priceRange: seoConfig.organization.priceRange,
    sameAs: seoConfig.socialLinks,
    address: {
      '@type': 'PostalAddress',
      streetAddress: seoConfig.address.streetAddress,
      addressLocality: seoConfig.address.city,
      addressRegion: seoConfig.address.state,
      postalCode: seoConfig.address.postalCode,
      addressCountry: seoConfig.address.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: seoConfig.geo.latitude,
      longitude: seoConfig.geo.longitude,
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: seoConfig.organization.telephone,
      contactType: 'customer service',
      email: seoConfig.organization.email,
      availableLanguage: ['English'],
    },
    openingHours: seoConfig.openingHours,
    areaServed: [
      { '@type': 'Country', name: 'United States' },
      {
        '@type': 'GeoCircle',
        geoMidpoint: {
          '@type': 'GeoCoordinates',
          latitude: seoConfig.geo.latitude,
          longitude: seoConfig.geo.longitude,
        },
        geoRadius: '100 mi',
      },
    ],
    knowsAbout: [
      'Detoxification', 'Holistic Wellness', 'Nutrition Therapy',
      'Lifestyle Medicine', 'Plant-Based Nutrition', 'Yoga and Meditation',
      'Digestive Health', 'Metabolic Health', 'Weight Management',
      'Cancer Care Support', 'Hormonal Balance', 'Emotional Well-Being',
      'Stress Management',
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Wellness Programs',
      itemListElement: PROGRAM_OFFERS.map(([name, description, slug]) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Course', name, description, url: `${seoConfig.siteUrl}/programs/${slug}` },
      })),
    },
  };

  return <JsonLd data={schema as any} />;
}
