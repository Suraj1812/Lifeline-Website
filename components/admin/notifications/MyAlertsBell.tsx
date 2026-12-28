/**
 * Personal alerts (Aditya, 4 Nov 2026): new task for you, task due, a reply to your text, a held text that was not
 * sent. Only the person concerned sees them; no email. Alerts carry ids and fixed words only, so the contact's name
 * is looked up here. Checks every minute while the tab is visible.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserCheck } from "lucide-react";
import { contactRecordApi, type StaffAlert } from "@/services/contactRecordApi";
import { firestoreLeadsApi } from "@/services/firestoreLeads";

const POLL_MS = 60_000;

export default function MyAlertsBell() {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<StaffAlert[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const known = useRef(new Set<string>());

  const load = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const { alerts: list } = await contactRecordApi.myAlerts();
      setAlerts(list);
      const missing = [...new Set(list.map((a) => a.leadId))].filter((id) => !known.current.has(id)).slice(0, 15);
      missing.forEach((id) => known.current.add(id));
      const found = await Promise.all(missing.map(async (id) => {
        const l = await firestoreLeadsApi.get(id).catch(() => null);
        return [id, l ? `${l.firstName ?? ""} ${l.lastName ?? ""}`.trim() || "(no name)" : "a contact"] as const;
      }));
      if (found.length) setNames((n) => ({ ...n, ...Object.fromEntries(found) }));
    } catch {
      // The bell stays as it was; the next check tries again.
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const unread = alerts.filter((a) => !a.read).length;
  const openAlert = async (a: StaffAlert) => {
    setOpen(false);
    if (!a.read) void contactRecordApi.markAlertRead(a.id).then(load).catch(() => undefined);
    navigate(`/admin/crm/contacts/${a.leadId}`);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `My alerts, ${unread} new` : "My alerts"}
        aria-expanded={open}
        className="relative p-2 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <UserCheck className="w-5 h-5" aria-hidden="true" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-[18px] text-white text-center">{unread > 9 ? "9+" : unread}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-xl">
          <div className="px-3 py-2 text-sm font-semibold border-b border-gray-200 dark:border-gray-700">My alerts</div>
          {alerts.length === 0 ? (
            <p className="px-3 py-4 text-sm text-gray-500">Nothing for you right now.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {alerts.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => void openAlert(a)} className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 ${a.read ? "text-gray-500" : ""}`}>
                    <div className="font-medium">{a.text}</div>
                    <div className="text-xs text-gray-500">{names[a.leadId] ?? "…"} · {new Date(a.createdAt).toLocaleString()}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
