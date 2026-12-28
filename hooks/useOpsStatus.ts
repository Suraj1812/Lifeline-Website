/**
 * Data hook for the Live Ops/Status page. Holds the date-range preset, loads the
 * aggregation, exposes a manual refresh, and auto-refreshes every 60s. Re-runs on
 * range or active-region change.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { loadOpsStatus } from "@/services/ops/opsStatus";
import { useRegion } from "@/contexts/RegionContext";
import type { OpsStatus } from "@/types/opsStatus";

const REFRESH_MS = 60_000;

export function presetToRange(preset: string): { startISO: string; endISO: string } {
  const now = new Date();
  const endISO = now.toISOString().slice(0, 10);
  let start = new Date(now);
  switch (preset) {
    case "last7days": start.setDate(now.getDate() - 7); break;
    case "last30days": start.setDate(now.getDate() - 30); break;
    case "thisYear": start = new Date(now.getFullYear(), 0, 1); break;
    case "last90days":
    default: start.setDate(now.getDate() - 90); break;
  }
  return { startISO: start.toISOString().slice(0, 10), endISO };
}

export function useOpsStatus() {
  const { activeRegion } = useRegion();
  const [range, setRange] = useState("thisYear");
  const [data, setData] = useState<OpsStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const reqRef = useRef(0);

  const load = useCallback(async () => {
    const reqId = ++reqRef.current;
    setLoading(true);
    setError(null);
    try {
      const { startISO, endISO } = presetToRange(range);
      const result = await loadOpsStatus({ startISO, endISO });
      if (reqId === reqRef.current) {
        setData(result);
        setLastUpdated(new Date());
      }
    } catch (e) {
      if (reqId === reqRef.current) setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      if (reqId === reqRef.current) setLoading(false);
    }
  }, [range]);

  // Reload on range / region change.
  useEffect(() => { void load(); }, [load, activeRegion]);

  // Background auto-refresh.
  useEffect(() => {
    const id = setInterval(() => { void load(); }, REFRESH_MS);
    return () => clearInterval(id);
  }, [load, activeRegion]);

  return { data, loading, error, range, setRange, refresh: load, lastUpdated };
}
