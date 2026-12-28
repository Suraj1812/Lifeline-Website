import React from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import PageHeroPhoto from './PageHeroPhoto';

interface PageHeroProps {
    title: string;
    subtitle?: string;
    description?: string;
    backgroundImage?: string;
    breadcrumbs?: { label: string; href: string }[];
    cta?: { text: string; href: string };
    centered?: boolean;
    height?: 'short' | 'medium' | 'tall';
    /** Phones: smaller title, no breadcrumbs, less empty space, actions right under the title. For long titles. */
    isCompactOnPhone?: boolean;
    /** Buttons under the description. */
    actions?: React.ReactNode;
}

/** The top of an inner page: where you are, what the page is about and what to do, with its photo growing out of the dark side the words are on. */
const PageHero: React.FC<PageHeroProps> = ({
    title,
    subtitle,
    description,
    backgroundImage = '/photos/building.webp',
    breadcrumbs = [],
    cta,
    height = 'medium',
    isCompactOnPhone = false,
    actions,
}) => (
    <section className="page-hero" data-height={height} data-compact={isCompactOnPhone || undefined}>
        <PageHeroPhoto key={backgroundImage} src={backgroundImage} />
        <div className="page-hero-words">
            {breadcrumbs.length > 0 && (
                <nav aria-label="Breadcrumb" className="page-hero-path">
                    <Link to="/">Home</Link>
                    {breadcrumbs.map((crumb, idx) => (
                        <React.Fragment key={idx}>
                            <ChevronRight size={14} aria-hidden="true" />
                            {idx === breadcrumbs.length - 1
                                ? <span aria-current="page">{crumb.label}</span>
                                : <Link to={crumb.href}>{crumb.label}</Link>}
                        </React.Fragment>
                    ))}
                </nav>
            )}

            {subtitle && <p className="kicker">{subtitle}</p>}
            <h1 className="display">{title}</h1>
            {description && <p className="lede">{description}</p>}
            {actions && <div className="page-hero-acts">{actions}</div>}
            {cta && (
                <div className="page-hero-acts">
                    <Link to={cta.href} className="btn">{cta.text} <ArrowRight size={18} aria-hidden="true" /></Link>
                </div>
            )}
        </div>
    </section>
);

export default PageHero;
