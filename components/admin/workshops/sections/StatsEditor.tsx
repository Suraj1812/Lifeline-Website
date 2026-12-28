import type { WorkshopStatItem, WorkshopStatsSection } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS as LIM } from '@/types/workshopSection';
import { EditorShell, Repeater, TextField } from './fields';

interface Props {
  section: WorkshopStatsSection;
  onChange: (updates: Partial<WorkshopStatsSection>) => void;
}

export default function StatsEditor({ section, onChange }: Props) {
  const t = section.testimonial;
  const patchTestimonial = (patch: Partial<NonNullable<WorkshopStatsSection['testimonial']>>) =>
    onChange({ testimonial: { quote: '', authorName: '', ...t, ...patch } });

  return (
    <EditorShell>
      <TextField
        label="Heading"
        value={section.heading}
        onChange={(heading) => onChange({ heading })}
        maxLength={LIM.heading}
      />
      <TextField
        label="Intro"
        value={section.intro}
        onChange={(intro) => onChange({ intro })}
        maxLength={LIM.intro}
        rows={2}
      />
      <Repeater<WorkshopStatItem>
        label="Stats"
        items={section.stats ?? []}
        onChange={(stats) => onChange({ stats })}
        createItem={() => ({ value: '', label: '' })}
        summarize={(s) => [s.value, s.label].filter(Boolean).join(' — ')}
        addLabel="Add stat"
        max={6}
        emptyHint="The design shows three across."
        renderItem={(stat, update) => (
          <>
            <TextField
              label="Value"
              value={stat.value}
              onChange={(value) => update({ value })}
              maxLength={LIM.statValue}
              placeholder="20+"
            />
            <TextField
              label="Label"
              value={stat.label}
              onChange={(label) => update({ label })}
              maxLength={LIM.statLabel}
              placeholder="years of changing lives"
            />
          </>
        )}
      />

      <div className="rounded-lg border border-gray-200 p-4 dark:border-dark-border">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Testimonial (optional)
          </span>
          {t && (
            <button
              type="button"
              onClick={() => onChange({ testimonial: undefined })}
              className="text-xs text-gray-400 hover:text-red-600"
            >
              Remove
            </button>
          )}
        </div>
        <div className="space-y-4">
          <TextField
            label="Quote"
            value={t?.quote}
            onChange={(quote) => patchTestimonial({ quote })}
            maxLength={LIM.quote}
            rows={3}
          />
          <TextField
            label="Name"
            value={t?.authorName}
            onChange={(authorName) => patchTestimonial({ authorName })}
            maxLength={LIM.authorName}
          />
          <TextField
            label="Initials"
            value={t?.authorInitials}
            onChange={(authorInitials) => patchTestimonial({ authorInitials })}
            maxLength={4}
            hint="Leave blank to derive them from the name."
          />
          <TextField
            label="Note"
            value={t?.note}
            onChange={(note) => patchTestimonial({ note })}
            maxLength={LIM.note}
            hint="Small print under the quote, e.g. “Shared with permission.”"
          />
        </div>
      </div>
    </EditorShell>
  );
}
