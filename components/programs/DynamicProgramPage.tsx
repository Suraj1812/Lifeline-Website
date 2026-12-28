import React, { useEffect, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Program, ProgramSection, TestimonialsSection } from "../../types/program";
import { trackViewProgram, trackProgramSectionVisible, trackProgramEnrollCtaClicked } from "@/services/analytics";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { useSectionVisibility } from "@/hooks/useSectionVisibility";
import { useStoriesSwitch } from "@/components/StoriesSwitchGate";
import SEOHead from "@/components/seo/SEOHead";
import CourseSchema from "@/components/seo/CourseSchema";
import FAQSchema from "@/components/seo/FAQSchema";
import BreadcrumbSchema from "@/components/seo/BreadcrumbSchema";
import HeroSectionRenderer, { type HeroEnrollCta } from "./sections/HeroSectionRenderer";
import DescriptionSectionRenderer from "./sections/DescriptionSectionRenderer";
import FeaturesSectionRenderer from "./sections/FeaturesSectionRenderer";
import OutcomesSectionRenderer from "./sections/OutcomesSectionRenderer";
import PricingSectionRenderer from "./sections/PricingSectionRenderer";
import FAQSectionRenderer from "./sections/FAQSectionRenderer";
import TestimonialsSectionRenderer from "./sections/TestimonialsSectionRenderer";
import CTASectionRenderer from "./sections/CTASectionRenderer";
import GallerySectionRenderer from "./sections/GallerySectionRenderer";
import CustomHTMLSectionRenderer from "./sections/CustomHTMLSectionRenderer";
import StorySectionRenderer from "./sections/StorySectionRenderer";
import JourneySectionRenderer from "./sections/JourneySectionRenderer";
import TransformationSectionRenderer from "./sections/TransformationSectionRenderer";
import QuoteSectionRenderer from "./sections/QuoteSectionRenderer";
import ImmersiveGallerySectionRenderer from "./sections/ImmersiveGallerySectionRenderer";
import PhilosophySectionRenderer from "./sections/PhilosophySectionRenderer";
import StatsSectionRenderer from "./sections/StatsSectionRenderer";
import { ProgramOffersDisplay } from "./offers";
import MobileEnrollBar from "./MobileEnrollBar";
import { ProgramScheduleProvider, useProgramScheduleInfo } from "@/hooks/useProgramSchedule";
import { formatBatchDay, formatEnrollBy } from "@/utils/programSchedule";
import { useAutoSale } from "@/hooks/useAutoSale";
import { formatSaleDollars, parseDollarString, programSalePrice, residentialSaleLine } from "@/utils/programSale";

interface DynamicProgramPageProps {
  program: Program;
}

const AUTO_STORIES_ID = "auto-stories";
// With the site-wide stories on, a stories block counts as seen when a tenth of it is on screen.
// The usual half is never on screen at once for a block that is much taller than a phone.
const STORIES_SEEN_THRESHOLD = 0.1;

// The stories block a program page gets when it has none of its own. It goes just above the
// block that holds the sign-up box; with no box, above the closing call to action; with
// neither, at the end. The id never changes, so React keeps the block mounted.
function withAutoStories(visible: ProgramSection[], all: ProgramSection[]): ProgramSection[] {
  // A stories block that staff hid counts too: they turned stories off for this page.
  if (visible.length === 0 || all.some((s) => s.type === "testimonials")) return visible;

  let at = visible.findIndex((s) => s.type === "outcomes" && s.showLeadForm);
  if (at === -1) at = visible.findIndex((s) => s.type === "cta");
  if (at === -1) at = visible.length;

  const stories: TestimonialsSection = {
    id: AUTO_STORIES_ID,
    type: "testimonials",
    heading: "What participants say",
    isVisible: true,
    order: at < visible.length ? visible[at].order - 0.5 : visible[visible.length - 1].order + 1,
  };
  return [...visible.slice(0, at), stories, ...visible.slice(at)];
}

const BOX_WATCH_MS = 3000;
// A smooth scroll takes up to about a second to arrive. The watch runs that much longer.
const SMOOTH_SCROLL_MS = 1000;
const BOX_MOVE_PX = 8;
const VISITOR_INPUTS: ReadonlyArray<keyof WindowEventMap> = ["wheel", "touchstart", "keydown", "mousedown", "pointerdown"];

// Where the page layout puts an element, measured from the top of the page. Scrolling does not
// change it, and neither does an entrance animation (that moves a box with a transform).
function pageTop(element: HTMLElement): number {
  let top = 0;
  for (let node: Element | null = element; node instanceof HTMLElement; node = node.offsetParent) {
    top += node.offsetTop;
  }
  return top;
}

