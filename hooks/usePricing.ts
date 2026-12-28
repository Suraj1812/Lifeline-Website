/**
 * usePricing Hooks
 * Unified hooks for fetching pricing data from Firestore with fallback to constants
 */
import { useState, useEffect, useCallback } from 'react';
import {
  residentialPackagesApi,
  additionalPackagesApi,
  digitalPackagesApi,
  transportationApi,
} from '../services/firestorePricing';
import {
  ResidentialPackage,
  AdditionalPackage,
  DigitalPackage,
  TransportationOption,
} from '../types/pricing';
import {
  RESIDENTIAL_PACKAGES,
  ADDITIONAL_PACKAGES,
  DIGITAL_PACKAGES,
  TRANSPORTATION_INFO,
} from '../constants';
import { useHoldPage } from '@/hooks/usePageLoading';

// ==================== RESIDENTIAL PACKAGES ====================

// Convert constant to ResidentialPackage type
const convertConstantResidential = (
  pkg: typeof RESIDENTIAL_PACKAGES[number],
  index: number
): ResidentialPackage => ({
  id: pkg.id,
  name: pkg.name,
  subtitle: pkg.subtitle,
  price: pkg.price,
  originalPrice: pkg.originalPrice,
  discount: pkg.discount,
  duration: pkg.duration,
  features: pkg.features,
  isFeatured: pkg.featured || false,
  isPublished: true,
  order: index,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

interface UseResidentialPackagesResult {
  packages: ResidentialPackage[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  isFromFirestore: boolean;
}

// Cache for packages
let residentialCache: ResidentialPackage[] | null = null;
let residentialCacheTimestamp: number = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export function useResidentialPackages(options?: {
  published?: boolean;
}): UseResidentialPackagesResult {
  const [packages, setPackages] = useState<ResidentialPackage[]>([]);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);
  const [isFromFirestore, setIsFromFirestore] = useState(false);

  const fetchPackages = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Check cache first
      const now = Date.now();
      if (residentialCache && now - residentialCacheTimestamp < CACHE_DURATION) {
        let filteredPackages = [...residentialCache];
        if (options?.published !== undefined) {
          filteredPackages = filteredPackages.filter((p) => p.isPublished === options.published);
        }
        setPackages(filteredPackages);
        setIsFromFirestore(true);
        setLoading(false);
        return;
      }

      // Fetch from Firestore
      const { packages: firestorePackages } = await residentialPackagesApi.list({
        published: options?.published,
      });

      if (firestorePackages && firestorePackages.length > 0) {
        // Update cache
        if (options?.published === undefined) {
          residentialCache = firestorePackages;
          residentialCacheTimestamp = now;
        }
        setPackages(firestorePackages);
        setIsFromFirestore(true);
      } else {
        // Fallback to constants
        let constantPackages = RESIDENTIAL_PACKAGES.map(convertConstantResidential);
        if (options?.published !== undefined) {
          constantPackages = constantPackages.filter((p) => p.isPublished === options.published);
        }
        setPackages(constantPackages);
        setIsFromFirestore(false);
      }
    } catch (err) {
      console.error('Error fetching residential packages:', err);
      setError('Failed to load packages');

      // Fallback to constants on error
      let constantPackages = RESIDENTIAL_PACKAGES.map(convertConstantResidential);
      if (options?.published !== undefined) {
        constantPackages = constantPackages.filter((p) => p.isPublished === options.published);
      }
      setPackages(constantPackages);
      setIsFromFirestore(false);
    } finally {
      setLoading(false);
    }
  }, [options?.published]);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  return {
    packages,
    loading,
    error,
    refetch: fetchPackages,
    isFromFirestore,
  };
}

// ==================== ADDITIONAL PACKAGES ====================

