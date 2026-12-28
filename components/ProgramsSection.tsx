import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import SwipeDots from '@/components/common/SwipeDots';
import MotionInView from './MotionInView';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import { usePrograms } from '../hooks/usePrograms';
import { useUpcomingSchedules } from '../hooks/useUpcomingSchedules';
import { AnimatedText, AnimatedSection, premiumEase } from './AnimatedText';
import { Link } from 'react-router-dom';
import OfferBadge from './programs/OfferBadge';
import { getPrimaryOffer } from '../utils/offerUtils';
import { getPublicScheduleText } from '@/utils/programSchedule';
import { trackHomepageProgramCardClicked } from '@/services/analytics';
import { useAutoSale } from '@/hooks/useAutoSale';
import { formatSaleDollars, parseDollarString, programSalePrice, residentialSaleLine } from '@/utils/programSale';
import { lightPhoto } from '@/utils/lightPhoto';

const formatDurationLabel = (duration: string): string =>
    duration.replace(/(\d[\d-]*)\s*Days?/i, '$1-Day Program');

// Default images for residential programs
const RESIDENTIAL_IMAGES: { [key: string]: string } = {
    'life-transformation-program': '/photos/three-friends.webp',
    'cancer-wellness-package': '/photos/hug.webp',
    'life-refresh-program': '/photos/walk.webp',
    '4-day-boost': '/photos/stretching.webp',
};
const RESIDENTIAL_IMAGE = '/photos/dining-hall.webp';

