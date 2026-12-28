import React from 'react';
import { Helmet } from 'react-helmet-async';
import type { SchemaData } from '@/types/seo';

interface JsonLdProps {
  data: SchemaData | SchemaData[];
}

/**
 * Component to render JSON-LD structured data for SEO
 * Note: Uses dangerouslySetInnerHTML safely as we control all schema data generation
 */
export default function JsonLd({ data }: JsonLdProps) {
  const schemas = Array.isArray(data) ? data : [data];

  return (
    <Helmet>
      {schemas.map((schema, index) => (
        <script
          key={index}
          type="application/ld+json"
        >
          {JSON.stringify(schema)}
        </script>
      ))}
    </Helmet>
  );
}
