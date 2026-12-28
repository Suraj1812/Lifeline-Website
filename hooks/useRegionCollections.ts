import { useMemo } from 'react';
import { useRegion } from '@/contexts/RegionContext';
import { getRegionCollections } from '@/services/collectionNames';

/**
 * Returns region-aware collection names for admin pages.
 * Falls back to 'global' when activeRegion is 'all'.
 */
export function useRegionCollections() {
  const { activeRegion } = useRegion();

  return useMemo(() => {
    const region = activeRegion === 'all' ? 'global' : activeRegion;
    return getRegionCollections(region);
  }, [activeRegion]);
}
