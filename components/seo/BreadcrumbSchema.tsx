import React from 'react';
import JsonLd from './JsonLd';
import { seoConfig } from '@/constants/seoConfig';
import type { BreadcrumbSchemaData, BreadcrumbItem } from '@/types/seo';

interface Breadcrumb {
  label: string;
  href?: string;
}

interface BreadcrumbSchemaProps {
  items: Breadcrumb[];
}

/**
 * BreadcrumbList schema for navigation breadcrumbs
 */
export default function BreadcrumbSchema({ items }: BreadcrumbSchemaProps) {
  // Always include Home as the first item
  const allItems: Breadcrumb[] = [
    { label: 'Home', href: '/' },
    ...items,
  ];

  const itemListElement: BreadcrumbItem[] = allItems.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.label,
    ...(item.href && { item: `${seoConfig.siteUrl}${item.href}` }),
  }));

  const schema: BreadcrumbSchemaData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement,
  };

  return <JsonLd data={schema} />;
}
