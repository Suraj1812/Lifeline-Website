import React from 'react';
import JsonLd from './JsonLd';
import { seoConfig } from '@/constants/seoConfig';

interface HealthConditionSchemaProps {
  name: string;
  description: string;
  symptoms?: string[];
  url: string;
  image?: string;
}

export default function HealthConditionSchema({ name, description, symptoms, url, image }: HealthConditionSchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'MedicalWebPage',
    name,
    description,
    url,
    image,
    about: {
      '@type': 'MedicalCondition',
      name,
      description,
      signOrSymptom: symptoms?.map(s => ({
        '@type': 'MedicalSignOrSymptom',
        name: s,
      })),
    },
    provider: {
      '@type': 'LocalBusiness',
      name: seoConfig.organization.name,
      url: seoConfig.siteUrl,
      telephone: seoConfig.organization.telephone,
      address: {
        '@type': 'PostalAddress',
        streetAddress: seoConfig.address.streetAddress,
        addressLocality: seoConfig.address.city,
        addressRegion: seoConfig.address.state,
        postalCode: seoConfig.address.postalCode,
        addressCountry: seoConfig.address.country,
      },
    },
  };

  return <JsonLd data={schema as any} />;
}
