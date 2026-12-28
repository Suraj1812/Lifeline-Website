import { List as ListIcon, LayoutGrid } from "lucide-react";

interface Props {
  view: "list" | "card";
  onChange: (view: "list" | "card") => void;
}

/** Ontraport-style List / Card view toggle (top-right of the Contacts header). */
export default function ViewToggle({ view, onChange }: Props) {
  const btn = (active: boolean) =>
    "px-2 py-1.5 " +
    (active
      ? "bg-[var(--on-blue)] text-white"
      : "bg-[var(--on-surface)] text-[var(--on-text-muted)] hover:text-[var(--on-text)]");

  return (
    <div className="flex border rounded overflow-hidden border-[var(--on-border)]">
      <button type="button" className={btn(view === "list")} onClick={() => onChange("list")} title="List view">
        <ListIcon className="w-4 h-4" />
      </button>
      <button type="button" className={btn(view === "card")} onClick={() => onChange("card")} title="Card view">
        <LayoutGrid className="w-4 h-4" />
      </button>
    </div>
  );
}
