import React from 'react';
import ReactDOM from 'react-dom/client';
import Root from './Root';
import { installGoogleTranslateDomGuard } from './utils/googleTranslateDomGuard';
import { installHeadTagDedupe } from '@/utils/headTagDedupe';
import { captureClickIdMap } from '@/services/attributionSnapshot';
import { captureServerFirstScreen } from '@/services/workshopPreload';

// Prevent the React + Google Translate `removeChild`/`insertBefore` white-screen crash.
installGoogleTranslateDomGuard();

// The server sends the search tags in the HTML; once Helmet adds its own, keep one of each.
installHeadTagDedupe();

// Keep any ad click id from the landing address before the router can change it (90-day map).
try { captureClickIdMap(); } catch { /* tracking never blocks the page */ }

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// The page server's workshop hero copy, if any: React clears #root on its first commit and
// components/workshops/WorkshopFirstScreen.tsx puts this node back in that same commit.
captureServerFirstScreen();

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);