// Convert constant to AdditionalPackage type
const convertConstantAdditional = (
  pkg: typeof ADDITIONAL_PACKAGES[number],
  index: number
): AdditionalPackage => ({
  id: pkg.id,
  name: pkg.name,
  subtitle: pkg.subtitle,
  price: pkg.price,
  originalPrice: pkg.originalPrice,
  discount: pkg.discount,
  duration: (pkg as any).duration,
  companionPrice: (pkg as any).companionPrice,
  note: (pkg as any).note,
  features: pkg.features,
  isPublished: true,
  order: index,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

interface UseAdditionalPackagesResult {
  packages: AdditionalPackage[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  isFromFirestore: boolean;
}

// Cache for packages
let additionalCache: AdditionalPackage[] | null = null;
let additionalCacheTimestamp: number = 0;

export function useAdditionalPackages(options?: {
  published?: boolean;
}): UseAdditionalPackagesResult {
  const [packages, setPackages] = useState<AdditionalPackage[]>([]);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);
  const [isFromFirestore, setIsFromFirestore] = useState(false);

  const fetchPackages = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Check cache first
      const now = Date.now();
      if (additionalCache && now - additionalCacheTimestamp < CACHE_DURATION) {
        let filteredPackages = [...additionalCache];
        if (options?.published !== undefined) {
          filteredPackages = filteredPackages.filter((p) => p.isPublished === options.published);
        }
        setPackages(filteredPackages);
        setIsFromFirestore(true);
        setLoading(false);
        return;
      }

      // Fetch from Firestore
      const { packages: firestorePackages } = await additionalPackagesApi.list({
        published: options?.published,
      });

      if (firestorePackages && firestorePackages.length > 0) {
        // Update cache
        if (options?.published === undefined) {
          additionalCache = firestorePackages;
          additionalCacheTimestamp = now;
        }
        setPackages(firestorePackages);
        setIsFromFirestore(true);
      } else {
        // Fallback to constants
        let constantPackages = ADDITIONAL_PACKAGES.map(convertConstantAdditional);
        if (options?.published !== undefined) {
          constantPackages = constantPackages.filter((p) => p.isPublished === options.published);
        }
        setPackages(constantPackages);
        setIsFromFirestore(false);
      }
    } catch (err) {
      console.error('Error fetching additional packages:', err);
      setError('Failed to load packages');

      // Fallback to constants on error
      let constantPackages = ADDITIONAL_PACKAGES.map(convertConstantAdditional);
      if (options?.published !== undefined) {
        constantPackages = constantPackages.filter((p) => p.isPublished === options.published);
      }
      setPackages(constantPackages);
      setIsFromFirestore(false);
    } finally {
      setLoading(false);
    }
  }, [options?.published]);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  return {
    packages,
    loading,
    error,
    refetch: fetchPackages,
    isFromFirestore,
  };
}

// ==================== DIGITAL PACKAGES ====================

// Convert constant to DigitalPackage type
const convertConstantDigital = (
  pkg: typeof DIGITAL_PACKAGES[number],
  index: number
): DigitalPackage => ({
  id: pkg.id,
  name: pkg.name,
  subtitle: pkg.subtitle,
  price: pkg.price,
  originalPrice: (pkg as any).originalPrice,
  duration: pkg.duration,
  features: pkg.features,
  isFeatured: (pkg as any).featured || false,
  isPublished: true,
  order: index,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

interface UseDigitalPackagesResult {
  packages: DigitalPackage[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  isFromFirestore: boolean;
}

// Cache for digital packages
let digitalCache: DigitalPackage[] | null = null;
let digitalCacheTimestamp: number = 0;

export function useDigitalPackages(options?: {
  published?: boolean;
}): UseDigitalPackagesResult {
  const [packages, setPackages] = useState<DigitalPackage[]>([]);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);
  const [isFromFirestore, setIsFromFirestore] = useState(false);

  const fetchPackages = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Check cache first
      const now = Date.now();
      if (digitalCache && now - digitalCacheTimestamp < CACHE_DURATION) {
        let filteredPackages = [...digitalCache];
        if (options?.published !== undefined) {
          filteredPackages = filteredPackages.filter((p) => p.isPublished === options.published);
        }
        setPackages(filteredPackages);
        setIsFromFirestore(true);
        setLoading(false);
        return;
      }

      // Fetch from Firestore
      const { packages: firestorePackages } = await digitalPackagesApi.list({
        published: options?.published,
      });

      if (firestorePackages && firestorePackages.length > 0) {
        // Update cache
        if (options?.published === undefined) {
          digitalCache = firestorePackages;
          digitalCacheTimestamp = now;
        }
        setPackages(firestorePackages);
        setIsFromFirestore(true);
      } else {
        // Fallback to constants
        let constantPackages = DIGITAL_PACKAGES.map(convertConstantDigital);
        if (options?.published !== undefined) {
          constantPackages = constantPackages.filter((p) => p.isPublished === options.published);
        }
        setPackages(constantPackages);
        setIsFromFirestore(false);
      }
    } catch (err) {
      console.error('Error fetching digital packages:', err);
      setError('Failed to load packages');

      // Fallback to constants on error
      let constantPackages = DIGITAL_PACKAGES.map(convertConstantDigital);
      if (options?.published !== undefined) {
        constantPackages = constantPackages.filter((p) => p.isPublished === options.published);
      }
      setPackages(constantPackages);
      setIsFromFirestore(false);
    } finally {
      setLoading(false);
    }
  }, [options?.published]);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  return {
    packages,
    loading,
    error,
    refetch: fetchPackages,
    isFromFirestore,
  };
}

