/**
 * Pricing CMS Types
 * Types for residential packages, additional options, and transportation
 */

// Residential Package (main pricing tiers)
export interface ResidentialPackage {
  id: string;
  name: string;
  subtitle?: string;
  price: number;
  originalPrice?: number;
  discount?: string;          // e.g., "15%", "25%"
  duration: string;           // e.g., "14 Days"
  features: string[];
  isFeatured?: boolean;       // Highlight as "Most Popular"
  isPublished: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

// Additional Package (companions, children, shorter stays)
export interface AdditionalPackage {
  id: string;
  name: string;
  subtitle?: string;
  price: number;
  originalPrice?: number;
  discount?: string;
  duration?: string;
  companionPrice?: number;    // Discounted price when sharing room
  note?: string;              // Additional note, e.g., "15% off for each person sharing room"
  features: string[];
  isPublished: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

// Transportation Option
export interface TransportationOption {
  id: string;
  name: string;               // e.g., "Chicago O'Hare (ORD)"
  description: string;        // e.g., "This trip is 3 hours drive each way."
  price: string;              // e.g., "$120 per person each way", "Free pickup"
  outsideWindowPrice?: string; // e.g., "$220"
  details: string[];          // Additional notes/details
  icon: 'plane' | 'train' | 'car' | 'bus';
  isPublished: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

// Transportation Info (container for all transportation data)
export interface TransportationInfo {
  title: string;
  subtitle: string;
  options: TransportationOption[];
}

// Digital / At-Home Package
export interface DigitalPackage {
  id: string;
  name: string;
  subtitle?: string;
  price: number;
  originalPrice?: number;
  discount?: string;
  duration: string;           // e.g., "14 Days", "12 Weeks", "45 minutes"
  features: string[];
  isFeatured?: boolean;
  isPublished: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

// Input types for creating/updating (omit auto-generated fields)
export type ResidentialPackageInput = Omit<ResidentialPackage, 'id' | 'createdAt' | 'updatedAt'>;
export type AdditionalPackageInput = Omit<AdditionalPackage, 'id' | 'createdAt' | 'updatedAt'>;
export type TransportationOptionInput = Omit<TransportationOption, 'id' | 'createdAt' | 'updatedAt'>;
export type DigitalPackageInput = Omit<DigitalPackage, 'id' | 'createdAt' | 'updatedAt'>;

// Helper to create empty residential package
export function createEmptyResidentialPackage(): ResidentialPackageInput {
  return {
    name: '',
    subtitle: '',
    price: 0,
    duration: '14 Days',
    features: [],
    isFeatured: false,
    isPublished: false,
    order: 0,
  };
}

// Helper to create empty additional package
export function createEmptyAdditionalPackage(): AdditionalPackageInput {
  return {
    name: '',
    subtitle: '',
    price: 0,
    features: [],
    isPublished: false,
    order: 0,
  };
}

// Helper to create empty transportation option
export function createEmptyTransportationOption(): TransportationOptionInput {
  return {
    name: '',
    description: '',
    price: '',
    details: [],
    icon: 'plane',
    isPublished: false,
    order: 0,
  };
}

// Helper to create empty digital package
export function createEmptyDigitalPackage(): DigitalPackageInput {
  return {
    name: '',
    subtitle: '',
    price: 0,
    duration: '',
    features: [],
    isFeatured: false,
    isPublished: false,
    order: 0,
  };
}
