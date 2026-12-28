import type { WorkshopRichTextSection } from '@/types/workshopSection';
import { text } from './accents';

/**
 * A plain-prose band. Also the carrier for the auto-derived fallback body.
 *
 * `whitespace-pre-line` with `{}` interpolation, never dangerouslySetInnerHTML.
 * That is load-bearing: WorkshopDetailPage.tsx:224 renders `workshop.description`
 * as plain text today, and the fallback path carries that same field through here.
 * Switching to innerHTML would change how every existing workshop's copy renders —
 * a literal `<` in someone's description would start being parsed as markup.
 */
export default function WkRichTextSection({ section }: { section: WorkshopRichTextSection }) {
  const heading = text(section.heading);
  const body = text(section.body);

  if (!heading && !body) return null;

  return (
    <div className="mx-auto max-w-[720px] text-center">
      {heading && <h2 className="text-[clamp(26px,3.2vw,36px)]">{heading}</h2>}
      {body && (
        <p className="mx-auto mt-[18px] max-w-[68ch] whitespace-pre-line text-left text-[16.5px] leading-relaxed text-[var(--wk-ink-soft)]">
          {body}
        </p>
      )}
    </div>
  );
}
