import React from 'react';
import { Sparkles, Loader2 } from 'lucide-react';
import MotionInView from '../MotionInView';
import PricingCard from './PricingCard';
import { AnimatedSection } from '../AnimatedText';
import { useResidentialPackages } from '../../hooks/usePricing';
import { useAutoSale } from '@/hooks/useAutoSale';
import { programSalePrice, RESIDENTIAL_SALE_CALL_LINE } from '@/utils/programSale';
import SwipeDots from '@/components/common/SwipeDots';

const ResidentialPricingSection: React.FC = () => {
  // Fetch packages from Firestore with fallback to constants
  const { packages, loading } = useResidentialPackages({ published: true });
  // The automatic sale (utils/programSale.ts): 5% off residential on 30 Nov, booked by phone.
  const { phase: salePhase } = useAutoSale();

  return (
    <section className="py-20 px-4 bg-gradient-to-b from-brand-bg to-white dark:from-dark-bg dark:to-dark-bgSecondary">
      <div className="max-w-7xl mx-auto">
        <AnimatedSection className="text-center mb-16">
          <div className="inline-flex items-center gap-2 bg-brand-primaryLight dark:bg-dark-primaryLight px-4 py-2 rounded-full mb-4">
            <Sparkles className="w-4 h-4 text-brand-primary" />
            <span className="text-sm font-medium text-brand-primary">Residential Programs</span>
          </div>
          <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
            Life Transformation <span className="text-brand-primary">Packages</span>
          </h2>
          <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
            All-inclusive residential programs designed for complete health transformation.
            Experience personalized care in our state-of-the-art facility.
          </p>
        </AnimatedSection>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
          </div>
        ) : packages.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-brand-textLight dark:text-dark-textLight">No packages available at this time.</p>
          </div>
        ) : (
          <>
          <div className={`swipe-row grid grid-cols-1 md:grid-cols-2 ${packages.length >= 4 ? 'lg:grid-cols-4' : packages.length === 3 ? 'lg:grid-cols-3' : ''} gap-6 lg:gap-4`}>
            {packages.map((pkg, idx) => {
              const sale = programSalePrice({ type: 'residential', name: pkg.name, price: pkg.price }, salePhase);
              return (
                <PricingCard
                  key={pkg.id}
                  name={pkg.name}
                  subtitle={pkg.subtitle}
                  price={pkg.price}
                  originalPrice={pkg.originalPrice}
                  discount={pkg.discount}
                  duration={pkg.duration}
                  features={pkg.features}
                  featured={pkg.isFeatured}
                  index={idx}
                  sale={sale ? { price: sale.sale, label: sale.label, note: RESIDENTIAL_SALE_CALL_LINE } : undefined}
                />
              );
            })}
          </div>
          <SwipeDots />
          </>
        )}

        {/* Pricing Notes */}
        <MotionInView
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          className="mt-12 text-center"
        >
          <p className="text-sm text-brand-textLight dark:text-dark-textLight">
            All prices are per person. Accommodations, meals, and therapies included.
          </p>
        </MotionInView>
      </div>
    </section>
  );
};

export default ResidentialPricingSection;
