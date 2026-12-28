/**
 * Firestore service for Pricing
 * CRUD operations for residential packages, additional packages, and transportation
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import {
  ResidentialPackage,
  AdditionalPackage,
  TransportationOption,
  DigitalPackage,
  ResidentialPackageInput,
  AdditionalPackageInput,
  TransportationOptionInput,
  DigitalPackageInput,
} from "../types/pricing";
import {
  RESIDENTIAL_PACKAGES,
  ADDITIONAL_PACKAGES,
  DIGITAL_PACKAGES,
  TRANSPORTATION_INFO,
} from "../constants";

// Collection names
const RESIDENTIAL_PACKAGES_COLLECTION = "lifeline_residential_packages";
const ADDITIONAL_PACKAGES_COLLECTION = "lifeline_additional_packages";
const DIGITAL_PACKAGES_COLLECTION = "lifeline_digital_packages";
const TRANSPORTATION_COLLECTION = "lifeline_transportation";

// Check if Firestore is available
const isFirestoreAvailable = (): boolean => {
  return db !== null;
};

// Helper to remove undefined values (Firestore doesn't accept undefined)
const removeUndefined = (obj: any): any => {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj.map(removeUndefined);
  }
  if (typeof obj === 'object') {
    const cleaned: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      const value = obj[key];
      if (value !== undefined) {
        cleaned[key] = removeUndefined(value);
      }
    }
    return cleaned;
  }
  return obj;
};

// ==================== RESIDENTIAL PACKAGES ====================

const getResidentialRef = () => {
  if (!db) {
    console.warn("Firestore not initialized");
    return null;
  }
  return collection(db, RESIDENTIAL_PACKAGES_COLLECTION);
};

const docToResidentialPackage = (docSnap: any): ResidentialPackage => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    subtitle: data.subtitle || undefined,
    price: data.price || 0,
    originalPrice: data.originalPrice || undefined,
    discount: data.discount || undefined,
    duration: data.duration || "14 Days",
    features: data.features || [],
    isFeatured: data.isFeatured === true,
    isPublished: data.isPublished === true,
    order: data.order || 0,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
  };
};

export const residentialPackagesApi = {
  // List all packages
  list: async (params?: { published?: boolean }): Promise<{ packages: ResidentialPackage[]; total: number }> => {
    try {
      const ref = getResidentialRef();
      if (!ref) return { packages: [], total: 0 };

      const q = query(ref, orderBy("order", "asc"));
      const snapshot = await getDocs(q);
      let packages = snapshot.docs.map(docToResidentialPackage);

      if (params?.published !== undefined) {
        packages = packages.filter((p) => p.isPublished === params.published);
      }

      return { packages, total: packages.length };
    } catch (error) {
      console.error("Error fetching residential packages:", error);
      return { packages: [], total: 0 };
    }
  },

  // Get single package by ID
  get: async (id: string): Promise<ResidentialPackage> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, RESIDENTIAL_PACKAGES_COLLECTION, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) {
      throw new Error("Package not found");
    }
    return docToResidentialPackage(snapshot);
  },

  // Create new package
  create: async (pkg: ResidentialPackageInput): Promise<ResidentialPackage> => {
    const ref = getResidentialRef();
    if (!ref) throw new Error("Firestore not initialized");

    const now = Timestamp.now();
    const cleanedData = removeUndefined(pkg);
    const docRef = await addDoc(ref, {
      ...cleanedData,
      createdAt: now,
      updatedAt: now,
    });

    return {
      ...pkg,
      id: docRef.id,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  // Update package
  update: async (id: string, updates: Partial<ResidentialPackage>): Promise<ResidentialPackage> => {
    if (!db) throw new Error("Firestore not initialized");

    const docRef = doc(db, RESIDENTIAL_PACKAGES_COLLECTION, id);
    const now = Timestamp.now();
    const { id: _, createdAt, ...updateData } = updates;
    const cleanedData = removeUndefined(updateData);

    await updateDoc(docRef, {
      ...cleanedData,
      updatedAt: now,
    });

    const updated = await getDoc(docRef);
    return docToResidentialPackage(updated);
  },

  // Delete package
  delete: async (id: string): Promise<{ message: string }> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, RESIDENTIAL_PACKAGES_COLLECTION, id);
    await deleteDoc(docRef);
    return { message: "Package deleted successfully" };
  },

  // Toggle published status
  togglePublished: async (id: string, published: boolean): Promise<ResidentialPackage> => {
    return residentialPackagesApi.update(id, { isPublished: published });
  },

  // Get published packages
  listPublished: async (): Promise<ResidentialPackage[]> => {
    const { packages } = await residentialPackagesApi.list({ published: true });
    return packages;
  },
};

// ==================== ADDITIONAL PACKAGES ====================

const getAdditionalRef = () => {
  if (!db) {
    console.warn("Firestore not initialized");
    return null;
  }
  return collection(db, ADDITIONAL_PACKAGES_COLLECTION);
};

const docToAdditionalPackage = (docSnap: any): AdditionalPackage => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    subtitle: data.subtitle || undefined,
    price: data.price || 0,
    originalPrice: data.originalPrice || undefined,
    discount: data.discount || undefined,
    duration: data.duration || undefined,
    companionPrice: data.companionPrice || undefined,
    note: data.note || undefined,
    features: data.features || [],
    isPublished: data.isPublished === true,
    order: data.order || 0,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
  };
};

export const additionalPackagesApi = {
  // List all packages
  list: async (params?: { published?: boolean }): Promise<{ packages: AdditionalPackage[]; total: number }> => {
    try {
      const ref = getAdditionalRef();
      if (!ref) return { packages: [], total: 0 };

      const q = query(ref, orderBy("order", "asc"));
      const snapshot = await getDocs(q);
      let packages = snapshot.docs.map(docToAdditionalPackage);

      if (params?.published !== undefined) {
        packages = packages.filter((p) => p.isPublished === params.published);
      }

      return { packages, total: packages.length };
    } catch (error) {
      console.error("Error fetching additional packages:", error);
      return { packages: [], total: 0 };
    }
  },

  // Get single package by ID
  get: async (id: string): Promise<AdditionalPackage> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, ADDITIONAL_PACKAGES_COLLECTION, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) {
      throw new Error("Package not found");
    }
    return docToAdditionalPackage(snapshot);
  },

  // Create new package
  create: async (pkg: AdditionalPackageInput): Promise<AdditionalPackage> => {
    const ref = getAdditionalRef();
    if (!ref) throw new Error("Firestore not initialized");

    const now = Timestamp.now();
    const cleanedData = removeUndefined(pkg);
    const docRef = await addDoc(ref, {
      ...cleanedData,
      createdAt: now,
      updatedAt: now,
    });

    return {
      ...pkg,
      id: docRef.id,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  // Update package
  update: async (id: string, updates: Partial<AdditionalPackage>): Promise<AdditionalPackage> => {
    if (!db) throw new Error("Firestore not initialized");

    const docRef = doc(db, ADDITIONAL_PACKAGES_COLLECTION, id);
    const now = Timestamp.now();
    const { id: _, createdAt, ...updateData } = updates;
    const cleanedData = removeUndefined(updateData);

    await updateDoc(docRef, {
      ...cleanedData,
      updatedAt: now,
    });

    const updated = await getDoc(docRef);
    return docToAdditionalPackage(updated);
  },

  // Delete package
  delete: async (id: string): Promise<{ message: string }> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, ADDITIONAL_PACKAGES_COLLECTION, id);
    await deleteDoc(docRef);
    return { message: "Package deleted successfully" };
  },

  // Toggle published status
  togglePublished: async (id: string, published: boolean): Promise<AdditionalPackage> => {
    return additionalPackagesApi.update(id, { isPublished: published });
  },

  // Get published packages
  listPublished: async (): Promise<AdditionalPackage[]> => {
    const { packages } = await additionalPackagesApi.list({ published: true });
    return packages;
  },
};

// ==================== DIGITAL PACKAGES ====================

const getDigitalRef = () => {
  if (!db) {
    console.warn("Firestore not initialized");
    return null;
  }
  return collection(db, DIGITAL_PACKAGES_COLLECTION);
};

const docToDigitalPackage = (docSnap: any): DigitalPackage => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    subtitle: data.subtitle || undefined,
    price: data.price || 0,
    originalPrice: data.originalPrice || undefined,
    discount: data.discount || undefined,
    duration: data.duration || "",
    features: data.features || [],
    isFeatured: data.isFeatured === true,
    isPublished: data.isPublished === true,
    order: data.order || 0,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
  };
};

export const digitalPackagesApi = {
  // List all packages
  list: async (params?: { published?: boolean }): Promise<{ packages: DigitalPackage[]; total: number }> => {
    try {
      const ref = getDigitalRef();
      if (!ref) return { packages: [], total: 0 };

      const q = query(ref, orderBy("order", "asc"));
      const snapshot = await getDocs(q);
      let packages = snapshot.docs.map(docToDigitalPackage);

      if (params?.published !== undefined) {
        packages = packages.filter((p) => p.isPublished === params.published);
      }

      return { packages, total: packages.length };
    } catch (error) {
      console.error("Error fetching digital packages:", error);
      return { packages: [], total: 0 };
    }
  },

  // Get single package by ID
  get: async (id: string): Promise<DigitalPackage> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, DIGITAL_PACKAGES_COLLECTION, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) {
      throw new Error("Package not found");
    }
    return docToDigitalPackage(snapshot);
  },

  // Create new package
  create: async (pkg: DigitalPackageInput): Promise<DigitalPackage> => {
    const ref = getDigitalRef();
    if (!ref) throw new Error("Firestore not initialized");

    const now = Timestamp.now();
    const cleanedData = removeUndefined(pkg);
    const docRef = await addDoc(ref, {
      ...cleanedData,
      createdAt: now,
      updatedAt: now,
    });

    return {
      ...pkg,
      id: docRef.id,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  // Update package
  update: async (id: string, updates: Partial<DigitalPackage>): Promise<DigitalPackage> => {
    if (!db) throw new Error("Firestore not initialized");

    const docRef = doc(db, DIGITAL_PACKAGES_COLLECTION, id);
    const now = Timestamp.now();
    const { id: _, createdAt, ...updateData } = updates;
    const cleanedData = removeUndefined(updateData);

    await updateDoc(docRef, {
      ...cleanedData,
      updatedAt: now,
    });

    const updated = await getDoc(docRef);
    return docToDigitalPackage(updated);
  },

  // Delete package
  delete: async (id: string): Promise<{ message: string }> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, DIGITAL_PACKAGES_COLLECTION, id);
    await deleteDoc(docRef);
    return { message: "Package deleted successfully" };
  },

  // Toggle published status
  togglePublished: async (id: string, published: boolean): Promise<DigitalPackage> => {
    return digitalPackagesApi.update(id, { isPublished: published });
  },

  // Get published packages
  listPublished: async (): Promise<DigitalPackage[]> => {
    const { packages } = await digitalPackagesApi.list({ published: true });
    return packages;
  },
};

// ==================== TRANSPORTATION ====================

const getTransportationRef = () => {
  if (!db) {
    console.warn("Firestore not initialized");
    return null;
  }
  return collection(db, TRANSPORTATION_COLLECTION);
};

const docToTransportationOption = (docSnap: any): TransportationOption => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    name: data.name || "",
    description: data.description || "",
    price: data.price || "",
    outsideWindowPrice: data.outsideWindowPrice || undefined,
    details: data.details || [],
    icon: data.icon || "plane",
    isPublished: data.isPublished === true,
    order: data.order || 0,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
  };
};

export const transportationApi = {
  // List all options
  list: async (params?: { published?: boolean }): Promise<{ options: TransportationOption[]; total: number }> => {
    try {
      const ref = getTransportationRef();
      if (!ref) return { options: [], total: 0 };

      const q = query(ref, orderBy("order", "asc"));
      const snapshot = await getDocs(q);
      let options = snapshot.docs.map(docToTransportationOption);

      if (params?.published !== undefined) {
        options = options.filter((o) => o.isPublished === params.published);
      }

      return { options, total: options.length };
    } catch (error) {
      console.error("Error fetching transportation options:", error);
      return { options: [], total: 0 };
    }
  },

  // Get single option by ID
  get: async (id: string): Promise<TransportationOption> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, TRANSPORTATION_COLLECTION, id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) {
      throw new Error("Transportation option not found");
    }
    return docToTransportationOption(snapshot);
  },

  // Create new option
  create: async (option: TransportationOptionInput): Promise<TransportationOption> => {
    const ref = getTransportationRef();
    if (!ref) throw new Error("Firestore not initialized");

    const now = Timestamp.now();
    const cleanedData = removeUndefined(option);
    const docRef = await addDoc(ref, {
      ...cleanedData,
      createdAt: now,
      updatedAt: now,
    });

    return {
      ...option,
      id: docRef.id,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  // Update option
  update: async (id: string, updates: Partial<TransportationOption>): Promise<TransportationOption> => {
    if (!db) throw new Error("Firestore not initialized");

    const docRef = doc(db, TRANSPORTATION_COLLECTION, id);
    const now = Timestamp.now();
    const { id: _, createdAt, ...updateData } = updates;
    const cleanedData = removeUndefined(updateData);

    await updateDoc(docRef, {
      ...cleanedData,
      updatedAt: now,
    });

    const updated = await getDoc(docRef);
    return docToTransportationOption(updated);
  },

  // Delete option
  delete: async (id: string): Promise<{ message: string }> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, TRANSPORTATION_COLLECTION, id);
    await deleteDoc(docRef);
    return { message: "Transportation option deleted successfully" };
  },

  // Toggle published status
  togglePublished: async (id: string, published: boolean): Promise<TransportationOption> => {
    return transportationApi.update(id, { isPublished: published });
  },

  // Get published options
  listPublished: async (): Promise<TransportationOption[]> => {
    const { options } = await transportationApi.list({ published: true });
    return options;
  },
};

// ==================== SEED FROM CONSTANTS ====================

export const seedPricingFromConstants = async (): Promise<{
  residential: { created: number; skipped: number; errors: string[] };
  additional: { created: number; skipped: number; errors: string[] };
  digital: { created: number; skipped: number; errors: string[] };
  transportation: { created: number; skipped: number; errors: string[] };
}> => {
  const results = {
    residential: { created: 0, skipped: 0, errors: [] as string[] },
    additional: { created: 0, skipped: 0, errors: [] as string[] },
    digital: { created: 0, skipped: 0, errors: [] as string[] },
    transportation: { created: 0, skipped: 0, errors: [] as string[] },
  };

  // Check if Firestore is available
  if (!isFirestoreAvailable()) {
    throw new Error("Firestore not initialized - cannot seed pricing");
  }

  // Get existing data to avoid duplicates
  const { packages: existingResidential } = await residentialPackagesApi.list();
  const { packages: existingAdditional } = await additionalPackagesApi.list();
  const { options: existingTransportation } = await transportationApi.list();

  const existingResidentialNames = new Set(existingResidential.map((p) => p.name));
  const existingAdditionalNames = new Set(existingAdditional.map((p) => p.name));
  const existingTransportationNames = new Set(existingTransportation.map((o) => o.name));

  // Seed residential packages
  for (let i = 0; i < RESIDENTIAL_PACKAGES.length; i++) {
    const pkg = RESIDENTIAL_PACKAGES[i];
    if (existingResidentialNames.has(pkg.name)) {
      results.residential.skipped++;
      continue;
    }

    try {
      await residentialPackagesApi.create({
        name: pkg.name,
        subtitle: pkg.subtitle,
        price: pkg.price,
        originalPrice: pkg.originalPrice,
        discount: pkg.discount,
        duration: pkg.duration,
        features: pkg.features,
        isFeatured: pkg.featured || false,
        isPublished: true,
        order: i,
      });
      results.residential.created++;
    } catch (error: any) {
      results.residential.errors.push(`${pkg.name}: ${error.message}`);
    }
  }

  // Seed additional packages
  for (let i = 0; i < ADDITIONAL_PACKAGES.length; i++) {
    const pkg = ADDITIONAL_PACKAGES[i];
    if (existingAdditionalNames.has(pkg.name)) {
      results.additional.skipped++;
      continue;
    }

    try {
      await additionalPackagesApi.create({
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
        order: i,
      });
      results.additional.created++;
    } catch (error: any) {
      results.additional.errors.push(`${pkg.name}: ${error.message}`);
    }
  }

  // Seed digital packages
  const { packages: existingDigital } = await digitalPackagesApi.list();
  const existingDigitalNames = new Set(existingDigital.map((p) => p.name));

  for (let i = 0; i < DIGITAL_PACKAGES.length; i++) {
    const pkg = DIGITAL_PACKAGES[i];
    if (existingDigitalNames.has(pkg.name)) {
      results.digital.skipped++;
      continue;
    }

    try {
      await digitalPackagesApi.create({
        name: pkg.name,
        subtitle: pkg.subtitle,
        price: pkg.price,
        originalPrice: (pkg as any).originalPrice,
        duration: pkg.duration,
        features: pkg.features,
        isFeatured: (pkg as any).featured || false,
        isPublished: true,
        order: i,
      });
      results.digital.created++;
    } catch (error: any) {
      results.digital.errors.push(`${pkg.name}: ${error.message}`);
    }
  }

  // Seed transportation options
  for (let i = 0; i < TRANSPORTATION_INFO.options.length; i++) {
    const option = TRANSPORTATION_INFO.options[i];
    if (existingTransportationNames.has(option.name)) {
      results.transportation.skipped++;
      continue;
    }

    try {
      await transportationApi.create({
        name: option.name,
        description: option.description,
        price: option.price,
        outsideWindowPrice: (option as any).outsideWindowPrice,
        details: option.details,
        icon: option.icon as 'plane' | 'train' | 'car' | 'bus',
        isPublished: true,
        order: i,
      });
      results.transportation.created++;
    } catch (error: any) {
      results.transportation.errors.push(`${option.name}: ${error.message}`);
    }
  }

  return results;
};

export default {
  residentialPackagesApi,
  additionalPackagesApi,
  digitalPackagesApi,
  transportationApi,
  seedPricingFromConstants,
};