const ProgramsSection: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'digital' | 'residential'>('digital');

    // Fetch programs from Firestore with fallback to constants
    const { programs: digitalPrograms, loading: digitalLoading } = usePrograms({ type: 'digital', published: true });
    const { programs: residentialPrograms, loading: residentialLoading } = usePrograms({ type: 'residential', published: true });
    const { scheduleMap } = useUpcomingSchedules();
    const { phase: salePhase } = useAutoSale();

    const loading = activeTab === 'digital' ? digitalLoading : residentialLoading;
    const currentPrograms = activeTab === 'digital' ? digitalPrograms : residentialPrograms;

    // Extract features and outcomes from program sections
    const getProgramFeatures = (program: typeof digitalPrograms[0]): string[] => {
        const featuresSection = program.sections?.find(s => s.type === 'features');
        if (featuresSection && 'features' in featuresSection) {
            return featuresSection.features.map(f => f.title).slice(0, 5);
        }
        return [];
    };

    const getProgramOutcomes = (program: typeof digitalPrograms[0]): string[] => {
        const outcomesSection = program.sections?.find(s => s.type === 'outcomes');
        if (outcomesSection && 'outcomes' in outcomesSection) {
            return outcomesSection.outcomes;
        }
        return [];
    };

    return (
        <section id="programs" className="programs">
            {/* Header */}
            <div className="programs-head">
                <div>
                    <MotionInView as="p" className="kicker" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} transition={{ duration: 0.8 }}>
                        Proven Programs
                    </MotionInView>
                    <h2 className="display"><AnimatedText text="Programs That Deliver Real Results" delay={0.1} /></h2>
                    <MotionInView
                        as="p"
                        className="lede"
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.35, duration: 0.9, ease: premiumEase }}
                    >
                        For over 20 years, we've guided thousands through lifestyle-based programs rooted in the Natural Laws of Wellness.
                    </MotionInView>
                </div>
            </div>

            {/* Tabs */}
            <div className="programs-switch">
                <div className="programs-tabs">
                    <button type="button" aria-pressed={activeTab === 'residential'} onClick={() => setActiveTab('residential')}>
                        Residential Programs
                    </button>
                    <button type="button" aria-pressed={activeTab === 'digital'} onClick={() => setActiveTab('digital')}>
                        At Home Programs
                    </button>
                </div>

                {/* Dynamic Description */}
                <AnimatePresence mode="wait">
                    <motion.p
                        key={activeTab}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.25 }}
                    >
                        {activeTab === 'digital'
                            ? 'Embark on your health journey from the comfort of your homes guided by your Care Partner'
                            : 'Spend your time at our facility among others on their health journeys'
                        }
                    </motion.p>
                </AnimatePresence>
            </div>

            {/* Programs */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={activeTab}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35 }}
                >
                    {/* Loading State */}
                    {loading ? (
                        <div className="section-wait"><Loader2 className="animate-spin" aria-hidden="true" /></div>
                    ) : currentPrograms.length === 0 ? (
                        <div className="section-wait"><p>No programs available at this time.</p></div>
                    ) : activeTab === 'digital' ? (
                        <>
                        <div className="plans">
                            {currentPrograms.map((program, programIndex) => {
                                const features = getProgramFeatures(program);
                                const outcomes = getProgramOutcomes(program);
                                const primaryOffer = getPrimaryOffer(program.offers);
                                const upcomingSchedule = scheduleMap.get(program.slug || program.id);
                                // The program's own schedule text wins over the generic "Starting Soon".
                                const stripLabel = getPublicScheduleText(program) || (upcomingSchedule ? 'Starting Soon' : null);
                                // The automatic sale (utils/programSale.ts): 10% digital, 5% residential on 30 Nov.
                                const sale = programSalePrice(
                                    { type: program.type, slug: program.slug, name: program.name, price: parseDollarString(program.price) ?? 0 },
                                    salePhase,
                                );

                                return (
                                    <article key={program.id} className="plan">
                                        <div className="plan-title">
                                            <span className="plan-short" aria-hidden={program.shortName ? undefined : true}>
                                                {program.shortName || program.name.split(' ').map(w => w[0]).join('')}
                                            </span>
                                            <h3>{program.name}</h3>
                                            <p className="plan-tagline">"{program.tagline}"</p>
                                        </div>

                                        <div className="plan-body">
                                            {/* Schedule / Starting Soon */}
                                            {stripLabel && <p className="plan-strip">{formatDurationLabel(program.duration)} | {stripLabel}</p>}
                                            {program.isFeatured && !stripLabel && <p className="plan-strip">Most Popular</p>}

                                            <div className="plan-facts">
                                                <span>{formatDurationLabel(program.duration)}</span>
                                                {program.price && !sale && <strong>{program.price}</strong>}
                                                {sale && (
                                                    <span className="plan-sale">
                                                        <s>{program.price}</s>
                                                        <strong>{formatSaleDollars(sale.sale)}</strong>
                                                        <em>{sale.label}</em>
                                                    </span>
                                                )}
                                                {sale && program.type === 'residential' && <p>{residentialSaleLine(program)}</p>}
                                            </div>

                                            {features.length > 0 && (
                                                <ul className="plan-list">
                                                    {features.slice(0, 4).map((feature, i) => <li key={i}><Check size={17} aria-hidden="true" />{feature}</li>)}
                                                </ul>
                                            )}

                                            {outcomes.length > 0 && (
                                                <p className="plan-outcome"><span>Outcomes:</span> {outcomes[0]}</p>
                                            )}

                                            {primaryOffer && (
                                                <div className="plan-offer">
                                                    <p><strong>{primaryOffer.shortLabel || primaryOffer.title}</strong> <em>LIMITED OFFER</em></p>
                                                    <p>{primaryOffer.description}</p>
                                                </div>
                                            )}

                                            <Link
                                                to={`/programs/${program.slug}`}
                                                className="btn"
                                                onClick={() => trackHomepageProgramCardClicked(
                                                    program.slug || program.id,
                                                    program.name,
                                                    activeTab,
                                                    programIndex,
                                                )}
                                            >
                                                {program.cta || 'Learn More'}
                                                <ArrowRight size={20} aria-hidden="true" />
                                            </Link>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                        <SwipeDots />
                        </>
                    ) : (
                        /* Residential programs: the same card with a photo */
                        <>
                        <div className="plans">
                            {currentPrograms.map((program) => {
                                const features = getProgramFeatures(program);
                                const outcomes = getProgramOutcomes(program);
                                const primaryOffer = getPrimaryOffer(program.offers);
                                const upcomingSchedule = scheduleMap.get(program.slug || program.id);
                                const programImage = program.heroImage || RESIDENTIAL_IMAGES[program.slug] || RESIDENTIAL_IMAGE;

                                return (
                                    <article key={program.id} className="plan plan--stay">
                                        <div className="stay-photo">
                                            <img src={lightPhoto(programImage)} alt={program.name} loading="lazy" />
                                            {primaryOffer && <OfferBadge offer={primaryOffer} className="stay-offer" />}
                                        </div>
                                        <div className="plan-body">
                                            {/* Starting Soon */}
                                            {upcomingSchedule && <p className="plan-strip">{formatDurationLabel(program.duration)} | Starting Soon</p>}
                                            <h3>{program.name}</h3>
                                            <p className="plan-tagline">"{program.tagline}"</p>
                                            <p className="stay-facts">
                                                <span>{formatDurationLabel(program.duration)}</span>
                                                {program.alumni && <span>Alumni Only</span>}
                                            </p>
                                            {features.length > 0 && (
                                                <ul className="plan-list">
                                                    {features.slice(0, 4).map((feature, i) => <li key={i}><Check size={17} aria-hidden="true" />{feature}</li>)}
                                                </ul>
                                            )}
                                            {outcomes.length > 0 && (
                                                <div className="stay-outcomes">
                                                    <p>Expected Outcomes</p>
                                                    {outcomes.slice(0, 3).map((outcome, i) => <p key={i}>{outcome}</p>)}
                                                </div>
                                            )}
                                            <Link to={`/programs/${program.slug}`} className="btn">
                                                {program.cta || 'Explore Program'}
                                                <ArrowRight size={20} aria-hidden="true" />
                                            </Link>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                        <SwipeDots />
                        </>
                    )}
                </motion.div>
            </AnimatePresence>

            {/* Bottom CTA */}
            <AnimatedSection className="programs-end" delay={0.1}>
                <p>Explore all our wellness programs and find the perfect fit for you</p>
                <a href="/programs" className="btn">
                    See All Programs
                    <ArrowRight size={20} aria-hidden="true" />
                </a>
            </AnimatedSection>
        </section>
    );
};

export default ProgramsSection;
