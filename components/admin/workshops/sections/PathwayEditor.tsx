import type { WorkshopPathwaySection, WorkshopPathwayStop } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS as LIM } from '@/types/workshopSection';
import { EditorShell, Repeater, TextField } from './fields';

interface Props {
  section: WorkshopPathwaySection;
  onChange: (updates: Partial<WorkshopPathwaySection>) => void;
}

export default function PathwayEditor({ section, onChange }: Props) {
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
        rows={4}
      />
      <Repeater<WorkshopPathwayStop>
        label="Stops"
        items={section.stops ?? []}
        onChange={(stops) => onChange({ stops })}
        createItem={() => ({ label: '' })}
        summarize={(s) => s.label}
        addLabel="Add stop"
        emptyHint="The points along the path, top to bottom."
        renderItem={(stop, update) => (
          <TextField
            label="Label"
            value={stop.label}
            onChange={(label) => update({ label })}
            maxLength={LIM.stopLabel}
          />
        )}
      />
      <div>
        <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Emphasised stop
        </label>
        <select
          value={section.emphasisIndex ?? 0}
          onChange={(e) => onChange({ emphasisIndex: Number(e.target.value) })}
          className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 text-gray-900 focus:border-transparent focus:ring-2 focus:ring-brand-primary dark:border-dark-border dark:bg-dark-bg dark:text-white"
        >
          {(section.stops ?? []).map((stop, i) => (
            <option key={i} value={i}>
              {stop.label || `Stop ${i + 1}`}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-gray-400">Gets the larger marker with the halo.</p>
      </div>
    </EditorShell>
  );
}
