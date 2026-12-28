import React, { useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useHealthCondition } from '../../contexts/SiteContentContext';
import { HealthCondition as HealthConditionType } from '../../types/healthCondition';
import { HealthCondition as CMSHealthCondition } from '../../types/siteContent';

// Import components
import ConditionHero from '../../components/health/ConditionHero';
import EmpathySection from '../../components/health/EmpathySection';
import ConditionSymptoms from '../../components/health/ConditionSymptoms';
import RecommendedPrograms from '../../components/health/RecommendedPrograms';
import ConditionTestimonials from '../../components/health/ConditionTestimonials';
import ConditionFAQ from '../../components/health/ConditionFAQ';
import ConditionLeadCapture from '../../components/health/ConditionLeadCapture';
import ConditionCTA from '../../components/health/ConditionCTA';
import UpcomingProgramsCalendar from '@/components/calendar';
import TopicArticles from '@/components/blog/TopicArticles';
import SEOHead from '@/components/seo/SEOHead';
import FAQSchema from '@/components/seo/FAQSchema';
import BreadcrumbSchema from '@/components/seo/BreadcrumbSchema';
import HealthConditionSchema from '@/components/seo/HealthConditionSchema';
import { useHoldPage } from '@/hooks/usePageLoading';

/**
 * Convert CMS health condition to component-compatible type
 * Adds isPrimary flag to programs for component compatibility
 */
const convertToComponentType = (cmsCondition: CMSHealthCondition): HealthConditionType => ({
  ...cmsCondition,
  primaryProgram: {
    ...cmsCondition.primaryProgram,
    isPrimary: true,
  },
  secondaryPrograms: cmsCondition.secondaryPrograms.map((p) => ({
    ...p,
    isPrimary: false,
  })),
});

const PAGE_ACCENT = '#1F6B55';

const HealthConditionPage: React.FC = () => {
  const { conditionSlug } = useParams<{ conditionSlug: string }>();
  const navigate = useNavigate();

  // Get the condition data from CMS with fallback to constants
  const { condition: cmsCondition, loading } = useHealthCondition(conditionSlug || '');

  // Convert CMS type to component-compatible type
  const condition = useMemo(() => {
    if (!cmsCondition) return undefined;
    return convertToComponentType(cmsCondition);
  }, [cmsCondition]);

  // Below the photo every condition uses the brand green, so buttons and labels stay easy to read.
  const pageCondition = useMemo(() => (condition ? { ...condition, color: PAGE_ACCENT } : undefined), [condition]);

  // The loading screen stays until there is a condition to show, also while an unknown address goes to the home page.
  useHoldPage(!condition);

  // Redirect to home if condition not found (only after loading is complete)
  useEffect(() => {
    if (conditionSlug && !loading && !condition) {
      navigate('/', { replace: true });
    }
  }, [conditionSlug, condition, loading, navigate]);

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [conditionSlug]);


  // Show loading state while fetching or redirecting
  if (loading || !condition || !pageCondition) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-bg dark:bg-dark-bg">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-brand-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-brand-textLight dark:text-dark-textLight">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="health-page min-h-screen bg-brand-bg dark:bg-dark-bg">
      <SEOHead
        title={condition.metaTitle}
        description={condition.metaDescription}
        image={condition.heroImage}
        canonical={`https://www.atlifeline.org/health/${conditionSlug}`}
      />
      <FAQSchema faqs={condition.faqs} />
      <BreadcrumbSchema items={[
        { label: 'Health', href: '/health' },
        { label: condition.title },
      ]} />
      <HealthConditionSchema
        name={condition.title}
        description={condition.metaDescription}
        symptoms={condition.symptoms?.map(s => s.name)}
        url={`https://www.atlifeline.org/health/${conditionSlug}`}
        image={condition.heroImage}
      />
      {/* Section 1: Hero */}
      <ConditionHero condition={condition} />

      <div className="health-page">
      {/* Section 2: Empathy Section */}
      <EmpathySection condition={pageCondition} />

      {/* Section 3: Symptoms Grid */}
      <ConditionSymptoms condition={pageCondition} />

      {/* Section 4: Recommended Programs */}
      <RecommendedPrograms condition={pageCondition} />

      {/* Section 4.5: Program Calendar */}
      <UpcomingProgramsCalendar
        variant="compact"
        showHeader={true}
        showFilters={true}
        className="bg-white dark:bg-dark-bg"
      />

      {/* Section 5: Testimonials */}
      <ConditionTestimonials condition={pageCondition} />

      {/* Section 6: FAQ */}
      <ConditionFAQ condition={pageCondition} />

      {/* Section 6.5: Latest Lifeline Blog articles on this topic (hidden when there are none) */}
      <TopicArticles topicSlug={conditionSlug || ''} topicTitle={condition.title} />

      {/* Section 7: Lead Capture */}
      <ConditionLeadCapture condition={pageCondition} />

      {/* Section 8: Final CTA */}
      <ConditionCTA condition={pageCondition} />
      </div>
    </div>
  );
};

export default HealthConditionPage;
