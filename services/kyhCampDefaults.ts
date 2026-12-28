import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '@/services/firebase';

/**
 * Reads the shared KYH camp starting values (campDefaults) and the program's US price
 * from the KYH program record. Global record only: India's Care Partners get their
 * price from campDefaults.pricesByCountry.IN. Any failure returns null, and the form
 * keeps its built-in starting values. See utils/kyhCampDefaults.ts.
 */
export async function loadKyhCampDefaults(): Promise<{ campDefaults: unknown; programPriceInCents?: number } | null> {
  if (!db) return null;
  try {
    const snap = await getDocs(query(collection(db, 'lifeline_programs'), where('slug', '==', 'kyh'), limit(1)));
    if (snap.empty) return null;
    const data = snap.docs[0].data();
    return { campDefaults: data.campDefaults, programPriceInCents: data.enrollmentConfig?.priceInCents };
  } catch (err) {
    console.error('Failed to load KYH camp defaults:', err);
    return null;
  }
}
