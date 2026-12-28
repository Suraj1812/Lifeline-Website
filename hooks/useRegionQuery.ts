import { useState, useEffect } from 'react';
import { useRegion } from '@/contexts/RegionContext';
import { getRegionCollections } from '@/services/collectionNames';
import { collection, getDocs, query, QueryConstraint } from 'firebase/firestore';
import { db } from '@/services/firebase';

interface RegionQueryOptions {
  collectionKey: keyof ReturnType<typeof getRegionCollections>;
  constraints?: QueryConstraint[];
  enabled?: boolean;
}

interface RegionQueryResult<T> {
  data: (T & { _region?: 'india' | 'global' })[];
  loading: boolean;
  error: Error | null;
}

/**
 * Hook that fetches data from region-aware collections.
 * In "all" mode, runs parallel queries to both India and Global collections
 * and merges results with a _region badge.
 */
export function useRegionQuery<T>({
  collectionKey,
  constraints = [],
  enabled = true,
}: RegionQueryOptions): RegionQueryResult<T> {
  const { activeRegion } = useRegion();
  const [data, setData] = useState<(T & { _region?: 'india' | 'global' })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !db) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        if (activeRegion === 'all') {
          const [globalColls, indiaColls] = [
            getRegionCollections('global'),
            getRegionCollections('india'),
          ];
          const [globalSnap, indiaSnap] = await Promise.all([
            getDocs(query(collection(db, globalColls[collectionKey]), ...constraints)),
            getDocs(query(collection(db, indiaColls[collectionKey]), ...constraints)),
          ]);
          const globalDocs = globalSnap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
            _region: 'global' as const,
          }));
          const indiaDocs = indiaSnap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
            _region: 'india' as const,
          }));
          setData([...globalDocs, ...indiaDocs] as (T & { _region?: 'india' | 'global' })[]);
        } else {
          const colls = getRegionCollections(activeRegion);
          const snap = await getDocs(
            query(collection(db, colls[collectionKey]), ...constraints)
          );
          setData(
            snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (T & {
              _region?: 'india' | 'global';
            })[]
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err : new Error(String(err)));
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRegion, collectionKey, enabled, JSON.stringify(constraints.map((c) => c.type))]);

  return { data, loading, error };
}
