import React from 'react';
import JsonLd from './JsonLd';
import type { FAQSchemaData, FAQQuestion } from '@/types/seo';

interface FAQItem {
  question: string;
  answer: string;
}

interface FAQSchemaProps {
  faqs: FAQItem[];
}

/**
 * FAQPage schema for pages with FAQ sections
 */
export default function FAQSchema({ faqs }: FAQSchemaProps) {
  const mainEntity: FAQQuestion[] = faqs.map((faq) => ({
    '@type': 'Question',
    name: faq.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: faq.answer,
    },
  }));

  const schema: FAQSchemaData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity,
  };

  return <JsonLd data={schema} />;
}
