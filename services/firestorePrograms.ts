/**
 * Firestore service for Programs
 * CRUD operations for the lifeline_programs collection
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
  where,
  orderBy,
  Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { Program, ProgramSection, FeaturesSection, OutcomesSection, DescriptionSection } from "../types/program";
import { ProgramOffer } from "../types/programOffer";
import { PROGRAMS } from "../constants";
import { getRegionCollections } from "./collectionNames";
import { getActiveRegion } from "./api";

const getProgramsCollection = () => getRegionCollections(getActiveRegion()).programs;

// Helper to recursively remove undefined values from objects (Firestore doesn't accept undefined)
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

// Check if Firestore is available
const isFirestoreAvailable = (): boolean => {
  return db !== null;
};

// Get Firestore programs collection reference
const getProgramsRef = () => {
  if (!db) {
    console.warn("Firestore not initialized - programs will not be available");
    return null;
  }
  return collection(db, getProgramsCollection());
};

// Convert Firestore doc to Program
const docToProgram = (docSnap: any): Program => {
  const data = docSnap.data();
  return {
    id: docSnap.id,
    slug: data.slug || "",
    name: data.name || "",
    shortName: data.shortName || undefined,
    tagline: data.tagline || "",
    type: data.type || "digital",
    location: data.location || undefined,
    duration: data.duration || "",
    price: data.price || undefined,
    originalPrice: data.originalPrice || undefined,
    forWhom: data.forWhom || "",
    heroImage: data.heroImage || undefined,
    galleryImages: data.galleryImages || [],
    // Rich content fields
    description: data.description || undefined,
    extendedDescription: data.extendedDescription || undefined,
    schedule: data.schedule || undefined,
    alumni: data.alumni || false,
    includesNote: data.includesNote || undefined,
    color: data.color || undefined,
    cta: data.cta || undefined,
    sections: (data.sections || []) as ProgramSection[],
    isPublished: data.isPublished === true,
    isFeatured: data.isFeatured === true,
    showInNavigation: data.showInNavigation === true,
    metaTitle: data.metaTitle || undefined,
    metaDescription: data.metaDescription || undefined,
    createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
    matchCriteria: data.matchCriteria || undefined,
    enrollmentConfig: data.enrollmentConfig || undefined,
    crossLink: data.crossLink?.toSlug && data.crossLink?.line
      ? { toSlug: String(data.crossLink.toSlug), line: String(data.crossLink.line) }
      : undefined,
    offers: (data.offers || []) as ProgramOffer[],
  };
};

export const firestoreProgramsApi = {
  // List all programs
  list: async (params?: {
    type?: 'residential' | 'digital';
    published?: boolean;
    featured?: boolean;
    search?: string;
    region?: 'india' | 'global';
  }): Promise<{ programs: Program[]; total: number }> => {
    try {
      let programsRef;
      if (params?.region) {
        // Use explicit region override instead of active region
        if (!db) {
          console.warn("Firestore not available - returning empty programs list");
          return { programs: [], total: 0 };
        }
        programsRef = collection(db, getRegionCollections(params.region).programs);
      } else {
        programsRef = getProgramsRef();
      }

      if (!programsRef) {
        console.warn("Firestore not available - returning empty programs list");
        return { programs: [], total: 0 };
      }

      const q = query(programsRef, orderBy("createdAt", "desc"));
      const snapshot = await getDocs(q);
      let programs = snapshot.docs.map(docToProgram);

      // Apply filters client-side
      if (params?.type) {
        programs = programs.filter((p) => p.type === params.type);
      }
      if (params?.published !== undefined) {
        programs = programs.filter((p) => p.isPublished === params.published);
      }
      if (params?.featured !== undefined) {
        programs = programs.filter((p) => p.isFeatured === params.featured);
      }
      if (params?.search) {
        const search = params.search.toLowerCase();
        programs = programs.filter(
          (p) =>
            p.name.toLowerCase().includes(search) ||
            p.tagline.toLowerCase().includes(search) ||
            p.slug.toLowerCase().includes(search) ||
            (p.shortName && p.shortName.toLowerCase().includes(search))
        );
      }

      return { programs, total: programs.length };
    } catch (error) {
      console.error("Error fetching programs:", error);
      return { programs: [], total: 0 };
    }
  },

  // Get single program by ID
  get: async (id: string): Promise<Program> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getProgramsCollection(), id);
    const snapshot = await getDoc(docRef);
    if (!snapshot.exists()) {
      throw new Error("Program not found");
    }
    return docToProgram(snapshot);
  },

  // Get program by slug
  getBySlug: async (slug: string): Promise<Program | null> => {
    const programsRef = getProgramsRef();
    if (!programsRef) return null;

    const q = query(programsRef, where("slug", "==", slug));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return null;
    return docToProgram(snapshot.docs[0]);
  },

  // Create new program
  create: async (
    program: Omit<Program, "id" | "createdAt" | "updatedAt">
  ): Promise<Program> => {
    const programsRef = getProgramsRef();
    if (!programsRef) {
      throw new Error("Firestore not initialized - cannot create program");
    }

    // Check for duplicate slug
    const existingProgram = await firestoreProgramsApi.getBySlug(program.slug);
    if (existingProgram) {
      throw new Error(`A program with slug "${program.slug}" already exists`);
    }

    const now = Timestamp.now();
    const cleanedProgram = removeUndefined(program);
    const docRef = await addDoc(programsRef, {
      ...cleanedProgram,
      createdAt: now,
      updatedAt: now,
    });

    return {
      ...program,
      id: docRef.id,
      createdAt: now.toDate().toISOString(),
      updatedAt: now.toDate().toISOString(),
    };
  },

  // Update program
  update: async (id: string, updates: Partial<Program>): Promise<Program> => {
    if (!db) throw new Error("Firestore not initialized");

    // If slug is being updated, check for duplicates
    if (updates.slug) {
      const existingProgram = await firestoreProgramsApi.getBySlug(updates.slug);
      if (existingProgram && existingProgram.id !== id) {
        throw new Error(`A program with slug "${updates.slug}" already exists`);
      }
    }

    const docRef = doc(db, getProgramsCollection(), id);
    const now = Timestamp.now();

    // Remove id from updates if present, and clean undefined values
    const { id: _, createdAt, ...updateData } = updates;
    const cleanedData = removeUndefined(updateData);

    await updateDoc(docRef, {
      ...cleanedData,
      updatedAt: now,
    });

    const updated = await getDoc(docRef);
    return docToProgram(updated);
  },

  // Delete program
  delete: async (id: string): Promise<{ message: string }> => {
    if (!db) throw new Error("Firestore not initialized");
    const docRef = doc(db, getProgramsCollection(), id);
    await deleteDoc(docRef);
    return { message: "Program deleted successfully" };
  },

  // Toggle published status
  togglePublished: async (id: string, published: boolean): Promise<Program> => {
    return firestoreProgramsApi.update(id, { isPublished: published });
  },

  // Toggle featured status
  toggleFeatured: async (id: string, featured: boolean): Promise<Program> => {
    return firestoreProgramsApi.update(id, { isFeatured: featured });
  },

  // Duplicate a program
  duplicate: async (id: string): Promise<Program> => {
    const original = await firestoreProgramsApi.get(id);
    const { id: _, createdAt, updatedAt, ...programData } = original;

    // Generate a unique slug
    let newSlug = `${original.slug}-copy`;
    let counter = 1;
    while (await firestoreProgramsApi.getBySlug(newSlug)) {
      newSlug = `${original.slug}-copy-${counter}`;
      counter++;
    }

    return firestoreProgramsApi.create({
      ...programData,
      slug: newSlug,
      name: `${original.name} (Copy)`,
      isPublished: false,
    });
  },

  // Get all published programs (for public pages)
  listPublished: async (): Promise<Program[]> => {
    const { programs } = await firestoreProgramsApi.list({ published: true });
    return programs;
  },

  // Get programs for navigation
  getNavigationPrograms: async (): Promise<Program[]> => {
    const { programs } = await firestoreProgramsApi.list({ published: true });
    return programs.filter((p) => p.showInNavigation);
  },

  // Seed Firestore with programs from constants
  seedFromConstants: async (): Promise<{ created: number; skipped: number; errors: string[] }> => {
    const programsRef = getProgramsRef();
    if (!programsRef) {
      throw new Error("Firestore not initialized - cannot seed programs");
    }

    const results = { created: 0, skipped: 0, errors: [] as string[] };

    // Helper to convert constant program to Firestore format
    const convertToFirestoreProgram = (
      constantProgram: any,
      type: 'residential' | 'digital'
    ): Omit<Program, 'id' | 'createdAt' | 'updatedAt'> => {
      const sections: ProgramSection[] = [];
      let order = 0;

      // Description section (for rich content)
      if (constantProgram.description) {
        const descriptionSection: DescriptionSection = {
          id: `description_${constantProgram.id}`,
          type: 'description',
          order: order++,
          isVisible: true,
          heading: 'About This Program',
          content: constantProgram.description,
          highlightedContent: constantProgram.extendedDescription,
          highlightNote: constantProgram.includesNote,
        };
        sections.push(descriptionSection);
      }

      // Features section
      if (constantProgram.features && constantProgram.features.length > 0) {
        const featuresSection: FeaturesSection = {
          id: `features_${constantProgram.id}`,
          type: 'features',
          order: order++,
          isVisible: true,
          heading: "What's Included",
          layout: 'list',
          features: constantProgram.features.map((f: string) => ({
            icon: 'check',
            title: f,
          })),
        };
        sections.push(featuresSection);
      }

      // Detailed features section (for residential programs)
      if (constantProgram.detailedFeatures && constantProgram.detailedFeatures.length > 0) {
        const detailedSection: FeaturesSection = {
          id: `detailed_features_${constantProgram.id}`,
          type: 'features',
          order: order++,
          isVisible: true,
          heading: 'Program Features',
          layout: 'grid',
          features: constantProgram.detailedFeatures.map((f: any) => ({
            icon: f.icon || 'star',
            title: f.title,
            subtitle: f.subtitle,
            items: f.items,
          })),
        };
        sections.push(detailedSection);
      }

      // Outcomes section
      if (constantProgram.outcomes && constantProgram.outcomes.length > 0) {
        const outcomesSection: OutcomesSection = {
          id: `outcomes_${constantProgram.id}`,
          type: 'outcomes',
          order: order++,
          isVisible: true,
          heading: 'Expected Outcomes',
          outcomes: constantProgram.outcomes,
          showLeadForm: true,
        };
        sections.push(outcomesSection);
      }

      // Build the program object and recursively remove undefined values
      const program = removeUndefined({
        slug: constantProgram.id, // Use the constant ID as the slug
        name: constantProgram.name,
        shortName: constantProgram.shortName,
        tagline: constantProgram.tagline,
        type,
        duration: constantProgram.duration,
        price: constantProgram.price,
        originalPrice: constantProgram.originalPrice,
        forWhom: constantProgram.forWhom,
        heroImage: constantProgram.heroImage,
        // Rich content fields
        description: constantProgram.description,
        extendedDescription: constantProgram.extendedDescription,
        schedule: constantProgram.schedule,
        alumni: constantProgram.alumni || false,
        includesNote: constantProgram.includesNote,
        color: constantProgram.color,
        cta: constantProgram.cta,
        sections,
        isPublished: true,
        isFeatured: constantProgram.featured || constantProgram.mostPopular || false,
        showInNavigation: true,
        metaTitle: constantProgram.name,
        metaDescription: constantProgram.tagline,
        matchCriteria: constantProgram.matchCriteria,
      });

      return program as Omit<Program, 'id' | 'createdAt' | 'updatedAt'>;
    };

    // Process digital programs
    for (const program of PROGRAMS.digital) {
      try {
        const existing = await firestoreProgramsApi.getBySlug(program.id);
        if (existing) {
          results.skipped++;
          continue;
        }

        const programData = convertToFirestoreProgram(program, 'digital');
        await firestoreProgramsApi.create(programData);
        results.created++;
      } catch (error: any) {
        results.errors.push(`Digital program "${program.name}": ${error.message}`);
      }
    }

    // Process residential programs
    for (const program of PROGRAMS.residential) {
      try {
        const existing = await firestoreProgramsApi.getBySlug(program.id);
        if (existing) {
          results.skipped++;
          continue;
        }

        const programData = convertToFirestoreProgram(program, 'residential');
        await firestoreProgramsApi.create(programData);
        results.created++;
      } catch (error: any) {
        results.errors.push(`Residential program "${program.name}": ${error.message}`);
      }
    }

    return results;
  },
};

export default firestoreProgramsApi;
