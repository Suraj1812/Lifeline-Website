import React, { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Hero from '../components/Hero';
import ProgramsSection from '../components/ProgramsSection';
import UpcomingEvents from '../components/UpcomingEvents';
import WellnessQuizCTA from '../components/WellnessQuizCTA';
import WhyChooseLifelineBand from '../components/WhyChooseLifelineBand';
import WisdomVideos from '../components/WisdomVideos';
import TopSellingItems from '../components/TopSellingItems';
import AppShowcase from '../components/AppShowcase';
import Testimonials from '../components/Testimonials';
import FAQ from '../components/FAQ';
import ContactBanner from '../components/ContactBanner';
import LatestBlogArticles from '@/components/blog/LatestBlogArticles';
import SEOHead from '@/components/seo/SEOHead';
import OrganizationSchema from '@/components/seo/OrganizationSchema';
import WebsiteSchema from '@/components/seo/WebsiteSchema';
import { useToast } from '@/contexts/ToastContext';
import { useSectionVisibility } from '@/hooks/useSectionVisibility';
import { trackHomepageSectionVisible } from '@/services/analytics';

// Wraps a homepage section with an IntersectionObserver so we fire
// homepage_section_visible exactly once per section per session (taxonomy §3.2).
const TrackedHomepageSection: React.FC<{ name: string; children: React.ReactNode }> = ({ name, children }) => {
    const ref = useSectionVisibility<HTMLDivElement>(
        `homepage:${name}`,
        () => trackHomepageSectionVisible(name),
    );
    return <div ref={ref}>{children}</div>;
};

const HomePage: React.FC = () => {
    const toast = useToast();
    const [searchParams, setSearchParams] = useSearchParams();

    useEffect(() => {
        if (searchParams.get('donation') === 'cancelled') {
            toast.info('Donation cancelled', "You weren't charged.");
            const next = new URLSearchParams(searchParams);
            next.delete('donation');
            setSearchParams(next, { replace: true });
        }
        // Run once per URL with the param present
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <>
            <SEOHead pathname="/" />
            <OrganizationSchema />
            <WebsiteSchema />
            <TrackedHomepageSection name="hero"><Hero /></TrackedHomepageSection>
            <TrackedHomepageSection name="programs"><ProgramsSection /></TrackedHomepageSection>
            <TrackedHomepageSection name="upcoming_events"><UpcomingEvents /></TrackedHomepageSection>
            <TrackedHomepageSection name="quiz_cta"><WellnessQuizCTA /></TrackedHomepageSection>
            <TrackedHomepageSection name="why_choose"><WhyChooseLifelineBand /></TrackedHomepageSection>
            <TrackedHomepageSection name="wisdom_videos"><WisdomVideos /></TrackedHomepageSection>
            <TrackedHomepageSection name="top_selling"><TopSellingItems /></TrackedHomepageSection>
            <LatestBlogArticles />
            <TrackedHomepageSection name="app_showcase"><AppShowcase /></TrackedHomepageSection>
            <TrackedHomepageSection name="testimonials"><Testimonials /></TrackedHomepageSection>
            <TrackedHomepageSection name="faq"><FAQ /></TrackedHomepageSection>
            <TrackedHomepageSection name="contact_banner"><ContactBanner /></TrackedHomepageSection>
        </>
    );
};

export default HomePage;
