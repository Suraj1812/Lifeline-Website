import React from 'react';
import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from 'lucide-react';

/**
 * Shared field primitives for the workshop section editors.
 *
 * The programs equivalents (components/admin/programs/editors/, 17 files) each
 * hand-roll the same markup, which is why FAQEditor is ~200 lines to edit two
 * strings. Five of the eight editors here are list-shaped, so a single Repeater
 * keeps each of them around 60 lines.
 */

const INPUT =
  'w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bg text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent';
const LABEL = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

interface TextFieldProps {
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  maxLength: number;
  placeholder?: string;
  hint?: string;
  rows?: number;
  /**
   * Default true: the browser's maxLength stops input at the cap. Set false for fields
   * people PASTE whole documents into. A maxLength silently truncates a paste with no
   * warning — that is how an uploaded HTML file lost its last 28% in production. With
   * false the full value is kept, the count turns red, and the write path refuses it.
   */
  hardLimit?: boolean;
  /** Show the count as bytes (e.g. "27.8 KB / 100 KB") rather than characters. */
  countBytes?: boolean;
}

function formatKB(bytes: number): string {
  return `${(bytes / 1024).toFixed(bytes < 10_240 ? 1 : 0)} KB`;
}

/** Single-line or multi-line text with a live character count against its cap. */
export function TextField({
  label,
  value,
  onChange,
  maxLength,
  placeholder,
  hint,
  rows,
  hardLimit = true,
  countBytes = false,
}: TextFieldProps) {
  const current = value ?? '';
  const size = countBytes ? new TextEncoder().encode(current).length : current.length;
  const over = size > maxLength;
  const near = !over && size > maxLength * 0.9;
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {rows ? (
        <textarea
          className={INPUT}
          rows={rows}
          maxLength={hardLimit ? maxLength : undefined}
          aria-invalid={over || undefined}
          placeholder={placeholder}
          value={current}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          type="text"
          className={INPUT}
          maxLength={hardLimit ? maxLength : undefined}
          aria-invalid={over || undefined}
          placeholder={placeholder}
          value={current}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <div className="mt-1 flex items-start justify-between gap-3">
        {over ? (
          <p role="alert" className="text-xs font-medium text-red-600">
            Too large to save — {countBytes ? formatKB(size) : `${size} characters`} of a{' '}
            {countBytes ? formatKB(maxLength) : `${maxLength}-character`} limit. Nothing has been
            cut; shorten it before saving.
          </p>
        ) : hint ? (
          <p className="text-xs text-gray-400">{hint}</p>
        ) : (
          <span />
        )}
        <p className={`shrink-0 text-xs ${over ? 'font-medium text-red-600' : near ? 'text-amber-600' : 'text-gray-400'}`}>
          {countBytes ? `${formatKB(size)} / ${formatKB(maxLength)}` : `${size}/${maxLength}`}
        </p>
      </div>
    </div>
  );
}

interface RepeaterProps<T> {
  label: string;
  items: T[];
  onChange: (items: T[]) => void;
  createItem: () => T;
  /** Row heading in the collapsed state. */
  summarize: (item: T, index: number) => string;
  renderItem: (item: T, update: (patch: Partial<T>) => void) => React.ReactNode;
  addLabel?: string;
  max?: number;
  /** Shown instead of the list when there is nothing yet. */
  emptyHint?: string;
}

/**
 * Add / remove / reorder a list of sub-items.
 *
 * Reordering is up/down buttons rather than drag-and-drop: these lists are short,
 * they are nested inside a panel that is ITSELF drag-sortable, and nesting one
 * dnd-kit context inside another is a reliable source of pointer-capture bugs.
 * Buttons are also keyboard-accessible with no extra work.
 */
export function Repeater<T>({
  label,
  items,
  onChange,
  createItem,
  summarize,
  renderItem,
  addLabel = 'Add',
  max = 24,
  emptyHint,
}: RepeaterProps<T>) {
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = items.slice();
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className={LABEL}>{label}</span>
        <span className="text-xs text-gray-400">
          {items.length}
          {max ? ` / ${max}` : ''}
        </span>
      </div>

      {items.length === 0 && emptyHint && (
        <p className="mb-3 rounded-lg border border-dashed border-gray-300 p-4 text-center text-sm text-gray-400 dark:border-dark-border">
          {emptyHint}
        </p>
      )}

      <div className="space-y-3">
        {items.map((item, i) => (
          <div
            key={i}
            className="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-dark-border dark:bg-dark-bg"
          >
            <div className="mb-2 flex items-center gap-2">
              <GripVertical aria-hidden="true" className="h-4 w-4 shrink-0 text-gray-300" />
              <span className="min-w-0 flex-1 truncate text-xs font-medium text-gray-500">
                {summarize(item, i) || `Item ${i + 1}`}
              </span>
              <button
                type="button"
                onClick={() => move(i, i - 1)}
                disabled={i === 0}
                aria-label={`Move ${label} item ${i + 1} up`}
                className="rounded p-1 text-gray-400 hover:bg-gray-200 disabled:opacity-30 dark:hover:bg-dark-bgTertiary"
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => move(i, i + 1)}
                disabled={i === items.length - 1}
                aria-label={`Move ${label} item ${i + 1} down`}
                className="rounded p-1 text-gray-400 hover:bg-gray-200 disabled:opacity-30 dark:hover:bg-dark-bgTertiary"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                aria-label={`Remove ${label} item ${i + 1}`}
                className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {renderItem(item, (patch) =>
                onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)))
              )}
            </div>
          </div>
        ))}
      </div>

      {items.length < max && (
        <button
          type="button"
          onClick={() => onChange([...items, createItem()])}
          className="mt-3 inline-flex items-center gap-2 rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm text-gray-600 hover:border-brand-primary hover:text-brand-primary dark:border-dark-border dark:text-gray-300"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          {addLabel}
        </button>
      )}
    </div>
  );
}

/** Wrapper giving every editor the same vertical rhythm. */
export function EditorShell({ children }: { children: React.ReactNode }) {
  return <div className="space-y-5">{children}</div>;
}