/**
 * Keeps a box where the page scrolled it to. A block that loads late above the box (stories,
 * photos) pushes it down the page, away from where the scroll aimed. While the watch runs, the
 * page scrolls to the box again each time the layout has moved it by more than a few pixels.
 * The first sign of the visitor (wheel, touch, key, mouse) ends the watch: from then on the
 * scroll position is theirs. Returns the function that ends the watch early.
 */
function keepInPlace(target: HTMLElement, block: ScrollLogicalPosition, watchMs: number): () => void {
  const endsAt = performance.now() + watchMs;
  let aimedAt = pageTop(target);
  let frame = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    VISITOR_INPUTS.forEach((type) => window.removeEventListener(type, stop, true));
  };
  const check = (now: number) => {
    if (now > endsAt || !target.isConnected) {
      stop();
      return;
    }
    const top = pageTop(target);
    if (Math.abs(top - aimedAt) > BOX_MOVE_PX) {
      aimedAt = top;
      target.scrollIntoView({ behavior: "auto", block });
    }
    frame = requestAnimationFrame(check);
  };

  VISITOR_INPUTS.forEach((type) => window.addEventListener(type, stop, { capture: true, passive: true }));
  frame = requestAnimationFrame(check);
  return stop;
}

// Wraps each section with an IntersectionObserver so we fire
// program_section_visible exactly once per (program, section) per session.
function TrackedSection({
  section,
  program,
  threshold,
  children,
}: {
  section: ProgramSection;
  program: Program;
  threshold?: number;
  children: React.ReactNode;
}) {
  const sectionName = section.type;
  const ref = useSectionVisibility<HTMLDivElement>(
    `program_detail:${program.slug}:${section.id || sectionName}`,
    () => trackProgramSectionVisible(program.slug, sectionName),
    threshold,
  );
  return <div ref={ref}>{children}</div>;
}

// Main section renderer component
function SectionRenderer({
  section,
  program,
  heroCta,
  isStoriesOn,
}: {
  section: ProgramSection;
  program: Program;
  heroCta?: HeroEnrollCta;
  isStoriesOn: boolean;
}) {
  switch (section.type) {
    case "hero":
      return (
        <>
          <HeroSectionRenderer section={section} program={program} enrollCta={heroCta} />
          <ProgramOffersDisplay program={program} location="hero" />
        </>
      );
    case "description":
      return <DescriptionSectionRenderer section={section} />;
    case "features":
      return <FeaturesSectionRenderer section={section} />;
    case "outcomes":
      return (
        <>
          <OutcomesSectionRenderer section={section} program={program} />
          {/* Insert secondary offers after outcomes, before pricing/CTA */}
          <ProgramOffersDisplay program={program} location="secondary" />
        </>
      );
    case "pricing":
      return <PricingSectionRenderer section={section} program={program} />;
    case "faq":
      return <FAQSectionRenderer section={section} programSlug={program.slug} />;
    case "testimonials":
      return <TestimonialsSectionRenderer section={section} program={program} isStoriesOn={isStoriesOn} />;
    case "cta":
      return (
        <>
          <ProgramOffersDisplay program={program} location="cta" />
          <CTASectionRenderer section={section} program={program} useDynamicCTA={true} />
        </>
      );
    case "gallery":
      return <GallerySectionRenderer section={section} />;
    case "custom":
      return <CustomHTMLSectionRenderer section={section} />;
    case "story":
      return <StorySectionRenderer section={section} />;
    case "journey":
      return <JourneySectionRenderer section={section} />;
    case "transformation":
      return <TransformationSectionRenderer section={section} />;
    case "quote":
      return <QuoteSectionRenderer section={section} />;
    case "immersive-gallery":
      return <ImmersiveGallerySectionRenderer section={section} />;
    case "philosophy":
      return <PhilosophySectionRenderer section={section} />;
    case "stats":
      return <StatsSectionRenderer section={section} />;
    default:
      return null;
  }
}

