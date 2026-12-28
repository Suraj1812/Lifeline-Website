import { useCallback, useMemo, useState } from "react";
import type { Lead } from "@/types/lead";

/**
 * Selection model for the Contacts list. Supports an explicit per-row set OR a
 * "whole group" selection (All in Group) without materializing every id until an
 * action runs. `resolveSelected` intersects with the current group so stale ids
 * drop automatically.
 */
export interface ContactSelection {
  count: number;
  allInGroup: boolean;
  isSelected: (id: string) => boolean;
  isAllPageSelected: boolean;
  toggleRow: (id: string) => void;
  toggleAllOnPage: () => void;
  selectAllOnPage: () => void;
  selectAllInGroup: () => void;
  deselectAll: () => void;
  resolveSelected: () => Lead[];
}

export function useContactSelection(
  groupLeads: Lead[],
  pageItems: Lead[]
): ContactSelection {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [allInGroup, setAllInGroup] = useState(false);

  const isSelected = useCallback(
    (id: string) => (allInGroup ? true : selectedIds.has(id)),
    [allInGroup, selectedIds]
  );

  const toggleRow = useCallback(
    (id: string) => {
      if (allInGroup) {
        // Materialize all-but-this so unchecking one from "all" behaves correctly.
        const all = new Set(groupLeads.map((l) => l.id));
        all.delete(id);
        setAllInGroup(false);
        setSelectedIds(all);
        return;
      }
      setSelectedIds((prev) => {
        const n = new Set(prev);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      });
    },
    [allInGroup, groupLeads]
  );

  const selectAllOnPage = useCallback(() => {
    setAllInGroup(false);
    setSelectedIds((prev) => {
      const n = new Set(prev);
      pageItems.forEach((l) => n.add(l.id));
      return n;
    });
  }, [pageItems]);

  const isAllPageSelected = useMemo(
    () =>
      pageItems.length > 0 &&
      pageItems.every((l) => (allInGroup ? true : selectedIds.has(l.id))),
    [pageItems, allInGroup, selectedIds]
  );

  const toggleAllOnPage = useCallback(() => {
    if (isAllPageSelected) {
      if (allInGroup) {
        const all = new Set(groupLeads.map((l) => l.id));
        pageItems.forEach((l) => all.delete(l.id));
        setAllInGroup(false);
        setSelectedIds(all);
      } else {
        setSelectedIds((prev) => {
          const n = new Set(prev);
          pageItems.forEach((l) => n.delete(l.id));
          return n;
        });
      }
    } else {
      selectAllOnPage();
    }
  }, [isAllPageSelected, allInGroup, groupLeads, pageItems, selectAllOnPage]);

  const selectAllInGroup = useCallback(() => {
    setSelectedIds(new Set());
    setAllInGroup(true);
  }, []);

  const deselectAll = useCallback(() => {
    setAllInGroup(false);
    setSelectedIds(new Set());
  }, []);

  const count = allInGroup ? groupLeads.length : selectedIds.size;

  const resolveSelected = useCallback(
    () => (allInGroup ? groupLeads : groupLeads.filter((l) => selectedIds.has(l.id))),
    [allInGroup, groupLeads, selectedIds]
  );

  return {
    count,
    allInGroup,
    isSelected,
    isAllPageSelected,
    toggleRow,
    toggleAllOnPage,
    selectAllOnPage,
    selectAllInGroup,
    deselectAll,
    resolveSelected,
  };
}
