import type { WorkshopRichTextSection, WorkshopTint } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS as LIM } from '@/types/workshopSection';
import { EditorShell, TextField } from './fields';

interface Props {
  section: WorkshopRichTextSection;
  onChange: (updates: Partial<WorkshopRichTextSection>) => void;
}

const TINTS: { value: WorkshopTint; label: string }[] = [
  { value: 'cream', label: 'Cream' },
  { value: 'sky', label: 'Sky' },
  { value: 'surface', label: 'White' },
  { value: 'leaf-soft', label: 'Soft green' },
  { value: 'turquoise-soft', label: 'Soft turquoise' },
];

export default function RichTextEditor({ section, onChange }: Props) {
  return (
    <EditorShell>
      <TextField
        label="Heading"
        value={section.heading}
        onChange={(heading) => onChange({ heading })}
        maxLength={LIM.heading}
      />
      <TextField
        label="Body"
        value={section.body}
        onChange={(body) => onChange({ body })}
        maxLength={LIM.body}
        rows={8}
        hint="Plain text. Line breaks are preserved; HTML is not rendered — use a Custom HTML section for that."
      />
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Background
        </label>
        <select
          value={section.tint}
          onChange={(e) => onChange({ tint: e.target.value as WorkshopTint })}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-gray-900 focus:border-transparent focus:ring-2 focus:ring-brand-primary dark:border-dark-border dark:bg-dark-bg dark:text-white"
        >
          {TINTS.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
    </EditorShell>
  );
}
