import React, { useEffect } from 'react';
import { ArrowUpRight } from 'lucide-react';

const SCRIPT_SRC = 'https://assets.calendly.com/assets/external/widget.js';

interface CalendlyInlineProps {
    /** Base Calendly scheduling URL, e.g. https://calendly.com/ritika-atlifeline/30min */
    url: string;
    minWidth?: number;
    height?: number;
}

/**
 * Inline Calendly scheduling widget.
 *
 * Notes:
 * - Calendly auto-initialises any `.calendly-inline-widget` (with a `data-url`)
 *   when widget.js loads. We inject the script once (guarded), and on a fresh
 *   SPA remount we call `Calendly.initInlineWidgets()` to render into the new div.
 * - The script is intentionally NOT removed on unmount — removing/re-adding it
 *   causes a double-init flicker. Only the widget div unmounts.
 * - The inline widget does NOT follow the page's `.dark` class, so we pass color
 *   params in the URL AND wrap it in a forced-light container.
 * - An always-visible fallback link is rendered so booking still works if an
 *   ad-blocker / privacy extension blocks widget.js.
 */
const CalendlyInline: React.FC<CalendlyInlineProps> = ({ url, minWidth = 320, height = 700 }) => {
    const embedUrl =
        `${url}?hide_gdpr_banner=1&primary_color=2D8B6F` +
        `&background_color=ffffff&text_color=1a2f35`;

    useEffect(() => {
        const w = window as unknown as { Calendly?: { initInlineWidgets?: () => void } };

        const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
        if (existing) {
            // Script already present (e.g. revisiting the page) — re-init this widget.
            w.Calendly?.initInlineWidgets?.();
            return;
        }

        const script = document.createElement('script');
        script.src = SCRIPT_SRC;
        script.async = true;
        document.body.appendChild(script);
        // Deliberately leave the shared singleton script in the DOM on unmount.
    }, []);

    return (
        <div>
            {/* Forced-light wrapper: the Calendly iframe can't theme to dark mode. */}
            <div className="rounded-3xl overflow-hidden shadow-lg bg-white p-1">
                <div
                    className="calendly-inline-widget"
                    data-url={embedUrl}
                    style={{ minWidth, height }}
                />
            </div>

            {/* Fallback — always works even if widget.js is blocked. */}
            <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:text-brand-primaryDark transition-colors"
            >
                Trouble loading the scheduler? Book your demo here
                <ArrowUpRight size={16} />
            </a>
        </div>
    );
};

export default CalendlyInline;
