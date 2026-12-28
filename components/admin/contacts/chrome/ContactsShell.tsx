import React from "react";
import "@/styles/ontraport.css";

/**
 * Style scope for the new CRM. Renders inside the standard Lifeline admin layout
 * (with the normal sidebar) — no Ontraport top-nav. Owns the `.on-crm` token scope
 * so the Ontraport palette applies to its children (light + dark aware).
 */
export default function ContactsShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="on-crm bg-[var(--on-page-bg)] text-[var(--on-text)] rounded-lg overflow-hidden">
      {children}
    </div>
  );
}
