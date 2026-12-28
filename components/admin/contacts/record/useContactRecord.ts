/**
 * Data hooks for the contact page.
 * - useRecordSwitch: the off switch `lifeline_ops/contact_record` read in the browser (so it works even when the
 *   contactRecord function is down). Missing doc or a read error = new page on.
 * - useContactOverview: the live Overview for one contact; `reload` refreshes in place (no blank page).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/services/firebase";
import { contactRecordApi } from "@/services/contactRecordApi";
import type { ContactOverview } from "@/types/contactRecord";

export interface RecordSwitch {
  loaded: boolean;
  overviewDisabled: boolean;
  findBoxDisabled: boolean;
}

let switchCache: { at: number; value: RecordSwitch } | null = null;

export async function readRecordSwitch(): Promise<RecordSwitch> {
  if (switchCache && Date.now() - switchCache.at < 60_000) return switchCache.value;
  let value: RecordSwitch = { loaded: true, overviewDisabled: false, findBoxDisabled: false };
  try {
    const snap = await getDoc(doc(db, "lifeline_ops", "contact_record"));
    const d = snap.exists() ? snap.data() : {};
    value = { loaded: true, overviewDisabled: d.overviewDisabled === true, findBoxDisabled: d.findBoxDisabled === true };
  } catch {
    // Fail open: the switch only turns the new page off.
  }
  switchCache = { at: Date.now(), value };
  return value;
}

export function useRecordSwitch(): RecordSwitch {
  const [value, setValue] = useState<RecordSwitch>(() => switchCache?.value ?? { loaded: false, overviewDisabled: false, findBoxDisabled: false });
  useEffect(() => {
    let alive = true;
    void readRecordSwitch().then((v) => alive && setValue(v));
    return () => {
      alive = false;
    };
  }, []);
  return value;
}

export function useContactOverview(leadId: string | undefined, enabled: boolean) {
  const [overview, setOverview] = useState<ContactOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const current = useRef<string | undefined>(undefined);

  const load = useCallback(async () => {
    if (!leadId || !enabled) return;
    current.current = leadId;
    setLoading(true);
    setError(null);
    try {
      const data = await contactRecordApi.overview(leadId);
      if (current.current === leadId) setOverview(data);
    } catch (e: unknown) {
      if (current.current === leadId) setError(e instanceof Error ? e.message : "Could not load the overview.");
    } finally {
      if (current.current === leadId) setLoading(false);
    }
  }, [leadId, enabled]);

  useEffect(() => {
    setOverview(null);
    void load();
  }, [load]);

  return { overview, error, loading, reload: load };
}
