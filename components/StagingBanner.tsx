import React, { useState } from 'react';
import { AlertTriangle, X, CreditCard } from 'lucide-react';

/**
 * Staging environment banner - shows only when VITE_STAGING_MODE is true
 * Fixed at bottom of screen, subtle amber design with test card info
 */
const StagingBanner: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);

  // Only show in staging mode
  if (import.meta.env.VITE_STAGING_MODE !== 'true' || dismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[9999] bg-amber-500/95 backdrop-blur-sm text-amber-950 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span className="font-medium text-sm">
            STAGING ENVIRONMENT
          </span>
          <span className="hidden sm:inline text-amber-900 text-sm">
            — Payments use Stripe test mode
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs bg-amber-600/30 px-3 py-1.5 rounded-full">
          <CreditCard className="w-3.5 h-3.5" />
          <span className="font-mono">4242 4242 4242 4242</span>
          <span className="text-amber-800">• Any future date • Any CVC</span>
        </div>

        <button
          onClick={() => setDismissed(true)}
          className="p-1 hover:bg-amber-600/30 rounded transition-colors flex-shrink-0"
          aria-label="Dismiss banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default StagingBanner;
