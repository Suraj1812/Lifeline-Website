import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { setActiveRegion as setApiRegion } from '@/services/api';
import type { RegionAccess } from '@/types/roles';

type ActiveRegion = 'india' | 'global' | 'all';

interface RegionContextType {
  activeRegion: ActiveRegion;
  setActiveRegion: (region: ActiveRegion) => void;
  canSwitchRegion: boolean;
  regionAccess: RegionAccess | undefined;
  isReadOnly: boolean;
}

const RegionContext = createContext<RegionContextType | undefined>(undefined);

const REGION_STORAGE_KEY = 'lifeline_admin_region';

export function RegionProvider({ children }: { children: ReactNode }) {
  const { regionAccess } = useAuth();

  const getInitialRegion = (): ActiveRegion => {
    if (regionAccess === 'india') return 'india';
    if (regionAccess === 'global') return 'global';
    if (regionAccess === 'all') {
      const stored = localStorage.getItem(REGION_STORAGE_KEY);
      if (stored === 'india' || stored === 'global' || stored === 'all') return stored;
      return 'global';
    }
    return 'global';
  };

  const [activeRegion, setActiveRegionState] = useState<ActiveRegion>(getInitialRegion);

  const canSwitchRegion = regionAccess === 'all';
  const isReadOnly = false;

  // Sync API module region synchronously (before children re-render/remount)
  const syncApiRegion = (region: ActiveRegion) => {
    setApiRegion(region);
  };

  // Sync on initial render
  syncApiRegion(activeRegion);

  // Leaving the admin (this provider unmounts) puts the API back on the global region, so an India
  // choice made in /admin never reaches the public checkout in the same tab. The ref re-applies the
  // current region if React mounts the provider again (StrictMode runs effects twice in development).
  const activeRegionRef = useRef(activeRegion);
  activeRegionRef.current = activeRegion;
  useEffect(() => {
    setApiRegion(activeRegionRef.current);
    return () => setApiRegion('global');
  }, []);

  const setActiveRegion = useCallback((region: ActiveRegion) => {
    if (!canSwitchRegion && region !== regionAccess) return;
    syncApiRegion(region);
    setActiveRegionState(region);
    if (canSwitchRegion) {
      localStorage.setItem(REGION_STORAGE_KEY, region);
    }
  }, [canSwitchRegion, regionAccess]);

  // Re-initialize when regionAccess changes (e.g., after login)
  useEffect(() => {
    if (regionAccess === 'india') {
      syncApiRegion('india');
      setActiveRegionState('india');
    } else if (regionAccess === 'global') {
      syncApiRegion('global');
      setActiveRegionState('global');
    }
  }, [regionAccess]);

  const value = useMemo(() => ({
    activeRegion,
    setActiveRegion,
    canSwitchRegion,
    regionAccess,
    isReadOnly,
  }), [activeRegion, setActiveRegion, canSwitchRegion, regionAccess, isReadOnly]);

  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
}

export function useRegion() {
  const context = useContext(RegionContext);
  if (context === undefined) {
    throw new Error('useRegion must be used within a RegionProvider');
  }
  return context;
}

export default RegionContext;
