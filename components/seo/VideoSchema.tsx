import React from 'react';
import JsonLd from './JsonLd';
import { seoConfig } from '@/constants/seoConfig';

interface Props {
  name: string;
  description: string;
  thumbnailUrl: string;
  contentUrl: string;
  uploadDate?: string;
  duration?: string; // ISO 8601 (e.g., "PT2M30S")
}

export default function VideoSchema({
  name,
  description,
  thumbnailUrl,
  contentUrl,
  uploadDate,
  duration,
}: Props) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name,
    description,
    thumbnailUrl,
    contentUrl,
    ...(uploadDate && { uploadDate }),
    ...(duration && { duration }),
    publisher: {
      '@type': 'Organization',
      name: seoConfig.organization.name,
      logo: {
        '@type': 'ImageObject',
        url: seoConfig.organization.logo,
        width: seoConfig.organization.logoWidth,
        height: seoConfig.organization.logoHeight,
      },
    },
  };

  return <JsonLd data={schema as Record<string, unknown>} />;
}
