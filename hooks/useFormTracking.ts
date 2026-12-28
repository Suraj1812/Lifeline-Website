import { useRef, useCallback } from 'react';
import { ga4, clarity, isAnalyticsEnabled } from '@/services/analytics';

interface UseFormTrackingOptions {
  formName: string;
  formId?: string;
}

/**
 * Hook for tracking form interactions
 */
export function useFormTracking({ formName, formId }: UseFormTrackingOptions) {
  const hasTrackedStartRef = useRef(false);

  /**
   * Track when user first interacts with the form
   */
  const trackFormStart = useCallback(() => {
    if (!isAnalyticsEnabled() || hasTrackedStartRef.current) return;

    hasTrackedStartRef.current = true;

    ga4.formStart({
      form_name: formName,
      form_id: formId,
    });

    clarity.event(`form_start_${formName.toLowerCase().replace(/\s+/g, '_')}`);
  }, [formName, formId]);

  /**
   * Track successful form submission
   */
  const trackFormSubmitSuccess = useCallback(() => {
    if (!isAnalyticsEnabled()) return;

    ga4.formSubmit({
      form_name: formName,
      form_id: formId,
      success: true,
    });

    clarity.event(`form_submit_${formName.toLowerCase().replace(/\s+/g, '_')}`);
  }, [formName, formId]);

  /**
   * Track failed form submission
   */
  const trackFormSubmitError = useCallback((errorMessage?: string) => {
    if (!isAnalyticsEnabled()) return;

    ga4.formSubmit({
      form_name: formName,
      form_id: formId,
      success: false,
      error_message: errorMessage,
    });

    clarity.event(`form_error_${formName.toLowerCase().replace(/\s+/g, '_')}`);
  }, [formName, formId]);

  /**
   * Track lead generation from form
   */
  const trackLeadGenerated = useCallback((options?: {
    leadSource?: string;
    programName?: string;
    value?: number;
  }) => {
    if (!isAnalyticsEnabled()) return;

    ga4.generateLead({
      form_name: formName,
      form_id: formId,
      lead_source: options?.leadSource || formName,
      program_name: options?.programName,
      value: options?.value,
      currency: options?.value ? 'USD' : undefined,
    });

    clarity.event('lead_generated');
    if (options?.programName) {
      clarity.setTag('lead_program', options.programName);
    }
  }, [formName, formId]);

  /**
   * Reset tracking state (useful for multi-step forms)
   */
  const resetTracking = useCallback(() => {
    hasTrackedStartRef.current = false;
  }, []);

  /**
   * Get onFocus handler for form fields
   */
  const getFieldFocusHandler = useCallback(() => {
    return () => trackFormStart();
  }, [trackFormStart]);

  return {
    trackFormStart,
    trackFormSubmitSuccess,
    trackFormSubmitError,
    trackLeadGenerated,
    resetTracking,
    getFieldFocusHandler,
  };
}

export default useFormTracking;
