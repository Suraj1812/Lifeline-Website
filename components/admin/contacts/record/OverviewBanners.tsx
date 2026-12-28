/** Banners above the Overview: possible duplicate, shared phone, staff/test record, sending paused, deceased. */
import { Link } from "react-router-dom";
import type { OverviewBanner } from "@/types/contactRecord";
import { FOCUS } from "./format";

interface Props {
  banners: OverviewBanner[];
  leadId: string;
}

const TONE: Record<OverviewBanner["kind"], string> = {
  duplicate: "border-[var(--on-warning)] bg-[var(--on-warning-soft)] text-[var(--on-warning)]",
  possibleMatch: "border-[var(--on-border)] bg-[var(--on-muted-soft)] text-[var(--on-text)]",
  staffOrTest: "border-[var(--on-border)] bg-[var(--on-muted-soft)] text-[var(--on-text)]",
  sendingPaused: "border-[var(--on-warning)] bg-[var(--on-warning-soft)] text-[var(--on-warning)]",
  deceased: "border-[var(--on-border)] bg-[var(--on-muted-soft)] text-[var(--on-text)]",
};

export default function OverviewBanners({ banners, leadId }: Props) {
  if (banners.length === 0) return null;
  return (
    <div className="space-y-2" role="status">
      {banners.map((b) => (
        <div key={b.kind} className={`rounded-md border px-3 py-2 text-sm ${TONE[b.kind]}`}>
          {b.text}
          {b.kind === "duplicate" && (
            <Link to="/admin/crm/duplicates" state={{ fromLeadId: leadId }} className={`ml-2 underline ${FOCUS}`}>
              Review duplicates
            </Link>
          )}
          {b.kind === "possibleMatch" && b.leadIds && (
            <span className="ml-2">
              {b.leadIds.slice(0, 3).map((id, i) => (
                <Link key={id} to={`/admin/crm/contacts/${encodeURIComponent(id)}`} className={`underline ${FOCUS}`}>
                  {i ? ", " : ""}open
                </Link>
              ))}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
