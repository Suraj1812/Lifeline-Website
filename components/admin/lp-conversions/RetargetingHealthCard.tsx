/**
 * RetargetingHealthCard — client-side diagnostic of which ad pixels are
 * actually loaded vs configured-but-missing.
 *
 * State machine per platform (data-integrity rule #7):
 *   unconfigured            — env var missing at build time
 *   configured-not-loaded   — env var set but script tag/window global missing
 *                              (could be consent denied, script blocked, or pre-load race)
 *   consent-denied          — env var set, gtag consent shows ads denied
 *   active                  — all three signals positive
 *   public-only             — Meta: set, but it loads only for signed-out visitors on public pages
 *                              (services/analytics/metaPixelGate.ts), never in admin, so this page cannot see it
 */
import { useEffect, useState } from "react";
import { Check, AlertCircle, AlertTriangle, MinusCircle, Megaphone, Info } from "lucide-react";

interface PixelStatus {
  key: "gads" | "meta" | "tiktok" | "clarity";
  label: string;
  state: "unconfigured" | "configured-not-loaded" | "consent-denied" | "active" | "public-only";
  configuredId: string | null;
  note: string;
  asAgencyForId?: string;
}

function describeWindow(): {
  fbq: boolean;
  gtag: boolean;
  ttq: boolean;
  clarity: boolean;
  metaScript: boolean;
  ttScript: boolean;
  gtagScript: boolean;
  clarityScript: boolean;
  adConsentGranted: boolean | null;
} {
  if (typeof window === "undefined") {
    return { fbq: false, gtag: false, ttq: false, clarity: false, metaScript: false, ttScript: false, gtagScript: false, clarityScript: false, adConsentGranted: null };
  }
  const w = window as unknown as {
    fbq?: unknown;
    gtag?: unknown;
    ttq?: { track?: unknown };
    clarity?: unknown;
    dataLayer?: Array<unknown>;
  };
  const metaScript = !!document.querySelector('script[src*="connect.facebook.net"]');
  const ttScript = !!document.querySelector('script[src*="analytics.tiktok.com"]');
  const gtagScript = !!document.querySelector('script[src*="googletagmanager.com/gtag"]');
  const clarityScript = !!document.querySelector('script[src*="clarity.ms"]');
  // Check most recent consent update in dataLayer
  let adConsentGranted: boolean | null = null;
  const layer = Array.isArray(w.dataLayer) ? w.dataLayer : [];
  for (let i = layer.length - 1; i >= 0; i--) {
    const item = layer[i] as Record<string, unknown> | unknown[] | null;
    if (Array.isArray(item) && item[0] === "consent" && item[1] === "update" && item[2] && typeof item[2] === "object") {
      const settings = item[2] as Record<string, unknown>;
      if (settings.ad_storage === "granted") adConsentGranted = true;
      else if (settings.ad_storage === "denied") adConsentGranted = false;
      break;
    }
  }
  return {
    fbq: typeof w.fbq === "function",
    gtag: typeof w.gtag === "function",
    ttq: typeof w.ttq?.track === "function",
    clarity: typeof w.clarity === "function",
    metaScript,
    ttScript,
    gtagScript,
    clarityScript,
    adConsentGranted,
  };
}

