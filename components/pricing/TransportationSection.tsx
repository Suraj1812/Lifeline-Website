import React from 'react';
import { Plane, Train, Car, Bus, Clock, DollarSign, Info, Loader2 } from 'lucide-react';
import MotionInView from '../MotionInView';
import { AnimatedSection } from '../AnimatedText';
import { useTransportation } from '../../hooks/usePricing';

const TransportationSection: React.FC = () => {
  // Fetch options from Firestore with fallback to constants
  const { options, loading } = useTransportation({ published: true });

  const getIcon = (iconType: string) => {
    switch (iconType) {
      case 'train': return Train;
      case 'car': return Car;
      case 'bus': return Bus;
      default: return Plane;
    }
  };

  return (
    <section className="py-20 px-4 bg-brand-bg dark:bg-dark-bg">
      <div className="max-w-5xl mx-auto">
        <AnimatedSection className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
            Transportation Information
          </h2>
          <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
            These are the options to arrive at Lifeline Wellness Institute
          </p>
        </AnimatedSection>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
          </div>
        ) : options.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-brand-textLight dark:text-dark-textLight">No transportation options available at this time.</p>
          </div>
        ) : (
          <>
            {/* Transportation Table for Desktop */}
            <MotionInView
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="hidden md:block bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-lg overflow-hidden"
            >
              <table className="w-full">
                <thead>
                  <tr className="bg-brand-primary text-white">
                    <th className="px-6 py-4 text-left font-semibold">Transportation</th>
                    <th className="px-6 py-4 text-center font-semibold">Duration</th>
                    <th className="px-6 py-4 text-center font-semibold">Price</th>
                    <th className="px-6 py-4 text-left font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {options.map((option, idx) => {
                    const Icon = getIcon(option.icon);
                return (
                  <tr
                    key={option.id}
                    className={`border-b border-gray-100 dark:border-dark-border ${
                      idx % 2 === 0 ? 'bg-gray-50/50 dark:bg-dark-bg/50' : ''
                    }`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 shrink-0 rounded-lg bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center">
                          <Icon className="w-5 h-5 text-brand-primary" />
                        </div>
                        <div>
                          <p className="font-semibold text-brand-text dark:text-dark-text">
                            {option.name}
                          </p>
                          <p className="text-xs text-brand-textLight dark:text-dark-textLight">
                            {option.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-brand-text dark:text-dark-text">
                        <Clock className="w-4 h-4 text-brand-textLight" />
                        {option.description.match(/\d+\s*(hours?|hrs?|minutes?|min)/i)?.[0] || '-'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`font-bold ${
                        option.price === 'Free pickup'
                          ? 'text-green-700 dark:text-green-300'
                          : 'text-brand-primary'
                      }`}>
                        {option.price}
                      </span>
                      {option.outsideWindowPrice && (
                        <p className="text-xs text-brand-textLight dark:text-dark-textLight mt-1">
                          Outside window: {option.outsideWindowPrice}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <ul className="space-y-1">
                        {option.details.slice(0, 2).map((detail, dIdx) => (
                          <li key={dIdx} className="text-sm text-brand-textLight dark:text-dark-textLight flex items-start gap-1">
                            <span className="text-brand-primary mt-1">•</span>
                            {detail}
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </MotionInView>

            {/* Transportation Cards for Mobile */}
            <div className="md:hidden space-y-4">
              {options.map((option, idx) => {
                const Icon = getIcon(option.icon);
                return (
                  <MotionInView
                    key={option.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-5 shadow-lg"
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 shrink-0 rounded-xl bg-brand-primaryLight dark:bg-dark-primaryLight flex items-center justify-center">
                        <Icon className="w-6 h-6 text-brand-primary" />
                      </div>
                      <div>
                        <h3 className="font-bold text-brand-text dark:text-dark-text">
                          {option.name}
                        </h3>
                        <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                          {option.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 mb-4 pb-4 border-b border-gray-100 dark:border-dark-border">
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-brand-textLight" />
                        <span className={`font-bold ${
                          option.price === 'Free pickup'
                            ? 'text-green-700 dark:text-green-300'
                            : 'text-brand-primary'
                        }`}>
                          {option.price}
                        </span>
                      </div>
                      {option.outsideWindowPrice && (
                        <span className="text-xs text-brand-textLight dark:text-dark-textLight">
                          Outside window: {option.outsideWindowPrice}
                        </span>
                      )}
                    </div>

                    <ul className="space-y-2">
                      {option.details.map((detail, dIdx) => (
                        <li key={dIdx} className="flex items-start gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
                          <Info className="w-4 h-4 text-brand-primary flex-shrink-0 mt-0.5" />
                          {detail}
                        </li>
                      ))}
                    </ul>
                  </MotionInView>
                );
              })}
            </div>

            {/* Call to Action */}
            <MotionInView
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="mt-10 text-center"
            >
              <p className="text-brand-textLight dark:text-dark-textLight mb-4">
                Need help with transportation? Call us for pickup reservations.
              </p>
              <a
                href="/contact"
                className="inline-flex items-center gap-2 bg-brand-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-brand-primaryDark transition-colors"
              >
                Contact Us for Reservations
              </a>
            </MotionInView>
          </>
        )}
      </div>
    </section>
  );
};

export default TransportationSection;
