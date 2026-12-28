import React from 'react';
import './cover-placeholder.css';

interface Props { category: string }

// The one placeholder for a blog article without a cover: brand tint, the category name and a subtle leaf mark.
// It matches the server-rendered blog pages (blog/server/articleParts.ts); a test keeps the mark and CSS in step.
export default function CoverPlaceholder({ category }: Props) {
  return (
    <span className="lb-cover lb-cover--placeholder" aria-hidden="true">
      <svg className="lb-cover-mark" viewBox="0 0 48 48" focusable="false" aria-hidden="true"><path d="M24 5C13.5 11.5 8 19.6 8 28a16 16 0 0 0 32 0C40 19.6 34.5 11.5 24 5Zm1.5 36.9V19.5a1.5 1.5 0 0 0-3 0v22.4A13 13 0 0 1 11 28c0-6.6 4.3-13.4 13-19.4 8.7 6 13 12.8 13 19.4a13 13 0 0 1-11.5 13.9Z" /></svg>
      <span className="lb-cover-label">{category}</span>
    </span>
  );
}
