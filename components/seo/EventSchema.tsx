import React from 'react';
import JsonLd from './JsonLd';
import { seoConfig } from '@/constants/seoConfig';

interface EventSchemaProps {
  name: string;
  description: string;
  startDate: string; // ISO 8601
  endDate?: string;
  location?: string;
  url?: string;
  image?: string;
  isOnline?: boolean;
  meetingLink?: string;
  price?: number;
  currency?: string;
  eventStatus?: string;
}

export default function EventSchema({
  name,
  description,
  startDate,
  endDate,
  location,
  url,
  image,
  isOnline = false,
  meetingLink,
  price,
  currency = 'USD',
  eventStatus = 'https://schema.org/EventScheduled',
}: EventSchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name,
    description,
    startDate,
    ...(endDate && { endDate }),
    ...(image && { image }),
    ...(url && { url }),
    eventStatus,
    eventAttendanceMode: isOnline
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : 'https://schema.org/OfflineEventAttendanceMode',
    location: isOnline
      ? {
          '@type': 'VirtualLocation',
          url: meetingLink || seoConfig.siteUrl,
        }
      : {
          '@type': 'Place',
          name: location || 'Lifeline Wellness Institute',
          address: {
            '@type': 'PostalAddress',
            streetAddress: seoConfig.address.streetAddress,
            addressLocality: seoConfig.address.city,
            addressRegion: seoConfig.address.state,
            postalCode: seoConfig.address.postalCode,
            addressCountry: seoConfig.address.country,
          },
        },
    organizer: {
      '@type': 'Organization',
      name: seoConfig.organization.name,
      url: seoConfig.siteUrl,
    },
    ...(price !== undefined && {
      offers: {
        '@type': 'Offer',
        price,
        priceCurrency: currency,
        availability: 'https://schema.org/InStock',
        url: url || seoConfig.siteUrl + '/workshops',
      },
    }),
  };

  return <JsonLd data={schema as any} />;
}
