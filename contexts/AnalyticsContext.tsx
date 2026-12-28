import React, { createContext, useContext, useEffect, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { ga4, clarity, isAnalyticsEnabled, isGA4Enabled, isClarityEnabled } from '@/services/analytics';

interface AnalyticsContextType {
  isReady: boolean;
  ga4: typeof ga4;
  clarity: typeof clarity;
}

const AnalyticsContext = createContext<AnalyticsContextType | undefined>(undefined);

interface AnalyticsProviderProps {
  children: ReactNode;
}

export function AnalyticsProvider({ children }: AnalyticsProviderProps) {
  const { user, isAdmin, role } = useAuth();

  // Initialize analytics services when component mounts
  useEffect(() => {
    if (!isAnalyticsEnabled()) return;

    // Initialize GA4
    if (isGA4Enabled()) {
      ga4.initialize();
    }

    // Initialize Clarity
    if (isClarityEnabled()) {
      clarity.initialize();
    }
  }, []);

  // Update user properties when auth state changes
  useEffect(() => {
    if (!isAnalyticsEnabled()) return;

    if (user) {
      // Set user ID in GA4
      if (isGA4Enabled()) {
        ga4.setUserId(user.uid);
        ga4.setUserProperties({
          user_id: user.uid,
          user_type: role || (isAdmin ? 'admin' : 'customer'),
        });
      }

      // Identify user in Clarity
      if (isClarityEnabled()) {
        clarity.identify(user.uid);
        clarity.setUserType(role || (isAdmin ? 'admin' : 'customer'));
      }
    } else {
      // User logged out - clear user ID
      if (isGA4Enabled()) {
        ga4.setUserId(null);
        ga4.setUserProperties({
          user_type: 'guest',
        });
      }

      if (isClarityEnabled()) {
        clarity.setUserType('guest');
      }
    }
  }, [user, isAdmin, role]);

  const value: AnalyticsContextType = {
    isReady: isAnalyticsEnabled(),
    ga4,
    clarity,
  };

  return (
    <AnalyticsContext.Provider value={value}>
      {children}
    </AnalyticsContext.Provider>
  );
}

export function useAnalytics() {
  const context = useContext(AnalyticsContext);
  if (context === undefined) {
    throw new Error('useAnalytics must be used within an AnalyticsProvider');
  }
  return context;
}

export default AnalyticsContext;
