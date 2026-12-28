import { useEffect, useState } from "react";
import type { Lead, LeadActivity } from "@/types/lead";
import { firestoreLeadActivitiesApi } from "@/services/firestoreLeadActivities";

interface Props {
  lead: Lead;
}

function getStatus(activity: LeadActivity): string {
  if (
    activity.type === "email" ||
    activity.type === "sms" ||
    activity.type === "whatsapp"
  ) {
    return "Sent";
  }
  return activity.callOutcome ?? "—";
}

export default function ContactLogTab({ lead }: Props) {
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isActive = true;
    setLoading(true);

    firestoreLeadActivitiesApi
      .listForLead(lead.id, 100)
      .then((data) => {
        if (isActive) {
          setActivities(data);
        }
      })
      .catch(() => {
        if (isActive) {
          setActivities([]);
        }
      })
      .finally(() => {
        if (isActive) {
          setLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [lead.id]);

  return (
    <div className="bg-[var(--on-surface)] border border-[var(--on-border)] rounded overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--on-border)]">
            <th className="px-3 py-2 text-left text-xs uppercase tracking-wide text-[var(--on-text-muted)]">
              Time
            </th>
            <th className="px-3 py-2 text-left text-xs uppercase tracking-wide text-[var(--on-text-muted)]">
              Type
            </th>
            <th className="px-3 py-2 text-left text-xs uppercase tracking-wide text-[var(--on-text-muted)]">
              Status
            </th>
            <th className="px-3 py-2 text-left text-xs uppercase tracking-wide text-[var(--on-text-muted)]">
              Subject
            </th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td
                colSpan={4}
                className="px-3 py-6 text-center text-[var(--on-text-muted)]"
              >
                Loading...
              </td>
            </tr>
          ) : activities.length === 0 ? (
            <tr>
              <td
                colSpan={4}
                className="px-3 py-6 text-center text-[var(--on-text-muted)]"
              >
                No activity yet.
              </td>
            </tr>
          ) : (
            activities.map((activity) => (
              <tr
                key={activity.id}
                className="border-b border-[var(--on-border)] hover:bg-[var(--on-row-hover)]"
              >
                <td className="px-3 py-2 text-[var(--on-text-muted)] whitespace-nowrap">
                  {new Date(activity.createdAt).toLocaleString()}
                </td>
                <td className="px-3 py-2">
                  <span className="rounded px-1.5 py-0.5 text-xs bg-[var(--on-blue-soft)] text-[var(--on-blue)]">
                    {activity.type}
                  </span>
                </td>
                <td className="px-3 py-2 text-[var(--on-text)]">
                  {getStatus(activity)}
                </td>
                <td className="px-3 py-2 text-[var(--on-text)]">
                  {activity.emailSubject || activity.title}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
