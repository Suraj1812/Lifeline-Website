import type { WorkshopAccent, WorkshopTint } from '@/types/workshopSection';
import { WORKSHOP_ACCENT_CYCLE } from '@/types/workshopSection';

/**
 * Accent token -> CSS variable. A static map, never an interpolated class name:
 * Tailwind here is the CDN JIT build, which cannot compile a class it has not seen
 * as a literal string.
 */
const ACCENT_VAR: Record<WorkshopAccent, string> = {
  turquoise: 'var(--wk-turquoise)',
  leaf: 'var(--wk-leaf)',
  yellow: 'var(--wk-yellow)',
};

/**
 * Resolve a row's accent colour: the explicit one if the author set it, otherwise
 * rotate through the cycle by index.
 *
 * The design hardcodes this as `:nth-child(2..5)` CSS rules, which silently stop
 * colouring at the sixth item. Rotating by index has no such ceiling.
 */
export function accentVar(explicit: WorkshopAccent | undefined, index: number): string {
  const accent =
    explicit && explicit in ACCENT_VAR
      ? explicit
      : WORKSHOP_ACCENT_CYCLE[index % WORKSHOP_ACCENT_CYCLE.length];
  return ACCENT_VAR[accent];
}

const TINT_VAR: Record<WorkshopTint, string> = {
  cream: 'var(--wk-cream)',
  sky: 'var(--wk-sky)',
  surface: 'var(--wk-surface)',
  'leaf-soft': 'var(--wk-leaf-soft)',
  'turquoise-soft': 'var(--wk-turquoise-soft)',
};

/**
 * Band background rotation. Continues across the fixed frame too — the host and tag
 * bands take the next indices after the last authored section — so no two adjacent
 * bands can share a colour. Two same-coloured bands butted together merge their
 * 96px+96px padding into ~192px of unbroken space that reads as a rendering fault.
 */
export const WK_BAND_CYCLE: readonly WorkshopTint[] = ['cream', 'sky', 'surface'];

export function bandTint(index: number): WorkshopTint {
  return WK_BAND_CYCLE[index % WK_BAND_CYCLE.length];
}

export function tintVar(tint: WorkshopTint | undefined): string {
  return TINT_VAR[tint as WorkshopTint] ?? TINT_VAR.cream;
}

/**
 * Section data comes from a collection that firestore.rules currently leaves
 * world-writable, so a typed array field can still be a string, null, or absent at
 * runtime. Every renderer coerces through this rather than trusting the type — a
 * TypeScript type is a compile-time claim about data we do not control.
 */
export function safeArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value.filter((v) => v != null) as T[]) : [];
}

/** Trimmed string or undefined — so a whitespace-only field renders nothing. */
export function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}
