import { useState } from "react";
import { StickyNote, Phone, CalendarClock } from "lucide-react";
import type { Lead } from "@/types/lead";
import ActivityTimeline from "@/components/admin/crm/ActivityTimeline";
import AddNoteModal from "@/components/admin/crm/AddNoteModal";
import LogCallModal from "@/components/admin/crm/LogCallModal";
import ScheduleFollowUpModal from "@/components/admin/crm/ScheduleFollowUpModal";

interface Props {
  lead: Lead;
  userId: string;
  userName: string;
}

export default function NotesAndTasksTab({ lead, userId, userName }: Props) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);

  const buttonClass =
    "bg-[var(--on-blue)] hover:bg-[var(--on-blue-strong)] text-white px-3 py-1.5 rounded text-sm flex items-center gap-1.5";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={buttonClass}
          onClick={() => setIsNoteOpen(true)}
        >
          <StickyNote size={16} />
          Add Note
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => setIsCallOpen(true)}
        >
          <Phone size={16} />
          Log Call
        </button>
        <button
          type="button"
          className={buttonClass}
          onClick={() => setIsFollowUpOpen(true)}
        >
          <CalendarClock size={16} />
          Schedule Follow-Up
        </button>
      </div>

      <ActivityTimeline leadId={lead.id} key={refreshKey} />

      <AddNoteModal
        isOpen={isNoteOpen}
        onClose={() => setIsNoteOpen(false)}
        onSuccess={() => {
          setRefreshKey((k) => k + 1);
          setIsNoteOpen(false);
        }}
        leadId={lead.id}
        userId={userId}
        userName={userName}
      />

      <LogCallModal
        isOpen={isCallOpen}
        onClose={() => setIsCallOpen(false)}
        onSuccess={() => {
          setRefreshKey((k) => k + 1);
          setIsCallOpen(false);
        }}
        lead={lead}
        userId={userId}
        userName={userName}
      />

      <ScheduleFollowUpModal
        isOpen={isFollowUpOpen}
        onClose={() => setIsFollowUpOpen(false)}
        onSuccess={() => {
          setRefreshKey((k) => k + 1);
          setIsFollowUpOpen(false);
        }}
        lead={lead}
        userId={userId}
        userName={userName}
      />
    </div>
  );
}
