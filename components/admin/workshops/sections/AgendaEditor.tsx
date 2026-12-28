import type { WorkshopAgendaItem, WorkshopAgendaSection } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS as LIM } from '@/types/workshopSection';
import { EditorShell, Repeater, TextField } from './fields';

interface Props {
  section: WorkshopAgendaSection;
  onChange: (updates: Partial<WorkshopAgendaSection>) => void;
}

export default function AgendaEditor({ section, onChange }: Props) {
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
      <Repeater<WorkshopAgendaItem>
        label="Agenda rows"
        items={section.items ?? []}
        onChange={(items) => onChange({ items })}
        createItem={() => ({ timeLabel: '', title: '', description: '' })}
        summarize={(i) => [i.timeLabel, i.title].filter(Boolean).join(' — ')}
        addLabel="Add row"
        emptyHint="Add the beats of the session, in order."
        renderItem={(item, update) => (
          <>
            <TextField
              label="Time"
              value={item.timeLabel}
              onChange={(timeLabel) => update({ timeLabel })}
              maxLength={LIM.timeLabel}
              placeholder="0–10 min"
              hint="Free text — “Opening” and “Q&A” work too."
            />
            <TextField
              label="Title"
              value={item.title}
              onChange={(title) => update({ title })}
              maxLength={LIM.itemTitle}
            />
            <TextField
              label="Description"
              value={item.description}
              onChange={(description) => update({ description })}
              maxLength={LIM.itemBody}
              rows={2}
            />
          </>
        )}
      />
    </EditorShell>
  );
}
