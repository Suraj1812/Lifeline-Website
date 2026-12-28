import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import MotionInView from './MotionInView';
import {
  Clock,
  ArrowRight,
  ArrowLeft,
  MapPin,
  Star,
  Check,
  ChevronDown,
  ClipboardCheck,
  Utensils,
  BookOpen,
  UserCheck,
  Dumbbell,
  HeartPulse,
  Leaf,
  Users,
  Sparkles,
  Bed,
  ClipboardList,
  Calendar,
  Phone,
  ExternalLink
} from 'lucide-react';
import { AnimatedSection, premiumEase } from './AnimatedText';
import ProgramLeadForm from './ProgramLeadForm';
import ProgramDatesSection from './schedules/ProgramDatesSection';
import { RESIDENTIAL_LOCATION, PROGRAM_FAQS } from '../constants';

// Icon mapping for detailed features
const iconMap: Record<string, React.ReactNode> = {
  'clipboard-check': <ClipboardCheck className="w-6 h-6" />,
  'utensils': <Utensils className="w-6 h-6" />,
  'book-open': <BookOpen className="w-6 h-6" />,
  'user-check': <UserCheck className="w-6 h-6" />,
  'dumbbell': <Dumbbell className="w-6 h-6" />,
  'heart-pulse': <HeartPulse className="w-6 h-6" />,
  'leaf': <Leaf className="w-6 h-6" />,
  'users': <Users className="w-6 h-6" />,
  'sparkles': <Sparkles className="w-6 h-6" />,
  'bed': <Bed className="w-6 h-6" />,
  'clipboard-list': <ClipboardList className="w-6 h-6" />,
};

interface DetailedFeature {
  title: string;
  subtitle?: string;
  icon: string;
  items?: string[];
}

interface ResidentialProgram {
  id: string;
  name: string;
  shortName?: string;
  tagline: string;
  duration: string;
  forWhom: string;
  features: string[];
  outcomes: string[];
  cta: string;
  heroImage?: string;
  description?: string;
  extendedDescription?: string;
  detailedFeatures?: DetailedFeature[];
  schedule?: string;
  includesNote?: string;
  alumni?: boolean;
}

interface ResidentialProgramDetailProps {
  program: ResidentialProgram;
}

