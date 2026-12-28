/**
 * Program id/slug → short name, for the CRM's Inquiry column, side panel and Program filter.
 * Loads the US and India program lists once per page session (programs rarely change) and shares the result.
 */
import { useEffect, useState } from "react";
import { firestoreProgramsApi } from "@/services/firestorePrograms";
import type { ProgramNames } from "@/services/contacts/inquiry";

let shared: Promise<ProgramNames> | null = null;

function loadProgramNames(): Promise<ProgramNames> {
  if (!shared) {
    shared = Promise.all([
      firestoreProgramsApi.list({ region: "global" }),
      firestoreProgramsApi.list({ region: "india" }),
    ])
      .then((results) => {
        const names: ProgramNames = new Map();
        for (const { programs } of results) {
          for (const p of programs) {
            const label = p.shortName || p.name;
            if (!label) continue;
            names.set(p.id, label);
            if (p.slug) names.set(p.slug.toLowerCase(), label);
          }
        }
        return names;
      })
      .catch((err: unknown) => {
        shared = null; // allow a retry on the next mount
        console.error("Program names failed to load:", err instanceof Error ? err.message : err);
        return new Map();
      });
  }
  return shared;
}

export function useProgramNames(): ProgramNames {
  const [names, setNames] = useState<ProgramNames>(() => new Map());
  useEffect(() => {
    let cancelled = false;
    void loadProgramNames().then((n) => {
      if (!cancelled) setNames(n);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return names;
}
