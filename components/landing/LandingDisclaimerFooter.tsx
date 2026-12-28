/**
 * LandingDisclaimerFooter — FDA/FTC required legal strip for every /lp/* page.
 * Non-dismissible. Copy from constants/landingPages.ts.
 */
import React from 'react';
import { LP_LEGAL_DISCLAIMER } from '../../constants/landingPages';

export const LandingDisclaimerFooter: React.FC = () => (
  <footer className="border-t border-gray-200 bg-gray-50 px-4 py-8 dark:border-gray-800 dark:bg-gray-950">
    <div className="mx-auto max-w-4xl space-y-3 text-center">
      <p className="text-xs text-gray-500 dark:text-gray-400">{LP_LEGAL_DISCLAIMER}</p>
      <p className="text-xs text-gray-400 dark:text-gray-500">
        © {new Date().getFullYear()} Lifeline Wellness Institute.{' '}
        <a href="/privacy" className="underline hover:text-gray-600">
          Privacy Policy
        </a>{' '}
        •{' '}
        <a href="/terms" className="underline hover:text-gray-600">
          Terms
        </a>
      </p>
    </div>
  </footer>
);

export default LandingDisclaimerFooter;
