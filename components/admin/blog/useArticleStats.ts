import { useEffect, useState } from 'react';
import { blogLocalApi } from '@/services/blogLocalApi';
import type { BlogStats } from '@/types/blog';

// Loads stats for the given (published) articles a few at a time and keeps them for the session.
// A missing entry means "still loading"; null means it failed or there are no numbers yet.
export default function useArticleStats(ids: string[]): Record<string, BlogStats | null> {
  const [stats, setStats] = useState<Record<string, BlogStats | null>>({});
  const key = ids.join(',');
  useEffect(() => {
    let active = true;
    const queue = key ? key.split(',').filter(id => !(id in stats)) : [];
    const next = async (): Promise<void> => {
      const id = queue.shift();
      if (!id || !active) return;
      const result = await blogLocalApi.stats(id).catch(() => null);
      if (active) setStats(current => ({ ...current, [id]: result && result.computedAt ? result : null }));
      return next();
    };
    void Promise.all([next(), next(), next(), next()]);
    return () => { active = false; };
  // Only a change in which articles are listed should start new requests.
  }, [key]);
  return stats;
}
