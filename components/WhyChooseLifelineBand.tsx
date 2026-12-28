import React, { useMemo } from 'react';
import MotionInView from './MotionInView';
import { Calendar, Users, HeartHandshake, BarChart3, Award, TrendingUp, Star, Shield } from 'lucide-react';
import { AnimatedText, premiumEase } from './AnimatedText';
import { useStatBadges } from '@/contexts/SiteContentContext';

// Icon mapping for dynamic stats
const iconMap: { [key: string]: React.ReactNode } = {
    calendar: <Calendar aria-hidden="true" />,
    users: <Users aria-hidden="true" />,
    handshake: <HeartHandshake aria-hidden="true" />,
    chart: <BarChart3 aria-hidden="true" />,
    award: <Award aria-hidden="true" />,
    trending: <TrendingUp aria-hidden="true" />,
    star: <Star aria-hidden="true" />,
    shield: <Shield aria-hidden="true" />,
};

// Static fallback stats
const STATIC_STATS = [
    {
        icon: 'calendar',
        value: "20+",
        label: "Years",
        sublabel: "Of Transforming Lives"
    },
    {
        icon: 'users',
        value: "Thousands",
        label: "Served",
        sublabel: "Lives Changed Globally"
    },
    {
        icon: 'handshake',
        value: "Human",
        label: "Coach-in-the-Loop",
        sublabel: "Real Support, Real Results"
    },
    {
        icon: 'chart',
        value: "100%",
        label: "Transparent",
        sublabel: "Measurable Outcomes"
    },
];

// One line under the heading. A line break never leaves a loose bar at the end (styles/home.css).
const PROMISES = ['For 20+ Years', 'Thousands Served Globally', 'Coach-in-the-Loop', 'Transparent Outcomes'];

const WhyChooseLifelineBand: React.FC = () => {
    // Use dynamic content from Firestore with fallback to static stats
    const { badges: dynamicStats, loading } = useStatBadges();

    const stats = useMemo(() => {
        if (dynamicStats && dynamicStats.length > 0) {
            return dynamicStats
                .filter(s => s.isActive)
                .map(s => ({
                    icon: s.icon,
                    value: s.value,
                    label: s.label,
                    sublabel: s.sublabel,
                }));
        }
        return STATIC_STATS;
    }, [dynamicStats]);

    return (
        <section className="why on-dark">
            <figure className="why-photo">
                <img src="/photos/cooking.webp" alt="A guest and a Lifeline team member preparing a fresh plant-based meal together" width={1600} height={1066} loading="lazy" />
            </figure>
            <div className="why-body">
                <h2 className="display"><AnimatedText text="Why Choose Lifeline?" /></h2>
                <p className="lede why-line">
                    {PROMISES.map((promise, idx) => (
                        <React.Fragment key={promise}>
                            {idx > 0 && <span className="why-bar"> | </span>}
                            <span>{promise}</span>
                        </React.Fragment>
                    ))}
                </p>

                <ul className="why-stats">
                    {stats.map((stat, idx) => (
                        <MotionInView
                            as="li"
                            key={idx}
                            initial={{ opacity: 0, y: 24 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.09, duration: 0.9, ease: premiumEase }}
                        >
                            <strong>{stat.value}</strong>
                            <span className="why-label">{iconMap[stat.icon] || iconMap.calendar}{stat.label}</span>
                            <span className="why-sub">{stat.sublabel}</span>
                        </MotionInView>
                    ))}
                </ul>
            </div>
        </section>
    );
};

export default WhyChooseLifelineBand;