export default function RetargetingHealthCard() {
  const [status, setStatus] = useState<PixelStatus[]>([]);

  useEffect(() => {
    // Poll up to 5s for pixels to load (consent-load race tolerance)
    let elapsed = 0;
    const interval = 500;
    const tick = () => {
      const env = import.meta.env as Record<string, string | undefined>;
      const gadsId = env.VITE_GADS_CONVERSION_ID || null;
      const metaId = env.VITE_META_PIXEL_ID || null;
      const ttId = env.VITE_TIKTOK_PIXEL_ID || null;
      // Clarity is loaded in index.html with hardcoded ID v6z5difh77, on www.atlifeline.org only.
      const clarityId = "v6z5difh77";
      const w = describeWindow();

      const stateOf = (
        configured: boolean,
        scriptPresent: boolean,
        globalPresent: boolean,
        respectsAdConsent: boolean,
      ): PixelStatus["state"] => {
        if (!configured) return "unconfigured";
        if (respectsAdConsent && w.adConsentGranted === false) return "consent-denied";
        if (!scriptPresent || !globalPresent) return "configured-not-loaded";
        return "active";
      };

      const next: PixelStatus[] = [
        {
          key: "gads",
          label: "Google Ads",
          state: stateOf(!!gadsId, w.gtagScript, w.gtag, false),
          configuredId: gadsId,
          note: gadsId ? `Conversion ID configured: ${gadsId}` : "Conversion ID missing in .env.production",
          asAgencyForId: "VITE_GADS_CONVERSION_ID (AW-XXXXXXXXXX) + VITE_GADS_CONVERSION_LABEL_LEAD",
        },
        {
          key: "meta",
          label: "Meta Pixel",
          state: metaId ? "public-only" : "unconfigured",
          configuredId: metaId,
          note: metaId
            ? "Set. Loads only for signed-out visitors on public pages, never in admin, so it can't be checked here. Check with Meta Pixel Helper on a workshop page."
            : "Pixel ID missing in .env.production (no Meta retargeting)",
          asAgencyForId: metaId ? undefined : "VITE_META_PIXEL_ID (16-digit ID from Meta Events Manager)",
        },
        {
          key: "tiktok",
          label: "TikTok",
          state: stateOf(!!ttId, w.ttScript, w.ttq, true),
          configuredId: ttId,
          note: ttId ? `Pixel ID configured: ${ttId}` : "Pixel ID missing in .env.production (no TikTok retargeting)",
          asAgencyForId: "VITE_TIKTOK_PIXEL_ID (alphanumeric from TikTok Events Manager)",
        },
        {
          key: "clarity",
          label: "Microsoft Clarity",
          state: stateOf(true, w.clarityScript, w.clarity, false),
          configuredId: clarityId,
          note: "Session recordings + heatmaps. Loaded on the live site only.",
        },
      ];
      setStatus(next);
      elapsed += interval;
      if (elapsed < 5000) setTimeout(tick, interval);
    };
    const t = setTimeout(tick, 200);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="rounded-xl border border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgSecondary p-5">
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-brand-primary" /> Retargeting health
        </h3>
        <p className="text-[11px] text-gray-500 dark:text-gray-400">Server-side CAPI tokens not visible from browser — check Cloud Functions env.</p>
      </div>
      {status.length === 0 ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 rounded bg-gray-100 dark:bg-gray-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <ul className="space-y-2">
          {status.map((p) => {
            const isActive = p.state === "active";
            const isUnconfigured = p.state === "unconfigured";
            const isPublicOnly = p.state === "public-only";
            const Icon = isActive ? Check : isUnconfigured ? MinusCircle : isPublicOnly ? Info : AlertTriangle;
            const tone =
              isActive
                ? "border-emerald-200 dark:border-emerald-900/30 bg-emerald-50/40 dark:bg-emerald-900/10 text-emerald-700 dark:text-emerald-300"
                : isUnconfigured || isPublicOnly
                  ? "border-gray-200 dark:border-dark-border bg-gray-50/40 dark:bg-gray-800/30 text-gray-500 dark:text-gray-400"
                  : "border-amber-200 dark:border-amber-900/30 bg-amber-50/40 dark:bg-amber-900/10 text-amber-700 dark:text-amber-300";
            const stateLabel =
              isActive ? "active"
              : isUnconfigured ? "unconfigured"
              : isPublicOnly ? "public pages only"
              : p.state === "consent-denied" ? "consent denied"
              : "configured · not loaded";
            return (
              <li key={p.key} className={`rounded-lg border px-3 py-2 ${tone}`}>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4" />
                    <span className="text-sm font-medium">{p.label}</span>
                    <span className="text-[10px] uppercase tracking-wide opacity-70">{stateLabel}</span>
                  </div>
                  {p.configuredId && <span className="text-[11px] tabular-nums opacity-70">{p.configuredId}</span>}
                </div>
                <p className="text-[11px] mt-1 opacity-80">{p.note}</p>
                {!isActive && p.asAgencyForId && (
                  <p className="text-[11px] mt-1 opacity-90 flex items-start gap-1">
                    <AlertCircle className="w-3 h-3 mt-0.5 shrink-0" />
                    Ask your marketing agency for: <span className="font-mono ml-1">{p.asAgencyForId}</span>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
