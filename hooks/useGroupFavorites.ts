import { useCallback, useEffect, useState } from "react";
import { firestoreGroupFavoritesApi } from "@/services/firestoreGroups";
import type { GroupFavorite } from "@/types/group";

/** Per-user group favorites (the heart in the GROUP dropdown). */
export function useGroupFavorites(userId: string | undefined) {
  const [favorites, setFavorites] = useState<GroupFavorite[]>([]);

  const reload = useCallback(async () => {
    if (!userId) {
      setFavorites([]);
      return;
    }
    setFavorites(await firestoreGroupFavoritesApi.listForUser(userId));
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const isFavorite = useCallback(
    (groupId: string) => favorites.some((f) => f.groupId === groupId),
    [favorites]
  );

  const toggle = useCallback(
    async (groupId: string) => {
      if (!userId) return;
      const existing = favorites.find((f) => f.groupId === groupId);
      if (existing) await firestoreGroupFavoritesApi.remove(existing.id);
      else await firestoreGroupFavoritesApi.add(userId, groupId);
      await reload();
    },
    [userId, favorites, reload]
  );

  return { favorites, isFavorite, toggle, reload };
}
