import React from 'react';
import { Helmet } from 'react-helmet-async';
import { seoConfig, getPageSEO } from '@/constants/seoConfig';
import type { SEOHeadProps } from '@/types/seo';

interface Props extends SEOHeadProps {
  pathname?: string;
}

/**
 * SEO Head component for managing meta tags
 */
export default function SEOHead({
  title,
  description,
  canonical,
  image,
  type = 'website',
  noindex = false,
  keywords,
  author,
  publishedTime,
  modifiedTime,
  product,
  pathname,
}: Props) {
  // Get page-specific SEO or use provided values
  const pageSeo = pathname ? getPageSEO(pathname) : null;

  const finalTitle = title || pageSeo?.title || seoConfig.defaultTitle;
  const finalDescription = description || pageSeo?.description || seoConfig.defaultDescription;
  const finalImage = image || seoConfig.defaultImage;
  const finalKeywords = keywords || pageSeo?.keywords || seoConfig.defaultKeywords;
  const finalCanonical = canonical || (pathname ? `${seoConfig.siteUrl}${pathname}` : undefined);

  return (
    <Helmet>
      {/* Basic Meta Tags */}
      <title>{finalTitle}</title>
      <meta name="description" content={finalDescription} />
      {finalKeywords.length > 0 && (
        <meta name="keywords" content={finalKeywords.join(', ')} />
      )}
      {author && <meta name="author" content={author} />}

      {/* Robots */}
      {noindex ? (
        <meta name="robots" content="noindex, nofollow" />
      ) : (
        <meta name="robots" content="index, follow" />
      )}

      {/* Canonical URL */}
      {finalCanonical && <link rel="canonical" href={finalCanonical} />}

      {/* Open Graph */}
      <meta property="og:title" content={finalTitle} />
      <meta property="og:description" content={finalDescription} />
      <meta property="og:type" content={type} />
      {finalCanonical && <meta property="og:url" content={finalCanonical} />}
      <meta property="og:image" content={finalImage} />
      <meta property="og:site_name" content={seoConfig.siteName} />
      <meta property="og:locale" content={seoConfig.locale} />

      {/* Article specific Open Graph */}
      {type === 'article' && publishedTime && (
        <meta property="article:published_time" content={publishedTime} />
      )}
      {type === 'article' && modifiedTime && (
        <meta property="article:modified_time" content={modifiedTime} />
      )}

      {/* Product specific Open Graph */}
      {type === 'product' && product && (
        <>
          <meta property="product:price:amount" content={product.price.toString()} />
          <meta property="product:price:currency" content={product.currency || 'USD'} />
          {product.availability && (
            <meta property="product:availability" content={product.availability} />
          )}
          {product.brand && <meta property="product:brand" content={product.brand} />}
          {product.sku && <meta property="product:retailer_item_id" content={product.sku} />}
        </>
      )}

      {/* Twitter Card */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={finalTitle} />
      <meta name="twitter:description" content={finalDescription} />
      <meta name="twitter:image" content={finalImage} />
    </Helmet>
  );
}
