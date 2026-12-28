import type { WorkshopChecklistItem, WorkshopChecklistSection } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS as LIM } from '@/types/workshopSection';
import { EditorShell, Repeater, TextField } from './fields';

interface Props {
  section: WorkshopChecklistSection;
  onChange: (updates: Partial<WorkshopChecklistSection>) => void;
}

export default function ChecklistEditor({ section, onChange }: Props) {
  const highlight = section.headingHighlight?.trim();
  const matches = !!highlight && (section.heading ?? '').includes(highlight);

  return (
    <EditorShell>
      <TextField
        label="Heading"
        value={section.heading}
        onChange={(heading) => onChange({ heading })}
        maxLength={LIM.heading}
      />
      <TextField
        label="Highlighted phrase"
        value={section.headingHighlight}
        onChange={(headingHighlight) => onChange({ headingHighlight })}
        maxLength={LIM.heading}
        hint={
          highlight && !matches
            ? '⚠ This phrase does not appear in the heading, so nothing will be highlighted.'
            : 'Must be an exact phrase from the heading. The first match gets the highlight.'
        }
      />
      <TextField
        label="Intro line"
        value={section.intro}
        onChange={(intro) => onChange({ intro })}
        maxLength={LIM.intro}
        rows={2}
      />
      <Repeater<WorkshopChecklistItem>
        label="Cards"
        items={section.items ?? []}
        onChange={(items) => onChange({ items })}
        createItem={() => ({ text: '' })}
        summarize={(i) => i.text}
        addLabel="Add card"
        emptyHint="One card per “this sounds like me” statement."
        renderItem={(item, update) => (
          <TextField
            label="Text"
            value={item.text}
            onChange={(text) => update({ text })}
            maxLength={LIM.itemBody}
            rows={3}
          />
        )}
      />
    </EditorShell>
  );
}
