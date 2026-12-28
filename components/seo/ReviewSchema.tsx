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

export default function ReviewSchema({ reviews }: Props) {
  if (!reviews.length) return null;

  const totalRating = reviews.reduce((sum, r) => sum + r.rating, 0);
  const avgRating = Math.round((totalRating / reviews.length) * 10) / 10;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: seoConfig.organization.name,
    url: seoConfig.siteUrl,
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: avgRating,
      bestRating: 5,
      worstRating: 1,
      ratingCount: reviews.length,
    },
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
