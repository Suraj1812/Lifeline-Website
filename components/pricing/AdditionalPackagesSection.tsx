import React from 'react';
import MotionInView from '../MotionInView';
import { Check, Users, Baby, Clock, Heart, Loader2 } from 'lucide-react';
import { AnimatedSection } from '../AnimatedText';
import { useAdditionalPackages } from '../../hooks/usePricing';
import SwipeDots from '@/components/common/SwipeDots';

const getPackageIcon = (id: string, name: string) => {
  const key = (id + name).toLowerCase();
  if (key.includes('non-participant') || key.includes('companion')) return Users;
  if (key.includes('children') && key.includes('8')) return Heart;
  if (key.includes('children') && key.includes('0')) return Baby;
  if (key.includes('boost') || key.includes('retreat') || key.includes('evaluation') || key.includes('day')) return Clock;
  return Users;
};

const AdditionalPackagesSection: React.FC = () => {
  // Fetch packages from Firestore with fallback to constants
  const { packages, loading } = useAdditionalPackages({ published: true });

  return (
    <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
      <div className="max-w-6xl mx-auto">
        <AnimatedSection className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
            Additional <span className="text-brand-primary">Options</span>
          </h2>
          <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
            Flexible packages for companions, children, and shorter stays.
            Find the perfect option for your family's wellness journey.
          </p>
        </AnimatedSection>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
          </div>
        ) : packages.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-brand-textLight dark:text-dark-textLight">No additional packages available at this time.</p>
          </div>
        ) : (
          <>
          <div className={`swipe-row grid grid-cols-1 md:grid-cols-2 ${packages.length >= 3 ? 'lg:grid-cols-3' : ''} gap-6`}>
            {packages.map((pkg, idx) => {
              const Icon = getPackageIcon(pkg.id, pkg.name);
            return (
              <MotionInView
                key={pkg.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="flex flex-col bg-brand-bg dark:bg-dark-bg rounded-2xl p-6 border border-gray-100 dark:border-dark-border hover:shadow-lg transition-shadow"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center">
                      <Icon className="w-5 h-5 text-brand-primary" />
                    </div>
                    <div>
                      <h3 className="font-bold text-brand-text dark:text-dark-text">
                        {pkg.name}
                      </h3>
                      {pkg.duration && (
                        <span className="text-xs text-brand-textLight dark:text-dark-textLight">
                          {pkg.duration}
                        </span>
                      )}
                    </div>
                  </div>
                  {pkg.discount && (
                    <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-green-800 bg-green-100 dark:bg-green-900/30 dark:text-green-400 px-2 py-1 rounded-full">
                      {pkg.discount} OFF
                    </span>
                  )}
                </div>

                {/* Subtitle */}
                <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4">
                  {pkg.subtitle}
                </p>

                {/* Price */}
                <div className="flex items-baseline gap-2 mb-4">
                  <span className="text-3xl font-bold text-brand-text dark:text-dark-text">
                    ${pkg.price.toLocaleString()}
                  </span>
                  {pkg.originalPrice && (
                    <span className="text-sm text-brand-textLight dark:text-dark-textLight line-through">
                      ${pkg.originalPrice.toLocaleString()}
                    </span>
                  )}
                </div>

                {/* Companion Price */}
                {(pkg as any).companionPrice && (
                  <div className="flex items-center gap-2 mb-4 text-sm text-brand-textLight dark:text-dark-textLight">
                    <Users className="w-4 h-4" />
                    <span>Companion: ${(pkg as any).companionPrice.toLocaleString()}</span>
                  </div>
                )}

                {/* Features */}
                <ul className="space-y-2 mb-4">
                  {pkg.features.slice(0, 4).map((feature, fIdx) => (
                    <li key={fIdx} className="flex items-start gap-2 text-sm text-brand-text dark:text-dark-text">
                      <Check className="w-4 h-4 text-brand-primary flex-shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                  {pkg.features.length > 4 && (
                    <li className="text-sm text-brand-primary font-medium">
                      +{pkg.features.length - 4} more included
                    </li>
                  )}
                </ul>

                {/* Note */}
                {pkg.note && (
                  <p className="text-xs text-brand-textLight dark:text-dark-textLight italic mb-4">
                    * {pkg.note}
                  </p>
                )}

                {/* CTA */}
                <a
                  href="/contact"
                  className="mt-auto block w-full text-center py-2.5 rounded-xl font-medium text-brand-primary border border-brand-primary hover:bg-brand-primary hover:text-white transition-colors"
                >
                  Learn More
                </a>
              </MotionInView>
            );
          })}
          </div>
          <SwipeDots />
          </>
        )}
      </div>
    </section>
  );
};

export default AdditionalPackagesSection;
