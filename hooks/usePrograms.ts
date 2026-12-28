/**
 * usePrograms Hook
 * Unified hook for fetching programs from Firestore with fallback to constants
 */
import { useState, useEffect, useCallback } from 'react';
import { firestoreProgramsApi } from '../services/firestorePrograms';
import { Program } from '../types/program';
import { PROGRAMS } from '../constants';
import { useHoldPage } from '@/hooks/usePageLoading';

// Type for constant programs (they have slightly different structure)
interface ConstantProgram {
  id: string;
  name: string;
  shortName?: string;
  tagline: string;
  duration: string;
  price?: string;
  originalPrice?: string;
  forWhom: string;
  features: string[];
  outcomes: string[];
  cta?: string;
  color?: string;
  featured?: boolean;
  mostPopular?: boolean;
  alumni?: boolean;
  heroImage?: string;
  description?: string;
  extendedDescription?: string;
  detailedFeatures?: { title: string; subtitle?: string; icon: string; items?: string[] }[];
  includesNote?: string;
  schedule?: string;
  matchCriteria?: {
    goals: string[];
    format: string[];
    urgency: string[];
  };
}

// Convert constant program to Program type format
const convertConstantToProgram = (
  program: ConstantProgram,
  type: 'residential' | 'digital'
): Program => {
  // Build sections from constant data
  const sections: Program['sections'] = [];
  let order = 0;

  // Features section
  if (program.features && program.features.length > 0) {
    sections.push({
      id: `features_${program.id}`,
      type: 'features',
      order: order++,
      isVisible: true,
      heading: "What's Included",
      layout: 'list',
      features: program.features.map((f, i) => ({
        icon: 'check',
        title: f,
      })),
    });
  }

  // Outcomes section
  if (program.outcomes && program.outcomes.length > 0) {
    sections.push({
      id: `outcomes_${program.id}`,
      type: 'outcomes',
      order: order++,
      isVisible: true,
      heading: 'Expected Outcomes',
      outcomes: program.outcomes,
      showLeadForm: false,
    });
  }

  return {
    id: program.id,
    slug: program.id,
    name: program.name,
    shortName: program.shortName,
    tagline: program.tagline,
    type,
    duration: program.duration,
    price: program.price,
    originalPrice: program.originalPrice,
    forWhom: program.forWhom,
    heroImage: program.heroImage,
    sections,
    isPublished: true,
    isFeatured: program.featured || false,
    showInNavigation: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    matchCriteria: program.matchCriteria,
  };
};

// Get all programs from constants as Program type
const getConstantPrograms = (): Program[] => {
  const digitalPrograms = PROGRAMS.digital.map((p) =>
    convertConstantToProgram(p as ConstantProgram, 'digital')
  );
  const residentialPrograms = PROGRAMS.residential.map((p) =>
    convertConstantToProgram(p as ConstantProgram, 'residential')
  );
  return [...digitalPrograms, ...residentialPrograms];
};

interface UseProgramsOptions {
  type?: 'residential' | 'digital';
  published?: boolean;
}

interface UseProgramsResult {
  programs: Program[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  isFromFirestore: boolean;
}

// Cache for programs to avoid repeated fetches
let programsCache: Program[] | null = null;
let cacheTimestamp: number = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export function usePrograms(options?: UseProgramsOptions): UseProgramsResult {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);
  const [isFromFirestore, setIsFromFirestore] = useState(false);

  const fetchPrograms = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Check cache first
      const now = Date.now();
      if (programsCache && now - cacheTimestamp < CACHE_DURATION) {
        let filteredPrograms = [...programsCache];

        // Apply filters
        if (options?.type) {
          filteredPrograms = filteredPrograms.filter((p) => p.type === options.type);
        }
        if (options?.published !== undefined) {
          filteredPrograms = filteredPrograms.filter((p) => p.isPublished === options.published);
        }

        // Sort featured/most-popular programs first
        filteredPrograms.sort((a, b) => {
          if (a.isFeatured === b.isFeatured) return 0;
          return a.isFeatured ? -1 : 1;
        });
        setPrograms(filteredPrograms);
        setIsFromFirestore(true);
        setLoading(false);
        return;
      }

