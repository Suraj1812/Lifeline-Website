import type { WorkshopStatementCard, WorkshopStatementSection } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS as LIM } from '@/types/workshopSection';
import { EditorShell, Repeater, TextField } from './fields';

interface Props {
  section: WorkshopStatementSection;
  onChange: (updates: Partial<WorkshopStatementSection>) => void;
}

export default function StatementEditor({ section, onChange }: Props) {
  return (
    <EditorShell>
      <TextField
        label="Heading"
        value={section.heading}
        onChange={(heading) => onChange({ heading })}
        maxLength={LIM.heading}
        placeholder="Two people. The same plate. Different results."
      />
      <TextField
        label="Body"
        value={section.body}
        onChange={(body) => onChange({ body })}
        maxLength={LIM.body}
        rows={4}
      />
      <Repeater<WorkshopStatementCard>
        label="Supporting cards"
        items={section.cards ?? []}
        onChange={(cards) => onChange({ cards })}
        createItem={() => ({ heading: '', body: '' })}
        summarize={(c) => c.heading}
        addLabel="Add card"
        max={2}
        emptyHint="Optional. The design uses two cards side by side."
        renderItem={(card, update) => (
          <>
            <TextField
              label="Card heading"
              value={card.heading}
              onChange={(heading) => update({ heading })}
              maxLength={LIM.itemTitle}
            />
            <TextField
              label="Card body"
              value={card.body}
              onChange={(body) => update({ body })}
              maxLength={LIM.cardBody}
              rows={3}
            />
          </>
        )}
      />
    </EditorShell>
  );
}
