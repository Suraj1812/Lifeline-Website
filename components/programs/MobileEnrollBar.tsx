import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { Program } from "@/types/program";
import { useAutoSale } from "@/hooks/useAutoSale";
import { formatSaleDollars, parseDollarString, programSalePrice } from "@/utils/programSale";
import { getActiveOffers } from "@/utils/offerUtils";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { trackProgramEnrollCtaClicked } from "@/services/analytics";

interface Props {
  program: Program;
}

/**
 * Phones only: after the hero, a slim bar keeps the price and an Enroll button one tap away. It hides while the
 * page's own price box is on screen, so there are never two buttons in view. Laptop view is unchanged.
 * Owner decision, 20 Dec 2026 (DYH ad campaign); shown on every pay-online program page.
 */
export default function MobileEnrollBar({ program }: Props) {
  const { phase: salePhase } = useAutoSale();
  const [isShown, setIsShown] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const pastHero = window.scrollY > window.innerHeight * 0.8;
      const box = document.getElementById("enrollment") || document.getElementById("enroll-action");
      const rect = box?.getBoundingClientRect();
      const boxInView = !!rect && rect.top < window.innerHeight && rect.bottom > 0;
      setIsShown(pastHero && !boxInView);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const sale = programSalePrice(
    { type: program.type, slug: program.slug, name: program.name, price: parseDollarString(program.price) ?? 0 },
    salePhase,
  );
  const priceText = sale ? formatSaleDollars(sale.sale) : program.price;
  const hasPartnerOffer = getActiveOffers(program.offers).some((o) => o.type === "partner");

  const onEnroll = () => {
    bufferEvent("cta_clicked", {
      metadata: { programSlug: program.slug, ctaType: "mobile_bar", pageUrl: window.location.href },
    });
    trackProgramEnrollCtaClicked(program.slug, program.name, "sticky");
  };

  return (
    <div
      aria-hidden={!isShown}
      className={`md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-brand-text/95 backdrop-blur-md
        pl-4 pr-24 pt-3 transition-transform duration-300 ${isShown ? "translate-y-0" : "translate-y-full pointer-events-none"}`}
      style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))" }}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-white">
          {priceText && <span className="font-semibold">{priceText}</span>}
          {hasPartnerOffer && <span className="text-white/80"> · partner free</span>}
        </p>
        <Link
          to={`/programs/${program.slug}/enroll`}
          onClick={onEnroll}
          tabIndex={isShown ? 0 : -1}
          className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-full bg-brand-secondary px-5 py-2.5 text-sm font-semibold text-brand-text shadow-md"
        >
          Enroll
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
