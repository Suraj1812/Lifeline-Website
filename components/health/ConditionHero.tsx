import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { HealthCondition } from '../../types/healthCondition';
import PageHeroPhoto from '../PageHeroPhoto';
import FacilityOnlyNotice from './FacilityOnlyNotice';

interface ConditionHeroProps {
  condition: HealthCondition;
}

/** The top of a health page: the same dark side and photo as every other inner page (styles/site.css, .page-hero). */
const ConditionHero: React.FC<ConditionHeroProps> = ({ condition }) => (
  <section className="page-hero" data-height="tall">
    <PageHeroPhoto key={condition.heroImage} src={condition.heroImage} alt={condition.title} />
    <div className="page-hero-words">
      <nav aria-label="Breadcrumb" className="page-hero-path">
        <Link to="/">Home</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="page-hero-step">Health Focus</span>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">{condition.shortTitle}</span>
      </nav>

      <p className="kicker">{condition.title}</p>
      <h1 className="display">{condition.heroHeadline}</h1>
      <p className="lede">{condition.heroSubheadline}</p>
      {condition.facilityOnly && <FacilityOnlyNotice variant="hero-badge" />}

      <div className="page-hero-acts">
        <Link to={condition.heroCTA.link} className="btn">
          {condition.heroCTA.text}
          <ChevronRight size={20} aria-hidden="true" />
        </Link>
        <Link to="/contact" className="btn">Talk to Care Partner</Link>
      </div>
    </div>
  </section>
);

export default ConditionHero;
