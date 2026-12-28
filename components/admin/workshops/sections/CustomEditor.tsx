import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { WorkshopCustomSection, WorkshopHtmlSignature } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS as LIM } from '@/types/workshopSection';
import { HTML_SIGNATURE_LABELS } from '@/services/workshopHtmlSignatureRules';
import type { HtmlSignatureState } from '@/services/workshopHtmlSignatureRules';
import { htmlSignatureStateOf } from '@/services/workshopHtmlSigning';
import { EditorShell, TextField } from './fields';

interface Props {
  section: WorkshopCustomSection;
  onChange: (updates: Partial<WorkshopCustomSection>) => void;
  /** Absent until the workshop has been saved once. */
  workshopId?: string;
  /** Another section carries the same id. */
  idRepeated?: boolean;
  /**
   * A save will sign this section without asking: it was made on this page, or its stored
   * HTML had a signature that verified. False for HTML that came from the database without
   * a valid signature — also after it is edited here.
   */
  signsOnSave?: boolean;
}

/** What to do about a section that is not signed. `signed` needs no hint. */
const SIGNATURE_HINTS: Record<Exclude<HtmlSignatureState, 'signed' | 'unsigned'>, string> = {
  mismatch:
    'The mobile app shows a link to the website in place of this section. Check all of the HTML, then use the “Sign for the app” button above.',
  unchecked:
    'The status could not be checked, because the signing key could not be loaded. Reload the page to try again.',
  duplicate:
    'Another section in this list has the same id, so this HTML cannot be signed and the mobile app shows a link to the website in its place. Delete one of the two sections.',
};
/** For `unsigned`, the hint says who signs it: the save, or a person with the button. */
const UNSIGNED_HINT_SAVE =
  'It is signed when you save. Until then the mobile app shows a link to the website in place of this section.';
const UNSIGNED_HINT_APPROVE =
  'This HTML was stored without a signature that the editor could verify, so saving does not sign it, also after an edit. Check all of it, save, then use the “Sign for the app” button above. Until then the mobile app shows a link to the website in place of this section.';

/** The result of one check, with what it was a check of. */
interface CheckedSignature {
  workshopId: string | undefined;
  sectionId: string;
  html: string;
  signature: WorkshopHtmlSignature;
  state: HtmlSignatureState;
}

export default function CustomEditor({ section, onChange, workshopId, idRepeated = false, signsOnSave = false }: Props) {
  const { id: sectionId, html, signature } = section;
  const [checked, setChecked] = useState<CheckedSignature | null>(null);

  // A stored signature counts only when it verifies for the HTML on screen, with the
  // server's public key. The check is async, so its result is kept with its inputs.
  useEffect(() => {
    if (idRepeated || signature === undefined || signature === null) return;
    let cancelled = false;
    // Only the id, the html and the signature count for the check.
    const toCheck: WorkshopCustomSection = { id: sectionId, type: 'custom', order: 0, isVisible: true, html, signature };
    htmlSignatureStateOf(workshopId, toCheck)
      .catch((): HtmlSignatureState => 'unchecked')
      .then((state) => {
        if (!cancelled) setChecked({ workshopId, sectionId, html, signature, state });
      });
    return () => {
      cancelled = true;
    };
  }, [workshopId, sectionId, html, signature, idRepeated]);

  // Null while a check runs. A result for other HTML, another section or another signature
  // is never shown: this editor is reused when another custom section is selected.
  const signatureState: HtmlSignatureState | null = idRepeated
    ? 'duplicate'
    : signature === undefined || signature === null
      ? 'unsigned'
      : checked &&
          checked.workshopId === workshopId &&
          checked.sectionId === sectionId &&
          checked.html === html &&
          checked.signature === signature
        ? checked.state
        : null;

  return (
    <EditorShell>
      <div className="flex gap-3 rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-700/50 dark:bg-sky-900/20 dark:text-sky-100">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-2">
          <p>
            Paste a <strong>full HTML file</strong> or a fragment. It runs in its own isolated
            frame, so its scripts, animations and styles all work — and it can’t change or break
            anything else on the page.
          </p>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              To send visitors to the registration form, add{' '}
              <code className="rounded bg-sky-100 px-1 font-mono text-xs dark:bg-sky-900/40">
                data-lifeline-action="register"
              </code>{' '}
              to any button or link. Don’t build a form in the HTML — it can’t submit.
            </li>
            <li>Links open in a new tab.</li>
            <li>Use image URLs, not pasted images — those make the file far too large.</li>
            <li>It keeps its own colours, so it won’t switch to dark mode with the site.</li>
          </ul>
        </div>
      </div>
      {/* A signature is for one exact HTML, so an edit drops it. Saving asks for a new one. */}
      <TextField
        label="HTML"
        value={section.html}
        onChange={(html) => onChange({ html, signature: undefined })}
        maxLength={LIM.customHtml}
        hardLimit={false}
        countBytes
        rows={14}
        hint="Only paste HTML you wrote or trust."
      />
      {signatureState === null ? (
        <p className="text-sm text-gray-400">Checking the signature…</p>
      ) : signatureState === 'signed' ? (
        <p className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          {HTML_SIGNATURE_LABELS.signed}
        </p>
      ) : (
        <div className="flex gap-2 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <span className="font-medium">{HTML_SIGNATURE_LABELS[signatureState]}</span>
            <span className="block text-xs">
              {signatureState === 'unsigned'
                ? signsOnSave
                  ? UNSIGNED_HINT_SAVE
                  : UNSIGNED_HINT_APPROVE
                : SIGNATURE_HINTS[signatureState]}
            </span>
          </p>
        </div>
      )}
    </EditorShell>
  );
}
