import React from 'react';
import { createRoot } from 'react-dom/client';
import BlogStudioPage from '@/pages/admin/blog/BlogStudioPage';
import { ToastProvider } from '@/contexts/ToastContext';
import '@/blog/studio.css';
import BlogAuthGate, { BlogSavedPreview } from '@/components/admin/blog/BlogAuthGate';

// The editor sets articles in the published page's fonts; the studio page's own <link> loads only its interface fonts.
const articleFonts = document.createElement('link');
articleFonts.rel = 'stylesheet';
articleFonts.href = 'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
document.head.append(articleFonts);

const previewId = location.pathname.match(/^\/admin\/blog\/preview\/([^/]+)$/)?.[1];

const element = document.getElementById('blog-studio');
if (!element) throw new Error('The editorial studio could not start.');
createRoot(element).render(<React.StrictMode><ToastProvider><BlogAuthGate>{previewId ? <BlogSavedPreview id={decodeURIComponent(previewId)} /> : <BlogStudioPage />}</BlogAuthGate></ToastProvider></React.StrictMode>);
