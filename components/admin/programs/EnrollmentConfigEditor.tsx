import React, { useState, useEffect } from "react";
import { EnrollmentConfig, EnrollmentModel } from "../../../types/program";
import { Phone, Calendar, CreditCard, Info, ExternalLink, Package } from "lucide-react";

interface EnrollmentConfigEditorProps {
  programType: 'residential' | 'digital';
  config?: EnrollmentConfig;
  onChange: (config: EnrollmentConfig) => void;
}

const DEFAULT_CONFIG: Record<string, EnrollmentConfig> = {
  contact: {
    model: 'contact',
    contactButtonText: 'Talk to Us',
  },
  scheduled: {
    model: 'scheduled',
    showUpcomingDates: true,
    maxDatesToShow: 3,
  },
  payment: {
    model: 'payment',
    paymentButtonText: 'Enroll Now',
  },
};

export default function EnrollmentConfigEditor({
  programType,
  config,
  onChange,
}: EnrollmentConfigEditorProps) {
  const currentModel = config?.model || (programType === 'residential' ? 'contact' : 'payment');

  // Local state for price input to allow free typing
  const [priceInput, setPriceInput] = useState(() => {
    if (config?.priceInCents) {
      return (config.priceInCents / 100).toString();
    }
    return '';
  });

  // Sync local state when config changes externally
  useEffect(() => {
    if (config?.priceInCents) {
      setPriceInput((config.priceInCents / 100).toString());
    } else {
      setPriceInput('');
    }
  }, [config?.priceInCents]);

  const handleModelChange = (model: EnrollmentModel) => {
    onChange({
      ...DEFAULT_CONFIG[model],
      ...config,
      model,
    });
  };

  const handleFieldChange = (field: keyof EnrollmentConfig, value: any) => {
    onChange({
      ...config,
      model: currentModel,
      [field]: value,
    });
  };

  const handlePriceChange = (value: string) => {
    setPriceInput(value);
  };

  const handlePriceBlur = () => {
    const num = parseFloat(priceInput);
    if (!isNaN(num) && num > 0) {
      const cents = Math.round(num * 100);
      handleFieldChange('priceInCents', cents);
    } else if (priceInput === '') {
      handleFieldChange('priceInCents', undefined);
    }
  };

  return (
    <div className="space-y-4">
      {/* Model Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Enrollment Model
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Contact Model */}
          <button
            type="button"
            onClick={() => handleModelChange('contact')}
            disabled={programType === 'residential'}
            className={`relative flex flex-col items-center p-4 rounded-lg border-2 transition-all ${
              currentModel === 'contact'
                ? 'border-brand-primary bg-brand-primary/5 dark:bg-brand-primary/10'
                : 'border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600'
            } ${programType === 'residential' ? 'opacity-60' : ''}`}
          >
            <Phone className={`w-6 h-6 mb-2 ${currentModel === 'contact' ? 'text-brand-primary' : 'text-gray-400'}`} />
            <span className={`text-sm font-medium ${currentModel === 'contact' ? 'text-brand-primary' : 'text-gray-700 dark:text-gray-300'}`}>
              Contact
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400 text-center mt-1">
              Talk to Us
            </span>
            {programType === 'residential' && (
              <span className="absolute top-1 right-1 text-xs bg-gray-100 dark:bg-dark-bgSecondary px-1.5 py-0.5 rounded">
                Default
              </span>
            )}
          </button>

          {/* Scheduled Model */}
          <button
            type="button"
            onClick={() => handleModelChange('scheduled')}
            disabled={programType === 'residential'}
            className={`relative flex flex-col items-center p-4 rounded-lg border-2 transition-all ${
              currentModel === 'scheduled'
                ? 'border-brand-primary bg-brand-primary/5 dark:bg-brand-primary/10'
                : 'border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600'
            } ${programType === 'residential' ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Calendar className={`w-6 h-6 mb-2 ${currentModel === 'scheduled' ? 'text-brand-primary' : 'text-gray-400'}`} />
            <span className={`text-sm font-medium ${currentModel === 'scheduled' ? 'text-brand-primary' : 'text-gray-700 dark:text-gray-300'}`}>
              Scheduled
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400 text-center mt-1">
              Dates + Payment
            </span>
          </button>

          {/* Payment Model */}
          <button
            type="button"
            onClick={() => handleModelChange('payment')}
            disabled={programType === 'residential'}
            className={`relative flex flex-col items-center p-4 rounded-lg border-2 transition-all ${
              currentModel === 'payment'
                ? 'border-brand-primary bg-brand-primary/5 dark:bg-brand-primary/10'
                : 'border-gray-200 dark:border-dark-border hover:border-gray-300 dark:hover:border-gray-600'
            } ${programType === 'residential' ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <CreditCard className={`w-6 h-6 mb-2 ${currentModel === 'payment' ? 'text-brand-primary' : 'text-gray-400'}`} />
            <span className={`text-sm font-medium ${currentModel === 'payment' ? 'text-brand-primary' : 'text-gray-700 dark:text-gray-300'}`}>
              Payment
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400 text-center mt-1">
              Stripe checkout
            </span>
          </button>
        </div>

        {programType === 'residential' && (
          <div className="mt-2 flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400">
            <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <span>Residential programs use the Contact model by default. Users will be directed to contact your team for enrollment.</span>
          </div>
        )}
      </div>

      {/* Contact Model Settings */}
      {currentModel === 'contact' && (
        <div className="p-4 bg-gray-50 dark:bg-dark-bgSecondary rounded-lg space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Button Text
            </label>
            <input
              type="text"
              value={config?.contactButtonText || 'Talk to Us'}
              onChange={(e) => handleFieldChange('contactButtonText', e.target.value)}
              placeholder="Talk to Us"
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              CTA button will link to /contact page
            </p>
          </div>
        </div>
      )}

      {/* Scheduled Model Settings */}
      {currentModel === 'scheduled' && (
        <div className="p-4 bg-gray-50 dark:bg-dark-bgSecondary rounded-lg space-y-4">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="showUpcomingDates"
              checked={config?.showUpcomingDates ?? true}
              onChange={(e) => handleFieldChange('showUpcomingDates', e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                       text-brand-primary focus:ring-brand-primary"
            />
            <label htmlFor="showUpcomingDates" className="text-sm text-gray-700 dark:text-gray-300">
              Show upcoming dates on CTA section
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Max Dates to Display
            </label>
            <select
              value={config?.maxDatesToShow || 3}
              onChange={(e) => handleFieldChange('maxDatesToShow', parseInt(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            >
              <option value={1}>1 date</option>
              <option value={2}>2 dates</option>
              <option value={3}>3 dates</option>
              <option value={5}>5 dates</option>
            </select>
          </div>

          <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
            <ExternalLink className="w-4 h-4" />
            <a href="/admin/schedules" className="hover:underline">
              Manage program schedules
            </a>
          </div>

          {/* Payment Settings for Scheduled Programs */}
          <div className="border-t border-gray-200 dark:border-dark-border pt-4 mt-4">
            <div className="flex items-center gap-2 mb-3">
              <CreditCard className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Payment Settings
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Price (USD) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={priceInput}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    onBlur={handlePriceBlur}
                    placeholder="235.00"
                    className="w-full pl-7 pr-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Price for enrollment (required for payment)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Stripe Price ID (Optional)
                </label>
                <input
                  type="text"
                  value={config?.stripePriceId || ''}
                  onChange={(e) => handleFieldChange('stripePriceId', e.target.value)}
                  placeholder="price_1234567890abcdef"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white font-mono text-sm
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Optional - for pre-configured Stripe products
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Register Button Text
                </label>
                <input
                  type="text"
                  value={config?.paymentButtonText || 'Register'}
                  onChange={(e) => handleFieldChange('paymentButtonText', e.target.value)}
                  placeholder="Register"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
              </div>

              {!config?.priceInCents && (
                <div className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg">
                  <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>Set a price to enable payment checkout for scheduled registrations</span>
                </div>
              )}

              {/* Shipping Option for Scheduled */}
              <div className="flex items-center gap-3 mt-4 pt-4 border-t border-gray-200 dark:border-dark-border">
                <input
                  type="checkbox"
                  id="requiresShippingScheduled"
                  checked={config?.requiresShipping ?? false}
                  onChange={(e) => handleFieldChange('requiresShipping', e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                           text-brand-primary focus:ring-brand-primary"
                />
                <label htmlFor="requiresShippingScheduled" className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <Package className="w-4 h-4 text-gray-500" />
                  Requires Shipping (collect delivery address)
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Model Settings */}
      {currentModel === 'payment' && (
        <div className="p-4 bg-gray-50 dark:bg-dark-bgSecondary rounded-lg space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Stripe Price ID
            </label>
            <input
              type="text"
              value={config?.stripePriceId || ''}
              onChange={(e) => handleFieldChange('stripePriceId', e.target.value)}
              placeholder="price_1234567890abcdef"
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white font-mono text-sm
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Get this from your Stripe Dashboard under Products
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Price (USD)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
              <input
                type="text"
                inputMode="decimal"
                value={priceInput}
                onChange={(e) => handlePriceChange(e.target.value)}
                onBlur={handlePriceBlur}
                placeholder="975.00"
                className="w-full pl-7 pr-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Price displayed on the enrollment page
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Button Text
            </label>
            <input
              type="text"
              value={config?.paymentButtonText || 'Enroll Now'}
              onChange={(e) => handleFieldChange('paymentButtonText', e.target.value)}
              placeholder="Enroll Now"
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>

          {(!config?.stripePriceId || !config?.priceInCents) && (
            <div className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg">
              <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>Configure both Stripe Price ID and Price to enable payment enrollment</span>
            </div>
          )}

          {/* Shipping Option */}
          <div className="border-t border-gray-200 dark:border-dark-border pt-4 mt-4">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="requiresShipping"
                checked={config?.requiresShipping ?? false}
                onChange={(e) => handleFieldChange('requiresShipping', e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                         text-brand-primary focus:ring-brand-primary"
              />
              <label htmlFor="requiresShipping" className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <Package className="w-4 h-4 text-gray-500" />
                Requires Shipping (collect delivery address)
              </label>
            </div>
            <p className="mt-2 ml-7 text-xs text-gray-500 dark:text-gray-400">
              Enable this if the program includes physical materials that need to be shipped to the participant.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
