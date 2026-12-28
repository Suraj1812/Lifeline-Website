import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, CreditCard, Phone, ExternalLink } from 'lucide-react';
import MotionInView from '../components/MotionInView';
import PageHero from '../components/PageHero';
import ResidentialPricingSection from '../components/pricing/ResidentialPricingSection';
import DigitalPricingSection from '../components/pricing/DigitalPricingSection';
import AdditionalPackagesSection from '../components/pricing/AdditionalPackagesSection';
import TransportationSection from '../components/pricing/TransportationSection';
import { AnimatedSection, premiumEase } from '../components/AnimatedText';
import { CONTACT_INFO } from '../constants';
import { useSiteSettings } from '@/contexts/SiteContentContext';
import SEOHead from '@/components/seo/SEOHead';
import FAQSchema from '@/components/seo/FAQSchema';

const pricingFaqs = [
  {
    question: 'Do you offer financing options?',
    answer: 'Yes! We work with a third-party finance agency to make our programs accessible. Please call 800-504-4053 or visit MedLoan Finance to apply.',
    hasLink: true,
    linkUrl: 'https://www.medloanfinance.com/creditapp.asp?did=13645',
    linkText: 'Apply for Financing'
  },
  {
    question: 'How do I reserve my spot?',
    answer: 'To reserve your spot, select your preferred program and dates, then contact us to complete your registration. A deposit may be required to secure your reservation.',
  },
  {
    question: 'What is included in the program price?',
    answer: 'All residential program prices include private accommodations, all meals, health evaluations, therapies, workshops, group activities, and post-program follow-up plans.',
  },
  {
    question: 'Are there discounts for families?',
    answer: 'Yes! We offer special companion rates for family members joining the program. Children also receive significant discounts. Contact us for family package details.',
  },
  {
    question: 'What is your cancellation policy?',
    answer: 'We understand plans can change. Please contact us at least 14 days before your program start date for cancellation or rescheduling options.',
  },
];

const PricingPage: React.FC = () => {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  // Use dynamic site settings with fallback to constants
  const { settings } = useSiteSettings();
  const contactPhone = settings?.contact?.phone || CONTACT_INFO.phone;

  return (
    <div className="min-h-screen bg-brand-bg dark:bg-dark-bg">
      <SEOHead pathname="/pricing" />
      <FAQSchema faqs={pricingFaqs} />
      <PageHero
        title="Affordable Wellness"
        subtitle="Program Pricing"
        description="Lifeline Wellness Institute offers affordable programs to help you with your health transformation journey."
        breadcrumbs={[{ label: 'Pricing', href: '/pricing' }]}
        height="medium"
        backgroundImage="/photos/walk.webp"
      />

      {/* Main Residential Packages */}
      <ResidentialPricingSection />

      {/* At Home / Digital Programs */}
      <DigitalPricingSection />

      {/* Additional Options */}
      <AdditionalPackagesSection />

      {/* Transportation */}
      <TransportationSection />

      {/* Financing & FAQs */}
      <section className="py-20 px-4 bg-white dark:bg-dark-bgSecondary">
        <div className="max-w-4xl mx-auto">
          <AnimatedSection className="text-center mb-12">
            <div className="inline-flex items-center gap-2 bg-brand-primaryLight dark:bg-dark-primaryLight px-4 py-2 rounded-full mb-4">
              <CreditCard className="w-4 h-4 text-brand-primary" />
              <span className="text-sm font-medium text-brand-primary">Financing Available</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
              Frequently Asked <span className="text-brand-primary">Questions</span>
            </h2>
            <p className="text-brand-textLight dark:text-dark-textLight">
              Everything you need to know about pricing and payments.
            </p>
          </AnimatedSection>

          <div className="space-y-3">
            {pricingFaqs.map((faq, idx) => (
              <MotionInView
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                className="bg-brand-bg dark:bg-dark-bg rounded-2xl overflow-hidden border border-gray-100 dark:border-dark-border"
              >
                <button
                  onClick={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4"
                >
                  <span className="font-semibold text-brand-text dark:text-dark-text">
                    {faq.question}
                  </span>
                  <motion.div
                    animate={{ rotate: expandedFaq === idx ? 180 : 0 }}
                    transition={{ duration: 0.3 }}
                    className="flex-shrink-0"
                  >
                    <ChevronDown className="w-5 h-5 text-brand-textLight dark:text-dark-textLight" />
                  </motion.div>
                </button>
                <AnimatePresence>
                  {expandedFaq === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: premiumEase }}
                    >
                      <div className="px-5 pb-5">
                        <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">
                          {faq.answer}
                        </p>
                        {faq.hasLink && (
                          <a
                            href={faq.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 mt-3 text-brand-primary hover:underline font-medium"
                          >
                            {faq.linkText}
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </MotionInView>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 px-4 bg-gradient-to-br from-brand-primary to-brand-primaryDark">
        <div className="max-w-4xl mx-auto text-center">
          <MotionInView
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
          >
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-4">
              Ready to Transform Your Health?
            </h2>
            <p className="text-white/80 mb-8 max-w-2xl mx-auto">
              Contact us today to learn more about our programs and find the perfect package for your wellness journey.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <motion.a
                href="/contact"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="inline-flex items-center gap-2 bg-white text-brand-primary px-8 py-4 rounded-full font-semibold shadow-lg"
              >
                Inquire Now
              </motion.a>
              <motion.a
                href={`tel:${contactPhone}`}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="inline-flex items-center gap-2 bg-white/10 text-white px-8 py-4 rounded-full font-semibold border border-white/20"
              >
                <Phone className="w-5 h-5" />
                {contactPhone}
              </motion.a>
            </div>
          </MotionInView>
        </div>
      </section>
    </div>
  );
};

export default PricingPage;
