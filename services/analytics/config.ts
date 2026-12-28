// Analytics configuration

import type { AnalyticsConfig } from '@/types/analytics';

export const analyticsConfig: AnalyticsConfig = {
  ga4MeasurementId: import.meta.env.VITE_GA4_MEASUREMENT_ID || '',
  clarityProjectId: import.meta.env.VITE_CLARITY_PROJECT_ID || '',
  debug: import.meta.env.VITE_ANALYTICS_DEBUG === 'true',
  enabled: import.meta.env.PROD || import.meta.env.VITE_ANALYTICS_DEBUG === 'true',
};

export const isAnalyticsEnabled = (): boolean => {
  return analyticsConfig.enabled &&
    (!!analyticsConfig.ga4MeasurementId || !!analyticsConfig.clarityProjectId);
};

export const isGA4Enabled = (): boolean => {
  return analyticsConfig.enabled && !!analyticsConfig.ga4MeasurementId;
};

export const isClarityEnabled = (): boolean => {
  return analyticsConfig.enabled && !!analyticsConfig.clarityProjectId;
};
