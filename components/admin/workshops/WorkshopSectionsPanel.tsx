import { Suspense, useState } from 'react';
import { AlertTriangle, ExternalLink, Loader2, Plus, X } from 'lucide-react';
import type { WorkshopSection, WorkshopSectionType } from '@/types/workshopSection';
import {
  WORKSHOP_SECTIONS_MAX_BYTES,
  isWorkshopSectionType,
} from '@/types/workshopSection';
import {
  WORKSHOP_SECTIONS,
  WORKSHOP_SECTION_MENU,
} from '@/components/workshops/sections/registry';
import { getWorkshopSectionEditor } from './sections/editors';
import WorkshopSectionList, { sectionRowKey } from './WorkshopSectionList';
import {
  isRowTrusted,
  newSessionSection,
  repeatedSectionIds,
} from '@/services/workshopHtmlSignatureRules';
import { WORKSHOP_SECTION_PRESETS, buildPresetSections } from './presets';

interface Props {
  sections: WorkshopSection[] | undefined;
  onChange: (sections: WorkshopSection[]) => void;
  /** Present once the workshop has been saved at least once — enables Preview. */
  workshopId?: string;
  /**
   * Rows whose stored HTML has verified since the page loaded. Only tells the HTML editor
   * if a save will sign the section; the decision itself is made by the page.
   */
  verifiedHtmlRows?: ReadonlySet<string>;
}

const NO_ROWS: ReadonlySet<string> = new Set<string>();

