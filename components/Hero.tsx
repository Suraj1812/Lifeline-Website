import React, { useMemo } from 'react';
import MotionInView from './MotionInView';
import { ArrowRight, Heart, Brain, Leaf, Activity, Sun, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import HeroCarousel from './hero/HeroCarousel';
import { HEALTH_FOCUS_AREAS } from '../constants';
import { AnimatedText, premiumEase } from './AnimatedText';
import { trackHomepageHealthFocusClicked } from '@/services/analytics';
import { useHealthFocusAreas } from '@/contexts/SiteContentContext';

const iconMap: { [key: string]: React.ReactNode } = {
  stomach: <Activity aria-hidden="true" />,
  heart: <Heart aria-hidden="true" />,
  ribbon: <Shield aria-hidden="true" />,
  cycle: <Sun aria-hidden="true" />,
  brain: <Brain aria-hidden="true" />,
  leaf: <Leaf aria-hidden="true" />,
};

const Hero: React.FC = () => {
  // Use dynamic content from Firestore with fallback to constants
  const { areas: dynamicAreas } = useHealthFocusAreas();

  const healthAreas = useMemo(() => {
    if (dynamicAreas && dynamicAreas.length > 0) {
      return dynamicAreas.filter(a => a.isActive);
    }
    return HEALTH_FOCUS_AREAS;
  }, [dynamicAreas]);

  return (
    <>
      <HeroCarousel />

      {/* Health Focus Areas Section */}
      <section className="focus">
        <div className="focus-head">
          <h2 className="display"><AnimatedText text="What Brings You Here?" /></h2>
          <MotionInView
            as="p"
            className="lede"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.9, ease: premiumEase }}
          >
            Select the area you'd like to focus on and we'll guide you to the right program
          </MotionInView>
        </div>

        <ul className="focus-list">
          {healthAreas.map((area, idx) => (
            <MotionInView
              as="li"
              key={area.id}
              initial={{ opacity: 0, y: 34 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: (idx % 3) * 0.07, duration: 0.9, ease: premiumEase }}
            >
              <Link
                to={(area as any).programLink || '/programs'}
                onClick={() => trackHomepageHealthFocusClicked(area.title, (area as any).programLink || '/programs')}
              >
                <span className="focus-icon" style={{ color: area.color }}>{iconMap[area.icon]}</span>
                <h3>{area.title}</h3>
                <p>{area.description}</p>
                <span className="focus-go">View Program <ArrowRight size={18} aria-hidden="true" /></span>
              </Link>
            </MotionInView>
          ))}
        </ul>
      </section>
    </>
  );
};

export default Hero;
