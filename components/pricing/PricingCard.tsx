import React from 'react';
import { motion } from 'framer-motion';
import MotionInView from '../MotionInView';
import { Check, Star, Clock, Users } from 'lucide-react';
import { formatSaleDollars } from '@/utils/programSale';

/** The automatic sale on this card (utils/programSale.ts): its price, pill label and an optional line below. */
export interface PricingCardSale {
  price: number;
  label: string;
  note?: string;
}

interface PricingCardProps {
  name: string;
  subtitle?: string;
  price: number;
  originalPrice?: number;
  discount?: string;
  companionPrice?: number;
  duration?: string;
  features: string[];
  featured?: boolean;
  note?: string;
  index?: number;
  sale?: PricingCardSale;
}

const PricingCard: React.FC<PricingCardProps> = ({
  name,
  subtitle,
  price,
  originalPrice,
  discount,
  companionPrice,
  duration,
  features,
  featured,
  note,
  index = 0,
  sale,
}) => {
  return (
    <MotionInView
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.5 }}
      className={`relative rounded-3xl p-6 md:p-8 h-full flex flex-col ${
        featured
          ? 'bg-gradient-to-br from-brand-primary to-brand-primaryDark text-white shadow-2xl scale-[1.02]'
          : 'bg-white dark:bg-dark-bgSecondary shadow-lg border border-gray-100 dark:border-dark-border'
      }`}
    >
      {/* Featured Badge */}
      {featured && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <span className="inline-flex items-center gap-1 bg-brand-accent text-brand-text px-4 py-1 rounded-full text-sm font-semibold shadow-lg">
            <Star className="w-4 h-4" />
            Most Popular
          </span>
        </div>
      )}

      {/* Discount Badge */}
      {discount && !featured && (
        <div className="absolute -top-3 right-4">
          <span className="inline-flex items-center bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold shadow-lg">
            {discount} OFF
          </span>
        </div>
      )}

      {/* Header */}
      <div className="mb-6">
        <h3 className={`text-xl md:text-2xl font-bold mb-1 ${
          featured ? 'text-white' : 'text-brand-text dark:text-dark-text'
        }`}>
          {name}
        </h3>
        {subtitle && (
          <p className={`text-sm ${
            featured ? 'text-white/70' : 'text-brand-textLight dark:text-dark-textLight'
          }`}>
            {subtitle}
          </p>
        )}
      </div>

      {/* Pricing */}
      <div className="mb-6">
        <div className={`flex items-baseline gap-2${sale ? ' flex-wrap' : ''}`}>
          <span className={`${sale ? 'text-3xl md:text-4xl' : 'text-4xl md:text-5xl'} font-bold ${
            featured ? 'text-white' : 'text-brand-text dark:text-dark-text'
          }`}>
            {sale ? formatSaleDollars(sale.price) : <>${price.toLocaleString()}</>}
          </span>
          {sale ? (
            <span className={`text-lg line-through ${
              featured ? 'text-white/50' : 'text-brand-textLight dark:text-dark-textLight'
            }`}>
              ${price.toLocaleString()}
            </span>
          ) : originalPrice && (
            <span className={`text-lg line-through ${
              featured ? 'text-white/50' : 'text-brand-textLight dark:text-dark-textLight'
            }`}>
              ${originalPrice.toLocaleString()}
            </span>
          )}
        </div>

        {sale && (
          <div className="mt-2 space-y-1">
            <span className="inline-block px-2 py-0.5 bg-red-600 text-white text-xs font-semibold rounded-full">
              {sale.label}
            </span>
            {sale.note && (
              <p className={`text-sm font-medium ${
                featured ? 'text-white' : 'text-brand-text dark:text-dark-text'
              }`}>
                {sale.note}
              </p>
            )}
          </div>
        )}

        {duration && (
          <div className={`flex items-center gap-2 mt-2 ${
            featured ? 'text-white/80' : 'text-brand-textLight dark:text-dark-textLight'
          }`}>
            <Clock className="w-4 h-4" />
            <span className="text-sm">{duration}</span>
          </div>
        )}

        {companionPrice && (
          <div className={`flex items-center gap-2 mt-2 ${
            featured ? 'text-white/80' : 'text-brand-textLight dark:text-dark-textLight'
          }`}>
            <Users className="w-4 h-4" />
            <span className="text-sm">Companion: ${companionPrice.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Features */}
      <ul className="space-y-3 flex-1 mb-6">
        {features.map((feature, idx) => (
          <li key={idx} className="flex items-start gap-3">
            <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
              featured ? 'bg-white/20' : 'bg-brand-primaryLight dark:bg-dark-primaryLight'
            }`}>
              <Check className={`w-3 h-3 ${
                featured ? 'text-white' : 'text-brand-primary'
              }`} />
            </div>
            <span className={`text-sm ${
              featured ? 'text-white/90' : 'text-brand-text dark:text-dark-text'
            }`}>
              {feature}
            </span>
          </li>
        ))}
      </ul>

      {/* Note */}
      {note && (
        <p className={`text-xs mb-4 ${
          featured ? 'text-white/60' : 'text-brand-textLight dark:text-dark-textLight'
        }`}>
          * {note}
        </p>
      )}

      {/* CTA */}
      <motion.a
        href="/contact"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className={`block w-full text-center py-3 rounded-xl font-semibold transition-all ${
          featured
            ? 'bg-white text-brand-primary hover:bg-white/90'
            : 'bg-brand-primary text-white hover:bg-brand-primaryDark'
        }`}
      >
        Inquire Now
      </motion.a>
    </MotionInView>
  );
};

export default PricingCard;
