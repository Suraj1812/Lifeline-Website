import React from 'react';
import MotionInView from './MotionInView';
import { ArrowRight } from 'lucide-react';
import { AnimatedText, premiumEase } from './AnimatedText';
import { Link } from 'react-router-dom';
import { trackHomepageQuizCtaClicked } from '@/services/analytics';

const FEATURES = [
    { value: '19', label: 'Questions' },
    { value: '~5', label: 'Minutes' },
    { value: '9', label: 'Domains' },
];

const WellnessQuizCTA: React.FC = () => (
    <section className="score">
        <div className="score-words">
            <h2 className="display">
                <AnimatedText text="Discover Your" />
                <br />
                <AnimatedText text="Selfcare Score" delay={0.12} />
            </h2>
            <MotionInView
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.9, ease: premiumEase }}
            >
                <p className="lede">Take our comprehensive selfcare assessment and get personalized insights across 9 wellness domains.</p>
                <p className="score-note">Understand how well your current self-care supports your wellbeing.</p>
            </MotionInView>
            <div className="score-go">
                <Link
                    to="/assessment"
                    className="btn"
                    onClick={() => trackHomepageQuizCtaClicked('Take the Selfcare Assessment', '/assessment')}
                >
                    Take the Selfcare Assessment
                    <ArrowRight size={20} aria-hidden="true" />
                </Link>
                <p>Syncs with the Lifeline app for your wellness journey.</p>
            </div>
        </div>
        <ul className="score-facts">
            {FEATURES.map((feature) => (
                <li key={feature.label}>
                    <strong>{feature.value}</strong>
                    <span>{feature.label}</span>
                </li>
            ))}
        </ul>
    </section>
);

export default WellnessQuizCTA;