const ResidentialProgramDetail: React.FC<ResidentialProgramDetailProps> = ({ program }) => {
  const [expandedFeature, setExpandedFeature] = useState<number | null>(null);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const faqs = PROGRAM_FAQS[program.id as keyof typeof PROGRAM_FAQS] || [];

  return (
    <div className="min-h-screen bg-brand-bg dark:bg-dark-bg">
      {/* Hero Section with Full-width Image */}
      <section className="relative h-[60vh] md:h-[70vh] overflow-hidden">
        {/* Background Image */}
        <div className="absolute inset-0">
          <img
            src={program.heroImage || "/photos/yoga-mat.webp"}
            alt={program.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-brand-text/95 via-brand-text/50 to-transparent" />
        </div>

        {/* Content Overlay */}
        <div className="relative h-full flex flex-col justify-end">
          <div className="max-w-6xl mx-auto px-4 pb-12 md:pb-16 w-full">
            {/* Title and Info */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
            >
              <span className="inline-block bg-brand-accent text-brand-text px-4 py-1 rounded-full text-sm font-medium mb-4">
                Residential Program
              </span>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-serif font-bold text-white mb-4">
                {program.name}
              </h1>
              <p className="text-xl md:text-2xl text-white/80 font-light max-w-2xl">
                {program.tagline}
              </p>

              {/* Quick Info Badges */}
              <div className="flex flex-wrap gap-4 mt-6">
                <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full text-white">
                  <Clock className="w-4 h-4" />
                  <span className="font-medium">{program.duration}</span>
                </div>
                {program.schedule && (
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full text-white">
                    <Calendar className="w-4 h-4" />
                    <span className="font-medium">{program.schedule}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full text-white">
                  <MapPin className="w-4 h-4" />
                  <span className="font-medium">{RESIDENTIAL_LOCATION.city}, {RESIDENTIAL_LOCATION.state}</span>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Description Section */}
      <section className="py-16 md:py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
            <AnimatedSection>
              <h2 className="text-2xl md:text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                About This Program
              </h2>
              <p className="text-lg text-brand-textLight dark:text-dark-textLight leading-relaxed">
                {program.description}
              </p>
            </AnimatedSection>

            <AnimatedSection delay={0.2}>
              <div className="bg-brand-primaryLight/30 dark:bg-dark-primaryLight/20 rounded-3xl p-8 border border-brand-primary/10">
                <p className="text-lg text-brand-text dark:text-dark-text leading-relaxed">
                  {program.extendedDescription}
                </p>
                {program.includesNote && (
                  <p className="mt-4 text-brand-primary font-medium flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    {program.includesNote}
                  </p>
                )}
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* Features Grid Section */}
      <section className="py-16 md:py-20 px-4 bg-white dark:bg-dark-bgSecondary">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
              What's Included
            </h2>
            <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
              Everything you need for a complete wellness transformation
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
            {program.detailedFeatures?.map((feature, idx) => (
              <MotionInView
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05, duration: 0.5 }}
                whileHover={{ y: -5 }}
                className="group"
              >
                <div
                  className={`bg-brand-bg dark:bg-dark-bg rounded-2xl p-6 h-full border border-brand-text/5 dark:border-dark-border transition-all duration-300 ${
                    feature.items ? 'cursor-pointer' : ''
                  } hover:shadow-lg hover:border-brand-primary/20`}
                  onClick={() => feature.items && setExpandedFeature(expandedFeature === idx ? null : idx)}
                >
                  <div className="w-12 h-12 rounded-xl bg-brand-accent/20 flex items-center justify-center text-brand-accent mb-4 group-hover:bg-brand-accent group-hover:text-white transition-all duration-300">
                    {iconMap[feature.icon] || <Check className="w-6 h-6" />}
                  </div>
                  <h3 className="font-semibold text-brand-text dark:text-dark-text mb-1">
                    {feature.title}
                  </h3>
                  {feature.subtitle && (
                    <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                      {feature.subtitle}
                    </p>
                  )}
                  {feature.items && (
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-xs text-brand-primary font-medium">
                        {feature.items.length} items included
                      </span>
                      <motion.div
                        animate={{ rotate: expandedFeature === idx ? 180 : 0 }}
                        transition={{ duration: 0.3 }}
                      >
                        <ChevronDown className="w-4 h-4 text-brand-textLight" />
                      </motion.div>
                    </div>
                  )}

                  {/* Expandable Items */}
                  <AnimatePresence>
                    {expandedFeature === idx && feature.items && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: premiumEase }}
                        className="overflow-hidden"
                      >
                        <ul className="mt-4 pt-4 border-t border-brand-text/10 dark:border-dark-border space-y-2">
                          {feature.items.map((item, itemIdx) => (
                            <li key={itemIdx} className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
                              <Check className="w-3 h-3 text-brand-accent flex-shrink-0" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </MotionInView>
            ))}
          </div>
        </div>
      </section>

      {/* Outcomes Section */}
      <section className="py-16 md:py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <AnimatedSection>
              <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                Expected Outcomes
              </h2>
              <p className="text-brand-textLight dark:text-dark-textLight mb-8">
                What you can expect to achieve during your time with us:
              </p>
              <ul className="space-y-4">
                {program.outcomes.map((outcome, idx) => (
                  <MotionInView
                    as="li"
                    key={idx}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1, duration: 0.5 }}
                    className="flex items-start gap-4"
                  >
                    <div className="w-8 h-8 rounded-full bg-brand-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-lg text-brand-text dark:text-dark-text">{outcome}</span>
                  </MotionInView>
                ))}
              </ul>
            </AnimatedSection>

            {/* Lead Form Card */}
            <AnimatedSection delay={0.2}>
              <div className="bg-gradient-to-br from-brand-primary to-brand-primaryDark rounded-3xl p-8 text-white shadow-2xl">
                <h3 className="text-2xl font-bold mb-2">Ready to Transform?</h3>
                <p className="text-white/80 mb-6">
                  Leave your details and we'll send you complete program information.
                </p>
                <ProgramLeadForm
                  programId={program.id}
                  programName={program.name}
                  variant="card"
                  source="residential-detail"
                />
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* Upcoming Dates Section */}
      <ProgramDatesSection
        programId={program.id}
        programName={program.name}
      />

      {/* Location Section */}
      <section className="py-16 md:py-20 px-4 bg-brand-bg dark:bg-dark-bg">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
              Our Location
            </h2>
            <p className="text-brand-textLight dark:text-dark-textLight max-w-2xl mx-auto">
              {RESIDENTIAL_LOCATION.description}
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Map */}
            <MotionInView
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              className="rounded-3xl overflow-hidden shadow-lg h-[300px] md:h-[400px]"
            >
              <iframe
                src={RESIDENTIAL_LOCATION.mapEmbedUrl}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="Lifeline Wellness Institute Location"
              />
            </MotionInView>

            {/* Location Info Card */}
            <MotionInView
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-brand-bg dark:bg-dark-bg rounded-3xl p-8 border border-brand-text/5 dark:border-dark-border"
            >
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 rounded-xl bg-brand-primary/10 flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-6 h-6 text-brand-primary" />
                </div>
                <div>
                  <h3 className="font-bold text-xl text-brand-text dark:text-dark-text mb-1">
                    {RESIDENTIAL_LOCATION.name}
                  </h3>
                  <p className="text-brand-textLight dark:text-dark-textLight">
                    {RESIDENTIAL_LOCATION.fullAddress}
                  </p>
                </div>
              </div>

              {/* Rating */}
              <div className="flex items-center gap-3 mb-6 pb-6 border-b border-brand-text/10 dark:border-dark-border">
                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-5 h-5 ${
                        i < Math.floor(RESIDENTIAL_LOCATION.rating)
                          ? 'text-yellow-400 fill-current'
                          : 'text-gray-300'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-bold text-brand-text dark:text-dark-text">
                  {RESIDENTIAL_LOCATION.rating}
                </span>
              </div>

              {/* Actions */}
              <div className="space-y-3">
                <a
                  href={RESIDENTIAL_LOCATION.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full bg-brand-primary text-white py-3 rounded-xl font-semibold hover:bg-brand-primaryDark transition-all"
                >
                  Get Directions
                  <ExternalLink className="w-4 h-4" />
                </a>
                <a
                  href="tel:+1-309-289-2150"
                  className="flex items-center justify-center gap-2 w-full bg-brand-bg dark:bg-dark-bgTertiary text-brand-text dark:text-dark-text py-3 rounded-xl font-semibold border border-brand-text/10 dark:border-dark-border hover:bg-brand-text/5 transition-all"
                >
                  <Phone className="w-4 h-4" />
                  Call Us
                </a>
              </div>
            </MotionInView>
          </div>
        </div>
      </section>

      {/* FAQs Section */}
      {faqs.length > 0 && (
        <section className="py-16 md:py-20 px-4">
          <div className="max-w-3xl mx-auto">
            <AnimatedSection className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                Frequently Asked Questions
              </h2>
              <p className="text-brand-textLight dark:text-dark-textLight">
                Everything you need to know about {program.name}
              </p>
            </AnimatedSection>

            <div className="space-y-4">
              {faqs.map((faq, idx) => (
                <MotionInView
                  key={idx}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="bg-white dark:bg-dark-bgSecondary rounded-2xl overflow-hidden border border-brand-text/5 dark:border-dark-border"
                >
                  <button
                    onClick={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
                    className="w-full p-6 text-left flex items-center justify-between gap-4"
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
                        <div className="px-6 pb-6">
                          <p className="text-brand-textLight dark:text-dark-textLight leading-relaxed">
                            {faq.answer}
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </MotionInView>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Final CTA Section */}
      <section className="py-16 md:py-20 px-4 bg-brand-text dark:bg-dark-bgTertiary">
        <div className="max-w-4xl mx-auto text-center">
          <MotionInView
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
          >
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-white mb-4">
              Ready to Begin Your Journey?
            </h2>
            <p className="text-white/70 mb-8 max-w-2xl mx-auto">
              Take the first step toward lasting wellness transformation with {program.name}.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <motion.a
                href="/contact"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="inline-flex items-center gap-2 bg-brand-accent text-brand-text px-8 py-4 rounded-full font-semibold shadow-lg hover:shadow-xl transition-all"
              >
                {program.cta}
                <ArrowRight className="w-5 h-5" />
              </motion.a>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Link
                  to="/programs"
                  className="inline-flex items-center gap-2 bg-white/10 text-white px-8 py-4 rounded-full font-semibold border border-white/20 hover:bg-white/20 transition-all"
                >
                  <ArrowLeft className="w-5 h-5" />
                  View All Programs
                </Link>
              </motion.div>
            </div>
          </MotionInView>
        </div>
      </section>
    </div>
  );
};

export default ResidentialProgramDetail;