// ==================== TRANSPORTATION ====================

// Convert constant to TransportationOption type
const convertConstantTransportation = (
  option: typeof TRANSPORTATION_INFO.options[number],
  index: number
): TransportationOption => ({
  id: option.id,
  name: option.name,
  description: option.description,
  price: option.price,
  outsideWindowPrice: (option as any).outsideWindowPrice,
  details: option.details,
  icon: option.icon as 'plane' | 'train' | 'car' | 'bus',
  isPublished: true,
  order: index,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

interface UseTransportationResult {
  options: TransportationOption[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  isFromFirestore: boolean;
}

// Cache for transportation
let transportationCache: TransportationOption[] | null = null;
let transportationCacheTimestamp: number = 0;

export function useTransportation(params?: {
  published?: boolean;
}): UseTransportationResult {
  const [options, setOptions] = useState<TransportationOption[]>([]);
  const [loading, setLoading] = useState(true);
  useHoldPage(loading);
  const [error, setError] = useState<string | null>(null);
  const [isFromFirestore, setIsFromFirestore] = useState(false);

  const fetchOptions = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // Check cache first
      const now = Date.now();
      if (transportationCache && now - transportationCacheTimestamp < CACHE_DURATION) {
        let filteredOptions = [...transportationCache];
        if (params?.published !== undefined) {
          filteredOptions = filteredOptions.filter((o) => o.isPublished === params.published);
        }
        setOptions(filteredOptions);
        setIsFromFirestore(true);
        setLoading(false);
        return;
      }

      // Fetch from Firestore
      const { options: firestoreOptions } = await transportationApi.list({
        published: params?.published,
      });

      if (firestoreOptions && firestoreOptions.length > 0) {
        // Update cache
        if (params?.published === undefined) {
          transportationCache = firestoreOptions;
          transportationCacheTimestamp = now;
        }
        setOptions(firestoreOptions);
        setIsFromFirestore(true);
      } else {
        // Fallback to constants
        let constantOptions = TRANSPORTATION_INFO.options.map(convertConstantTransportation);
        if (params?.published !== undefined) {
          constantOptions = constantOptions.filter((o) => o.isPublished === params.published);
        }
        setOptions(constantOptions);
        setIsFromFirestore(false);
      }
    } catch (err) {
      console.error('Error fetching transportation options:', err);
      setError('Failed to load transportation options');

      // Fallback to constants on error
      let constantOptions = TRANSPORTATION_INFO.options.map(convertConstantTransportation);
      if (params?.published !== undefined) {
        constantOptions = constantOptions.filter((o) => o.isPublished === params.published);
      }
      setOptions(constantOptions);
      setIsFromFirestore(false);
    } finally {
      setLoading(false);
    }
  }, [params?.published]);

  useEffect(() => {
    fetchOptions();
  }, [fetchOptions]);

  return {
    options,
    loading,
    error,
    refetch: fetchOptions,
    isFromFirestore,
  };
}

// ==================== CACHE HELPERS ====================

export function clearResidentialCache(): void {
  residentialCache = null;
  residentialCacheTimestamp = 0;
}

export function clearAdditionalCache(): void {
  additionalCache = null;
  additionalCacheTimestamp = 0;
}

export function clearDigitalCache(): void {
  digitalCache = null;
  digitalCacheTimestamp = 0;
}

export function clearTransportationCache(): void {
  transportationCache = null;
  transportationCacheTimestamp = 0;
}

export function clearAllPricingCache(): void {
  clearResidentialCache();
  clearAdditionalCache();
  clearDigitalCache();
  clearTransportationCache();
}

export default {
  useResidentialPackages,
  useAdditionalPackages,
  useDigitalPackages,
  useTransportation,
  clearResidentialCache,
  clearAdditionalCache,
  clearDigitalCache,
  clearTransportationCache,
  clearAllPricingCache,
};
