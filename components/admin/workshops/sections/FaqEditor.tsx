import type { WorkshopFaqItem, WorkshopFaqSection } from '@/types/workshopSection';
import { WORKSHOP_SECTION_LIMITS as LIM } from '@/types/workshopSection';
import { EditorShell, Repeater, TextField } from './fields';

interface Props {
  section: WorkshopFaqSection;
  onChange: (updates: Partial<WorkshopFaqSection>) => void;
}

export default function FaqEditor({ section, onChange }: Props) {
  return (
    <EditorShell>
      <TextField
        label="Heading"
        value={section.heading}
        onChange={(heading) => onChange({ heading })}
        maxLength={LIM.heading}
      />
      <Repeater<WorkshopFaqItem>
        label="Questions"
        items={section.items ?? []}
        onChange={(items) => onChange({ items })}
        createItem={() => ({ question: '', answer: '' })}
        summarize={(i) => i.question}
        addLabel="Add question"
        emptyHint="These are also published as FAQ structured data for search engines."
        renderItem={(item, update) => (
          <>
            <TextField
              label="Question"
              value={item.question}
              onChange={(question) => update({ question })}
              maxLength={LIM.itemTitle}
            />
            <TextField
              label="Answer"
              value={item.answer}
              onChange={(answer) => update({ answer })}
              maxLength={LIM.itemBody}
              rows={3}
            />
          </>
        )}
      />
    </EditorShell>
  );
}
