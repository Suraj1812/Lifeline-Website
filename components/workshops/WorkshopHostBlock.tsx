import { useState } from 'react';
import type { Workshop, WorkshopInstructor } from '@/types/workshop';
import type { WorkshopTint } from '@/types/workshopSection';
import { getWorkshopHostSplitOverride } from '@/services/featureFlags';
import { getWorkshopHosts, usesSplitHostLayout } from '@/utils/workshopStatus';
import { tintVar } from './sections/accents';
import { useWorkshopText } from './WorkshopTextContext';

/** Square photo, or the host's initial when there is no photo or it fails to load. */
function HostPhoto({ host }: { host: WorkshopInstructor }) {
  const [hasFailed, setHasFailed] = useState(false);

  if (!host.avatarUrl || hasFailed) {
    return (
      <div aria-hidden="true" className="wk-display wk-host-photo wk-host-initial">
        {host.name.charAt(0)}
      </div>
    );
  }

  return (
    <img
      src={host.avatarUrl}
      alt={host.name}
      loading="lazy"
      onError={() => setHasFailed(true)}
      className="wk-host-photo"
    />
  );
}

/**
 * Split layout: square photo left, name / title / bio right, one row per host. Sizes,
 * weights and widths live in styles/workshopLanding.css (`.wk-host-*`), not in
 * utilities — see the note there.
 */
function SplitHostBlock({ hosts, tint }: { hosts: WorkshopInstructor[]; tint?: WorkshopTint }) {
  const { t } = useWorkshopText();
  return (
    <section
      className="wk-section"
      aria-labelledby="wk-host-label"
      style={{ backgroundColor: tintVar(tint ?? 'surface') }}
    >
      <div className="wk-wrap">
        <h2 id="wk-host-label" className="wk-italic wk-host-label">
          {hosts.length > 1 ? t.hostMany : t.hostOne}
        </h2>

        <div className="wk-host-list">
          {hosts.map((host, i) => {
            const hasBio = !!host.bio?.trim();
            return (
              <div
                key={`${host.name}-${i}`}
                className={hasBio ? 'wk-host-row' : 'wk-host-row wk-host-row-nobio'}
              >
                <HostPhoto host={host} />
                <div className="wk-host-head">
                  <h3 className="wk-host-name">{host.name}</h3>
                  {host.title?.trim() && <p className="wk-host-title">{host.title}</p>}
                </div>
                {hasBio && <p className="wk-host-bio">{host.bio}</p>}
              </div>
            );
          })}
        </div>

        <div aria-hidden="true" className="mx-auto mt-[22px] h-[3px] w-12 rounded-sm bg-[var(--wk-yellow)]" />
      </div>
    </section>
  );
}

/** Design `.host`. Renders one or two hosts via the existing getWorkshopHosts helper. */
export default function WorkshopHostBlock({
  workshop,
  tint,
}: {
  workshop: Workshop;
  /** Continues the band rotation so this never butts a same-coloured section. */
  tint?: WorkshopTint;
}) {
  const { t } = useWorkshopText();
  const hosts = getWorkshopHosts(workshop);
  if (hosts.length === 0) return null;

  // Workshops dated from SPLIT_HOST_LAYOUT_FROM draw the split block. Older pages keep
  // the centred block below, which is deliberately left as it was.
  if (getWorkshopHostSplitOverride() ?? usesSplitHostLayout(workshop)) {
    return <SplitHostBlock hosts={hosts} tint={tint} />;
  }

  return (
    <section className="wk-section" style={{ backgroundColor: tintVar(tint ?? 'surface') }}>
      <div className="wk-wrap max-w-[760px] text-center">
        <p className="wk-display wk-italic mb-2.5 text-[15px] text-[var(--wk-accent-deep)]">
          {hosts.length > 1 ? t.hostMany : t.hostOne}
        </p>

        <div className={hosts.length > 1 ? 'grid gap-10 sm:grid-cols-2' : ''}>
          {hosts.map((host, i) => (
            <div key={`${host.name}-${i}`}>
              {host.avatarUrl ? (
                <img
                  src={host.avatarUrl}
                  alt={host.name}
                  loading="lazy"
                  className="mx-auto mb-5 block h-[120px] w-[120px] rounded-full border-[3px] border-[var(--wk-turquoise-soft)] object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="wk-display mx-auto mb-5 flex h-[120px] w-[120px] items-center justify-center rounded-full border-[3px] border-[var(--wk-turquoise-soft)] bg-[var(--wk-turquoise-soft)] text-[40px] text-[var(--wk-ink)]"
                >
                  {host.name.charAt(0)}
                </div>
              )}

              <h2 className="text-[27px]">{host.name}</h2>
              {host.title?.trim() && (
                <p className="mt-1 text-[15px] text-[var(--wk-ink-soft)]">{host.title}</p>
              )}
              {host.bio?.trim() && (
                <p className="mx-auto mt-3.5 max-w-[56ch] whitespace-pre-line text-[16px] text-[var(--wk-ink-soft)]">
                  {host.bio}
                </p>
              )}
            </div>
          ))}
        </div>

        <div aria-hidden="true" className="mx-auto mt-[22px] h-[3px] w-12 rounded-sm bg-[var(--wk-yellow)]" />
      </div>
    </section>
  );
}
