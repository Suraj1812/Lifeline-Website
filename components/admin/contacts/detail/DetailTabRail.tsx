/**
 * DetailTabRail
 * Ontraport-style vertical left rail of section tabs for the contact Detail view.
 * Exports the canonical DETAIL_TABS list consumed by the detail page.
 */

interface Props {
  active: string;
  onSelect: (id: string) => void;
}

// Only the tabs we actually support (Ontraport's Memberships/Coupons/Virtual
// Events/Calendar modules are out of scope and were removed to avoid dead tabs).
export const DETAIL_TABS: { id: string; label: string; enabled: boolean }[] = [
  { id: "contact-information", label: "Contact Information", enabled: true },
  // One person's whole history across the app, programs, orders and sessions.
  { id: "linked-records", label: "Everything", enabled: true },
  { id: "notes-tasks", label: "Notes and Tasks", enabled: true },
  { id: "whatsapp", label: "WhatsApp", enabled: true },
  { id: "purchases", label: "Purchases", enabled: true },
  { id: "automations", label: "Automations", enabled: true },
  { id: "contact-log", label: "Contact Log", enabled: true },
  { id: "system", label: "System Information", enabled: true },
];

export default function DetailTabRail({ active, onSelect }: Props) {
  return (
    <nav className="w-56 bg-[var(--on-surface)] border-r border-[var(--on-border)]">
      {DETAIL_TABS.map((tab) => {
        const isActive = active === tab.id;

        if (isActive) {
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className="w-full text-left uppercase text-xs tracking-wide font-semibold py-3 px-4 bg-[var(--on-blue)] text-white"
            >
              {tab.label}
            </button>
          );
        }

        if (!tab.enabled) {
          return (
            <button
              key={tab.id}
              type="button"
              disabled
              className="w-full text-left uppercase text-xs tracking-wide font-semibold py-3 px-4 text-[var(--on-text-muted)] opacity-60 cursor-default"
            >
              {tab.label}
            </button>
          );
        }

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelect(tab.id)}
            className="w-full text-left uppercase text-xs tracking-wide font-semibold py-3 px-4 text-[var(--on-text)] hover:bg-[var(--on-row-hover)]"
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );
}
