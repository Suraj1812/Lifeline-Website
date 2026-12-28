/**
 * The team members a contact can be assigned to: every website admin login, labelled from the email name
 * ("ramon@atlifeline.org" → "Ramon"). Loaded once per page session and shared.
 */
import { useEffect, useState } from "react";
import { getAllWebsiteAdmins } from "@/services/firestoreWebsiteAdmins";
import type { Assignee } from "@/services/contacts/leadWork";

let shared: Promise<Assignee[]> | null = null;

export function labelFromEmail(email: string): string {
  const name = (email.split("@")[0] || "").replace(/[._-]+/g, " ").trim();
  return name ? name.replace(/\b\w/g, (c) => c.toUpperCase()) : email;
}

function loadAssignees(): Promise<Assignee[]> {
  if (!shared) {
    shared = getAllWebsiteAdmins()
      .then((list) =>
        list
          .filter((a) => a.uid && a.email)
          .map((a) => ({ uid: a.uid, label: labelFromEmail(a.email) }))
          .sort((x, y) => x.label.localeCompare(y.label))
      )
      .catch((err: unknown) => {
        shared = null;
        console.error("Team list failed to load:", err instanceof Error ? err.message : err);
        return [];
      });
  }
  return shared;
}

export function useAssignees(): Assignee[] | undefined {
  const [list, setList] = useState<Assignee[] | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    void loadAssignees().then((l) => {
      if (!cancelled) setList(l);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return list;
}