export default function DynamicProgramPage({ program }: DynamicProgramPageProps) {
  // Track view_program event once per page load
  const hasTracked = useRef(false);

  useEffect(() => {
    if (!hasTracked.current) {
      hasTracked.current = true;
      const priceInCents = program.enrollmentConfig?.priceInCents;
      trackViewProgram(program, priceInCents);
    }
  }, [program]);

  // Schedule text and next open batch, shared with the blocks that sit beside an Enroll button.
  const scheduleInfo = useProgramScheduleInfo(program);

  // The automatic sale (utils/programSale.ts) for the simple header's price: 10% digital, 5% residential on 30 Nov.
  const { phase: salePhase } = useAutoSale();
  const sale = programSalePrice(
    { type: program.type, slug: program.slug, name: program.name, price: parseDollarString(program.price) ?? 0 },
    salePhase,
  );

  // Filter visible sections and sort by order
  const allSections = program.sections;
  const visibleSections = useMemo(
    () => (allSections || []).filter((s) => s.isVisible).sort((a, b) => a.order - b.order),
    [allSections],
  );

  // Whether the site-wide stories are on. The page that draws this one waits for the answer
  // (StoriesSwitchGate), and the answer does not change while the visitor is on the page, so no
  // block is pushed in or swapped later.
  const isStoriesOn = useStoriesSwitch();

  // What the page draws. With the site-wide stories on, a page with no stories block gets one.
  const pageSections = useMemo(
    () => (isStoriesOn ? withAutoStories(visibleSections, allSections || []) : visibleSections),
    [isStoriesOn, visibleSections, allSections],
  );

  // Check if there's a hero section
  const hasHeroSection = visibleSections.some((s) => s.type === "hero");

  // An At Home program gets one button at the top that jumps to its enrollment box. The box
  // lives in the outcomes block, so no box means no button. Residential pages work by enquiry
  // and keep their hero as it is.
  const hasEnrollmentBox = visibleSections.some((s) => s.type === "outcomes" && s.showLeadForm);
  const enrollmentModel = program.enrollmentConfig?.model;
  // A residential stay sold online is the one residential page with a button: it goes to the
  // stay's price box (components/programs/sections/StayCTA.tsx, id "enroll-action").
  const isStay = !!program.enrollmentConfig?.stay;
  const heroCtaLabel =
    isStay
      ? program.enrollmentConfig?.paymentButtonText || "Reserve my room"
      : program.type === "residential" || !hasEnrollmentBox
      ? undefined
      : enrollmentModel === "payment"
        // This button scrolls to the price box (which keeps its own "Enroll Now"), so it says what is there.
        ? "See price & dates"
        : enrollmentModel === "kyh-booking"
          ? "Book Your Assessment"
          : enrollmentModel === "scheduled"
            ? "Reserve Your Spot"
            : undefined;

  // Ends the watch that keeps the sign-up box in place after the page scrolled to it.
  const stopBoxWatch = useRef<(() => void) | null>(null);
  useEffect(() => () => stopBoxWatch.current?.(), []);

  const showEnrollmentBox = (behavior: ScrollBehavior) => {
    // The price and button when the page has them, else the box itself.
    const target = document.getElementById("enroll-action") || document.getElementById("enrollment");
    if (!target) return;
    // A box taller than the screen shows from its top, so its heading is not cut off.
    const isTall = target.getBoundingClientRect().height > window.innerHeight * 0.8;
    const block = isTall ? "start" : "center";
    target.scrollIntoView({ behavior, block });
    // Keyboard and screen-reader users land in the box too, not back at the top of the page.
    target.focus({ preventScroll: true });
    // A block that loads late above the box pushes it away. For 3 seconds the page puts it back.
    // Only with the site-wide stories on: with them off, the page scrolls exactly as it did before.
    stopBoxWatch.current?.();
    stopBoxWatch.current = isStoriesOn
      ? keepInPlace(target, block, BOX_WATCH_MS + (behavior === "smooth" ? SMOOTH_SCROLL_MS : 0))
      : null;
  };

  const scrollToEnrollment = () => {
    bufferEvent("cta_clicked", {
      metadata: { programSlug: program.slug, ctaType: "hero_enroll", pageUrl: window.location.href },
    });
    trackProgramEnrollCtaClicked(program.slug, program.name, "hero");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    showEnrollmentBox(reduceMotion ? "auto" : "smooth");
  };

  // The checkout page sends a visitor here when the program is not sold online (a batch card or
  // a chat link pointed at checkout). That visitor asked to sign up, so the page opens at its box.
  const routeState: unknown = useLocation().state;
  const cameToEnroll =
    typeof routeState === "object" && routeState !== null && "scrollToEnrollment" in routeState &&
    routeState.scrollToEnrollment === true;
  useEffect(() => {
    if (!cameToEnroll) return;
    // After the page change has settled: the site scrolls to the top on every page change.
    const timer = window.setTimeout(() => showEnrollmentBox("auto"), 400);
    return () => window.clearTimeout(timer);
  }, [cameToEnroll]);

  // Under the button: the next batch, for a pay-and-start program that has schedule text.
  const nextBatch = scheduleInfo?.nextBatch;
  const heroCaption =
    scheduleInfo && enrollmentModel === "payment"
      ? nextBatch
        ? [`Next batch ${formatBatchDay(nextBatch.startDate)}`, formatEnrollBy(nextBatch.lastEnrollmentDate, scheduleInfo.todayKey)]
            .filter(Boolean)
            .join(" · ")
        : ""
      : undefined;

  // Phones: a slim price + Enroll bar for the same programs whose hero button scrolls to the price box.
  const showMobileEnrollBar = !isStay && program.type !== "residential" && hasEnrollmentBox && enrollmentModel === "payment";

  const heroCta: HeroEnrollCta | undefined = heroCtaLabel
    ? { label: heroCtaLabel, onClick: scrollToEnrollment, caption: heroCaption }
    : undefined;

  // Extract FAQ data from visible sections for schema markup
  const faqSection = visibleSections.find(s => s.type === 'faq');
  const programFaqs = (faqSection as any)?.content?.faqs || (faqSection as any)?.faqs || [];

  return (
    <ProgramScheduleProvider value={scheduleInfo}>
    <div className="program-page min-h-screen bg-brand-bg dark:bg-dark-bg">
      <SEOHead
        title={program.metaTitle || `${program.name} | Lifeline Wellness Institute`}
        description={program.metaDescription || program.tagline || ''}
        canonical={`https://www.atlifeline.org/programs/${program.slug || program.id}`}
      />
      <CourseSchema
        name={program.name}
        description={program.metaDescription || program.tagline || ''}
        courseMode={program.type === 'residential' ? 'onsite' : program.type === 'digital' ? 'online' : 'blended'}
        duration={program.duration || undefined}
        price={program.enrollmentConfig?.priceInCents ? program.enrollmentConfig.priceInCents / 100 : undefined}
      />
      <BreadcrumbSchema items={[
        { label: 'Programs', href: '/programs' },
        { label: program.name },
      ]} />
      {programFaqs.length > 0 && <FAQSchema faqs={programFaqs} />}
      {/* Floating Offer Badge */}
      <ProgramOffersDisplay program={program} location="floating" />
      {showMobileEnrollBar && <MobileEnrollBar program={program} />}

      {/* If no hero section, show a simple header */}
      {!hasHeroSection && (
        <div className="relative h-[50vh] min-h-[400px] bg-slate-950 flex items-center justify-center overflow-hidden">
          {/* Background gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-900/20 via-slate-950 to-amber-900/10" />

          {/* Content */}
          <div className="relative max-w-4xl mx-auto text-center px-6">
            <span className="inline-block text-xs font-medium uppercase tracking-[0.3em] text-emerald-400 mb-4">
              {program.type === "residential" ? "Residential Program" : "Digital Program"}
            </span>
            <h1
              className="text-4xl md:text-5xl lg:text-6xl font-serif text-white mb-4"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {program.name}
            </h1>
            <p className="text-xl text-white/70 font-light">
              {program.tagline}
            </p>

            {/* Quick info badges */}
            <div className="flex flex-wrap justify-center gap-4 mt-8">
              {program.duration && (
                <span className="bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full text-white text-sm">
                  {program.duration}
                </span>
              )}
              {program.price && !sale && (
                <span className="bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full text-white text-sm">
                  {program.price}
                </span>
              )}
              {sale && (
                <span className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm px-4 py-2 rounded-full text-white text-sm">
                  <span className="text-white/50 line-through text-xs">{program.price}</span>
                  {formatSaleDollars(sale.sale)}
                  <span className="px-2 py-0.5 bg-red-600 text-white text-xs font-semibold rounded-full">{sale.label}</span>
                </span>
              )}
              {sale && program.type === 'residential' && (
                <p className="basis-full text-center text-sm font-medium text-white/90">{residentialSaleLine(program)}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Render all visible sections, each wrapped with visibility tracking */}
      {pageSections.map((section) => (
        <TrackedSection
          key={section.id}
          section={section}
          program={program}
          threshold={isStoriesOn && section.type === "testimonials" ? STORIES_SEEN_THRESHOLD : undefined}
        >
          <SectionRenderer section={section} program={program} heroCta={heroCta} isStoriesOn={isStoriesOn} />
        </TrackedSection>
      ))}

      {/* If no sections at all, show a placeholder */}
      {visibleSections.length === 0 && (
        <div className="py-32 px-6 text-center bg-gradient-to-b from-slate-50 to-white">
          <div className="max-w-md mx-auto">
            <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-emerald-100 flex items-center justify-center">
              <svg className="w-8 h-8 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
            </div>
            <h3 className="text-xl font-serif text-gray-900 mb-2" style={{ fontFamily: "'Playfair Display', serif" }}>
              Coming Soon
            </h3>
            <p className="text-gray-500">
              This program page is being crafted. Check back soon for the full experience.
            </p>
          </div>
        </div>
      )}
    </div>
    </ProgramScheduleProvider>
  );
}
