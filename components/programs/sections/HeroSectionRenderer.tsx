import React from "react";
import { Calendar, Clock, MapPin, ArrowDown } from "lucide-react";
import PageHeroPhoto from "@/components/PageHeroPhoto";
import { HeroSection, Program } from "../../../types/program";
import { getPublicScheduleText } from "@/utils/programSchedule";
import { useAutoSale } from "@/hooks/useAutoSale";
import { formatSaleDollars, parseDollarString, programSalePrice, residentialSaleLine } from "@/utils/programSale";

/** The one action at the top of an At Home program page. It jumps to the enrollment box. */
export interface HeroEnrollCta {
  label: string;
  onClick: () => void;
  /** One short line under the button, e.g. the next batch. An empty string keeps its space. */
  caption?: string;
}

interface HeroSectionRendererProps {
  section: HeroSection;
  program: Program;
  enrollCta?: HeroEnrollCta;
}

/** The top of a program page: what it is, when it starts, how long, where and how much, and the one button. */
export default function HeroSectionRenderer({
  section,
  program,
  enrollCta,
}: HeroSectionRendererProps) {
  const title = section.title || program.name;
  const subtitle = section.subtitle || program.tagline;
  const backgroundImage =
    section.backgroundImage ||
    program.heroImage ||
    "/photos/yoga-mat.webp";
  const isResidential = program.type === "residential";
  const scheduleText = getPublicScheduleText(program);
  // The automatic sale (utils/programSale.ts): 10% digital, 5% residential on 30 Nov.
  const { phase: salePhase } = useAutoSale();
  const sale = programSalePrice(
    { type: program.type, slug: program.slug, name: program.name, price: parseDollarString(program.price) ?? 0 },
    salePhase,
  );

  const scrollToContent = () => {
    window.scrollTo({ top: window.innerHeight - 100, behavior: 'smooth' });
  };

  return (
    <section className="page-hero program-hero" data-height="tall">
      <PageHeroPhoto key={backgroundImage} src={backgroundImage} alt={title} />

      <div className="page-hero-words">
        <p className="kicker">{isResidential ? "Residential Experience" : "Digital Program"}</p>
        <h1 className="display">{title}</h1>
        {subtitle && <p className="lede">{subtitle}</p>}

        {/* When the program starts: the one fact a visitor must not miss, so it gets a row of its own.
            Plain text, not a box: it must not look like the page's button (owner, 20 Dec 2026). */}
        {scheduleText && (
          <p className="program-hero-date"><Calendar size={20} aria-hidden="true" />{scheduleText}</p>
        )}

        {section.showBadges && (
          <div className="program-hero-facts">
            {program.duration && (
              <span><Clock size={18} aria-hidden="true" />{program.duration}</span>
            )}
            {isResidential && program.location && (
              <span><MapPin size={18} aria-hidden="true" />{program.location.city}, {program.location.state}</span>
            )}
            {program.price && (
              <span>
                <strong>{sale ? formatSaleDollars(sale.sale) : program.price}</strong>
                {sale ? (
                  <>
                    <s>{program.price}</s>
                    <b>{sale.label}</b>
                  </>
                ) : program.originalPrice && <s>{program.originalPrice}</s>}
              </span>
            )}
            {sale && isResidential && <p>{residentialSaleLine(program)}</p>}
          </div>
        )}

        {/* The one action of the page: jump to the enrollment box */}
        {enrollCta && (
          <div className="program-hero-act">
            <button type="button" className="btn" onClick={enrollCta.onClick}>
              {enrollCta.label}
              <ArrowDown size={19} aria-hidden="true" />
            </button>
            {enrollCta.caption !== undefined && <p>{enrollCta.caption}</p>}
          </div>
        )}

        <button type="button" className="program-hero-more" data-extra={enrollCta ? "" : undefined} onClick={scrollToContent}>
          Discover <ArrowDown size={18} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
