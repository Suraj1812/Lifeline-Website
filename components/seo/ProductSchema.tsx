import React from 'react';
import JsonLd from './JsonLd';
import { seoConfig } from '@/constants/seoConfig';
import type { ProductSchemaData } from '@/types/seo';

interface ProductSchemaProps {
  id: string;
  name: string;
  description: string;
  image: string | string[];
  price: number;
  currency?: string;
  availability?: 'InStock' | 'OutOfStock' | 'PreOrder';
  sku?: string;
  brand?: string;
  rating?: {
    value: number;
    count: number;
  };
}

/**
 * Product schema for e-commerce product pages
 */
export default function ProductSchema({
  id,
  name,
  description,
  image,
  price,
  currency = 'USD',
  availability = 'InStock',
  sku,
  brand = 'Lifeline Wellness',
  rating,
}: ProductSchemaProps) {
  const availabilityUrl = {
    InStock: 'https://schema.org/InStock',
    OutOfStock: 'https://schema.org/OutOfStock',
    PreOrder: 'https://schema.org/PreOrder',
  }[availability];

  const schema: ProductSchemaData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    image,
    sku,
    brand: {
      '@type': 'Brand',
      name: brand,
    },
    offers: {
      '@type': 'Offer',
      url: `${seoConfig.siteUrl}/store/product/${id}`,
      priceCurrency: currency,
      price,
      availability: availabilityUrl,
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: seoConfig.organization.name,
      },
    },
    ...(rating && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: rating.value,
        reviewCount: rating.count,
      },
    }),
  };

  return <JsonLd data={schema} />;
}