export default function WorkshopSectionsPanel({ sections, onChange, workshopId, verifiedHtmlRows }: Props) {
  // The row key of the selected row, and its section id. Rows get new keys when the page
  // reads the workshop again (after the first save of a new workshop); the id finds the
  // selection again then.
  const [selection, setSelection] = useState<{ rowKey: string; sectionId: string } | null>(null);
  const [picking, setPicking] = useState(false);

  const list = sections ?? [];
  const selected = selection
    ? list.find((s) => sectionRowKey(s) === selection.rowKey) ??
      list.find((s) => s.id === selection.sectionId) ??
      null
    : null;
  const select = (section: WorkshopSection) =>
    setSelection({ rowKey: sectionRowKey(section), sectionId: section.id });
  const repeatedIds = repeatedSectionIds(list);

  /**
   * Every mutation funnels through here so `order` is always the array index.
   * The programs builder sets order = sections.length on add and never renumbers on
   * delete (ProgramEditPage.tsx:96, :117-132), which produces duplicate order values.
   */
  const apply = (next: WorkshopSection[]) =>
    onChange(next.map((s, i) => (s.order === i ? s : { ...s, order: i })));

  // newSessionSection marks a section as made on this page. For pasted HTML that mark is
  // what lets a save sign it without asking; nothing read from the database ever has it.
  const add = (type: WorkshopSectionType) => {
    const created = newSessionSection(
      WORKSHOP_SECTIONS[type].createDefault(list.length) as WorkshopSection
    );
    apply([...list, created]);
    select(created);
    setPicking(false);
  };

  const applyPreset = (key: string) => {
    const built = buildPresetSections(key).map((section) => newSessionSection(section));
    apply([...list, ...built]);
    if (built.length) select(built[0]);
    setPicking(false);
  };

  const bytes = JSON.stringify(list).length;
  const nearLimit = bytes > WORKSHOP_SECTIONS_MAX_BYTES * 0.8;
  const unknownCount = list.filter((s) => !isWorkshopSectionType(s.type)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Page content</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            The middle of the workshop page. The hero, hosts and registration form are always
            shown and cannot be removed.
          </p>
        </div>
        {workshopId && (
          <a
            href={`/workshops/${workshopId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:border-dark-border dark:text-gray-300 dark:hover:bg-dark-bgTertiary"
          >
            Preview
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {unknownCount > 0 && (
        <p className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700/50 dark:bg-amber-900/20 dark:text-amber-200">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {unknownCount} section{unknownCount > 1 ? 's were' : ' was'} added by a newer version
            of the site. {unknownCount > 1 ? 'They are' : 'It is'} shown as locked and will be
            saved unchanged.
          </span>
        </p>
      )}

      {nearLimit && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700/50 dark:bg-amber-900/20 dark:text-amber-200">
          This page is {Math.round(bytes / 1024)} KB of a {Math.round(WORKSHOP_SECTIONS_MAX_BYTES / 1024)} KB
          limit. Shorten a section before adding more.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-3">
          {list.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 p-5 dark:border-dark-border">
              <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
                Start from a template, or add sections one at a time.
              </p>
              <div className="space-y-2">
                {WORKSHOP_SECTION_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => applyPreset(preset.key)}
                    className="w-full rounded-lg border border-gray-200 p-3 text-left hover:border-brand-primary dark:border-dark-border"
                  >
                    <span className="block text-sm font-medium text-gray-900 dark:text-white">
                      {preset.label}
                    </span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {preset.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <WorkshopSectionList
              sections={list}
              selectedKey={selected ? sectionRowKey(selected) : null}
              onSelect={(rowKey) => {
                const section = list.find((s) => sectionRowKey(s) === rowKey);
                if (section) select(section);
              }}
              onReorder={apply}
              onToggleVisibility={(rowKey) =>
                apply(
                  list.map((s) =>
                    sectionRowKey(s) === rowKey ? { ...s, isVisible: !s.isVisible } : s
                  )
                )
              }
              onDelete={(rowKey) => {
                apply(list.filter((s) => sectionRowKey(s) !== rowKey));
                if (selected && sectionRowKey(selected) === rowKey) setSelection(null);
              }}
            />
          )}

          <button
            type="button"
            onClick={() => setPicking(true)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 px-4 py-2.5 text-sm text-gray-600 hover:border-brand-primary hover:text-brand-primary dark:border-dark-border dark:text-gray-300"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Add section
          </button>
        </div>

        <div data-testid="wk-section-editor" className="rounded-xl border border-gray-200 p-5 dark:border-dark-border">
          {!selected && (
            <p className="py-16 text-center text-sm text-gray-400">
              Select a section on the left to edit it.
            </p>
          )}

          {selected && !getWorkshopSectionEditor(selected.type) && (
            <div className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700/50 dark:bg-amber-900/20 dark:text-amber-200">
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">This section cannot be edited here.</p>
                <p className="mt-1">
                  Its type (<code className="font-mono">{selected.type}</code>) comes from a newer
                  version of the site. It is kept exactly as-is when you save, so nothing is lost
                  — you can still reorder, hide or delete it.
                </p>
              </div>
            </div>
          )}

          {selected &&
            (() => {
              const Editor = getWorkshopSectionEditor(selected.type);
              if (!Editor) return null;
              return (
                <Suspense
                  fallback={
                    <div className="py-16 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-gray-400" />
                    </div>
                  }
                >
                  <Editor
                    section={selected}
                    workshopId={workshopId}
                    idRepeated={repeatedIds.has(selected.id)}
                    signsOnSave={isRowTrusted(selected, verifiedHtmlRows ?? NO_ROWS)}
                    onChange={(updates) =>
                      apply(
                        list.map((s) =>
                          // This row only. By id, a section planted with the same id
                          // would get the edit as well.
                          s === selected ? ({ ...s, ...updates } as WorkshopSection) : s
                        )
                      )
                    }
                  />
                </Suspense>
              );
            })()}
        </div>
      </div>

      {picking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add a section"
        >
          <div className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 dark:bg-dark-bgSecondary">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Add a section</h3>
              <button
                type="button"
                onClick={() => setPicking(false)}
                aria-label="Close"
                className="rounded p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-6">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-400">
                Templates
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                {WORKSHOP_SECTION_PRESETS.filter((p) => p.types.length > 0).map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => applyPreset(preset.key)}
                    className="rounded-lg border border-gray-200 p-3 text-left hover:border-brand-primary dark:border-dark-border"
                  >
                    <span className="block text-sm font-medium text-gray-900 dark:text-white">
                      {preset.label}
                    </span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {preset.types.length} sections
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-400">
              Single sections
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {WORKSHOP_SECTION_MENU.map((entry) => {
                const Icon = entry.icon;
                return (
                  <button
                    key={entry.type}
                    type="button"
                    onClick={() => add(entry.type)}
                    className="flex items-start gap-3 rounded-lg border border-gray-200 p-3 text-left hover:border-brand-primary dark:border-dark-border"
                  >
                    <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                    <span>
                      <span className="block text-sm font-medium text-gray-900 dark:text-white">
                        {entry.label}
                      </span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {entry.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
