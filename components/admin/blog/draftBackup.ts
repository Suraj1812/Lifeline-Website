import { withContentDefaults } from '@/blog/core/validation';
import type { BlogContent } from '@/types/blog';

// The unsaved article is copied into this browser so a crash, a closed tab or a lost connection doesn't lose it.
// Storage can be full, blocked or missing (private windows), so every access is allowed to fail quietly.
export interface DraftBackup { version: number; savedAt: string; content: BlogContent }
const key = (postId: string) => `lifeline_blog_backup:${postId}`;
export function readBackup(postId: string): DraftBackup | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key(postId)) ?? 'null');
    if (!value || typeof value !== 'object') return null;
    const { version, savedAt, content } = value as Record<string, unknown>;
    if (typeof version !== 'number' || typeof savedAt !== 'string' || !content || typeof content !== 'object') return null;
    const draft = content as BlogContent;
    if (typeof draft.title !== 'string' || !draft.document || typeof draft.document !== 'object') return null;
    return { version, savedAt, content: withContentDefaults(draft) };
  } catch { return null; }
}
export function writeBackup(postId: string, backup: DraftBackup): void {
  try { localStorage.setItem(key(postId), JSON.stringify(backup)); } catch { /* Full or blocked storage: the server copy is still safe. */ }
}
export function clearBackup(postId: string): void {
  try { localStorage.removeItem(key(postId)); } catch { /* Nothing to clear. */ }
}
