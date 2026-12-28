import React from 'react';
import JsonLd from './JsonLd';
import type { SchemaData } from '@/types/seo';
import { seoConfig } from '@/constants/seoConfig';

interface Review {
  name: string;
  text: string;
  rating: number;
  program?: string;
  date?: string;
}

interface Props {
  reviews: Review[];
}

/** The stories on the page, for search engines. No overall rating: Google wants a review count with it, and the site gives none. */
export default function ReviewSchema({ reviews }: Props) {
  if (!reviews.length) return null;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: seoConfig.organization.name,
    url: seoConfig.siteUrl,
    review: reviews.slice(0, 10).map((r) => ({
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: r.name,
      },
      reviewRating: {
        '@type': 'Rating',
        ratingValue: r.rating,
        bestRating: 5,
      },
      reviewBody: r.text,
      ...(r.date && { datePublished: r.date }),
      itemReviewed: {
        '@type': 'Organization',
        name: seoConfig.organization.name,
      },
    })),
  };

  return <JsonLd data={schema as Record<string, unknown>} />;
}
