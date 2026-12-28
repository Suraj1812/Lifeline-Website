import React from 'react';
import JsonLd from './JsonLd';
import type { SchemaData } from '@/types/seo';
import { seoConfig } from '@/constants/seoConfig';

interface HowToStep {
  name: string;
  text: string;
  url?: string;
  image?: string;
}

interface Props {
  name: string;
  description: string;
  steps: HowToStep[];
  totalTime?: string; // ISO 8601 duration (e.g., "P7D" for 7 days)
  image?: string;
}

export default function HowToSchema({ name, description, steps, totalTime, image }: Props) {
  if (!steps.length) return null;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name,
    description,
    ...(totalTime && { totalTime }),
    ...(image && { image }),
    step: steps.map((step, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      name: step.name,
      text: step.text,
      ...(step.url && { url: `${seoConfig.siteUrl}${step.url}` }),
      ...(step.image && { image: step.image }),
    })),
  };

  return <JsonLd data={schema as SchemaData} />;
}
