/**
 * The Overview tab (Abe's layout): banners, Quick view, last message, open tasks, missing info, the 8 Journey tiles,
 * store history, then the folded rows. Each part has its own error boundary. Empty cards hide; tiles keep their places.
 */
import { useRef, type ReactNode } from "react";
import type { Lead } from "@/types/lead";
import type { ContactOverview, JourneyTile } from "@/types/contactRecord";
import Safe from "./Safe";
import OverviewBanners from "./OverviewBanners";
import QuickViewCard from "./QuickViewCard";
import LastMessageCard from "./LastMessageCard";
import TasksCard from "./TasksCard";
import MissingInfoCard from "./MissingInfoCard";
import JourneyTiles from "./JourneyTiles";
import StoreHistoryCard from "./StoreHistoryCard";
import FoldedSections from "./FoldedSections";
import LatestInquiryCard from "./LatestInquiryCard";

interface Props {
  lead: Lead;
  overview: ContactOverview | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  onLeadChanged: (updated: Lead) => void;
  editing: boolean;
  setEditing: (on: boolean) => void;
  onOpenMessages: () => void;
  onRequestInfo?: () => void;
  requestDisabledReason?: string;
  tileExtra?: Partial<Record<JourneyTile["key"], ReactNode>>;
}

function TilesSkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3" aria-label="Loading the journey">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-[92px] rounded-lg bg-[var(--on-row-hover)] animate-pulse motion-reduce:animate-none" />
      ))}
    </div>
  );
}

export default function OverviewTab(p: Props) {
  const storeRef = useRef<HTMLElement>(null);
  const o = p.overview;
  const key = p.lead.id;
  return (
    <div className="space-y-4">
      {o && (
        <Safe name="the banners" resetKey={key}>
          <OverviewBanners banners={o.banners} leadId={key} />
        </Safe>
      )}
      {p.error && !o && (
        <div className="rounded-md border border-[var(--on-warning)] bg-[var(--on-warning-soft)] px-3 py-2 text-sm text-[var(--on-warning)]">
          Couldn&rsquo;t load the overview ({p.error}).{" "}
          <button type="button" onClick={p.reload} className="underline">Retry</button>
        </div>
      )}
      {o && o.failures.length > 0 && (
        <p className="text-xs text-[var(--on-warning)]">Some sources could not be read: {o.failures.join(", ")}. Tiles that need them say so.</p>
      )}
      <Safe name="the latest inquiry" resetKey={key}>
        <LatestInquiryCard lead={p.lead} />
      </Safe>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        <div className="lg:col-span-3">
          <Safe name="Quick view" resetKey={key}>
            <QuickViewCard lead={p.lead} overview={o} loading={p.loading} onLeadChanged={p.onLeadChanged} editing={p.editing} setEditing={p.setEditing} />
          </Safe>
        </div>
        <div className="lg:col-span-2 space-y-4">
          <Safe name="the last message" resetKey={key}>
            <LastMessageCard message={o?.lastMessage} failed={!!o?.failures.includes("messages")} loading={p.loading} onOpenMessages={p.onOpenMessages} />
          </Safe>
          {o && (
            <Safe name="tasks" resetKey={key}>
              <TasksCard leadId={key} tasks={o.tasks} onChanged={p.reload} />
            </Safe>
          )}
          {o && (
            <Safe name="missing info" resetKey={key}>
              <MissingInfoCard missing={o.missing} onRequest={p.onRequestInfo} requestDisabledReason={p.requestDisabledReason} />
            </Safe>
          )}
        </div>
      </div>
      <Safe name="the journey" resetKey={key}>
        {o ? (
          <JourneyTiles
            tiles={o.tiles}
            onRetry={p.reload}
            extra={p.tileExtra}
            onOpenStore={() => storeRef.current?.focus()}
          />
        ) : (
          <TilesSkeleton />
        )}
      </Safe>
      {o?.store && (
        <Safe name="store history" resetKey={key}>
          <StoreHistoryCard ref={storeRef} store={o.store} />
        </Safe>
      )}
      {o && (
        <Safe name="the folded rows" resetKey={key}>
          <FoldedSections leadId={key} rows={o.folded} />
        </Safe>
      )}
    </div>
  );
}