      // Fetch from Firestore
      const { programs: firestorePrograms } = await firestoreProgramsApi.list({
        type: options?.type,
        published: options?.published,
      });

      if (firestorePrograms && firestorePrograms.length > 0) {
        // Update cache with full list (unfiltered)
        if (!options?.type && options?.published === undefined) {
          programsCache = firestorePrograms;
          cacheTimestamp = now;
        }

        // Sort featured/most-popular programs first
        const sorted = [...firestorePrograms].sort((a, b) => {
          if (a.isFeatured === b.isFeatured) return 0;
          return a.isFeatured ? -1 : 1;
        });
        setPrograms(sorted);
        setIsFromFirestore(true);
      } else {
        // Fallback to constants
        let constantPrograms = getConstantPrograms();

        // Apply filters
        if (options?.type) {
          constantPrograms = constantPrograms.filter((p) => p.type === options.type);
        }
        if (options?.published !== undefined) {
          constantPrograms = constantPrograms.filter((p) => p.isPublished === options.published);
        }

        // Sort featured/most-popular programs first
        constantPrograms.sort((a, b) => {
          if (a.isFeatured === b.isFeatured) return 0;
          return a.isFeatured ? -1 : 1;
        });
        setPrograms(constantPrograms);
        setIsFromFirestore(false);
      }
    } catch (err) {
      console.error('Error fetching programs:', err);
      setError('Failed to load programs');

      // Fallback to constants on error
      let constantPrograms = getConstantPrograms();

      if (options?.type) {
        constantPrograms = constantPrograms.filter((p) => p.type === options.type);
      }
      if (options?.published !== undefined) {
        constantPrograms = constantPrograms.filter((p) => p.isPublished === options.published);
      }

      // Sort featured/most-popular programs first
      constantPrograms.sort((a, b) => {
        if (a.isFeatured === b.isFeatured) return 0;
        return a.isFeatured ? -1 : 1;
      });
      setPrograms(constantPrograms);
      setIsFromFirestore(false);
    } finally {
      setLoading(false);
    }
  }, [options?.type, options?.published]);

  useEffect(() => {
    fetchPrograms();
  }, [fetchPrograms]);

  return {
    programs,
    loading,
    error,
    refetch: fetchPrograms,
    isFromFirestore,
  };
}

// Hook to get a single program by ID or slug
export function useProgramById(idOrSlug: string): {
  program: Program | null;
  loading: boolean;
  error: string | null;
} {
  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchProgram = async () => {
      if (!idOrSlug) {
        setProgram(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        // Try to fetch by slug first
        let found = await firestoreProgramsApi.getBySlug(idOrSlug);

        if (!found) {
          // Try to fetch by ID
          try {
            found = await firestoreProgramsApi.get(idOrSlug);
          } catch {
            // Not found by ID either
          }
        }

        if (found) {
          setProgram(found);
        } else {
          // Fallback to constants
          const constantPrograms = getConstantPrograms();
          const constantProgram = constantPrograms.find(
            (p) => p.id === idOrSlug || p.slug === idOrSlug
          );

          if (constantProgram) {
            setProgram(constantProgram);
          } else {
            setError('Program not found');
            setProgram(null);
          }
        }
      } catch (err) {
        console.error('Error fetching program:', err);

        // Fallback to constants
        const constantPrograms = getConstantPrograms();
        const constantProgram = constantPrograms.find(
          (p) => p.id === idOrSlug || p.slug === idOrSlug
        );

        if (constantProgram) {
          setProgram(constantProgram);
          setError(null);
        } else {
          setError('Program not found');
          setProgram(null);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchProgram();
  }, [idOrSlug]);

  return { program, loading, error };
}

// Helper to clear the cache (useful after seeding)
export function clearProgramsCache(): void {
  programsCache = null;
  cacheTimestamp = 0;
}

export default usePrograms;
