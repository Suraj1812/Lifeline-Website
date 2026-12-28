import { Link } from 'react-router-dom';
import { Calendar } from 'lucide-react';
import type { Workshop } from '@/types/workshop';
import { formatStartsIn, formatWorkshopDateTime, getTimezoneLabel, getWorkshopHosts, formatHostNames } from '@/utils/workshopStatus';
import WorkshopStatusBadge from './WorkshopStatusBadge';
import { trackWorkshopCardClicked, trackWorkshopRegisterClicked } from '@/services/analytics';
import { lightPhoto } from '@/utils/lightPhoto';

interface Props {
  workshop: Workshop;
  /**
   * The list the page took this workshop from. Never recomputed here with a second
   * clock, so the badge, the date line and the button cannot disagree with the page.
   */
  status: 'live' | 'upcoming';
  now: Date;
}

/** The next workshop, shown large at the top of the /workshops list. */
export default function WorkshopFeaturedCard({ workshop, status, now }: Props) {
  const tz = getTimezoneLabel();
  const hosts = getWorkshopHosts(workshop);
  const isLive = status === 'live';
  const startsIn = isLive ? 'Happening now' : formatStartsIn(workshop.scheduledDate, now);
  const dateLine = `${startsIn} · ${formatWorkshopDateTime(workshop.scheduledDate)}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 overflow-hidden rounded-2xl bg-white dark:bg-dark-bgSecondary shadow-sm border border-gray-200 dark:border-dark-border">
      {/* Image */}
      <div className="lg:col-span-3 relative aspect-video lg:aspect-auto lg:min-h-[420px] bg-gray-100 dark:bg-dark-bg">
        {workshop.thumbnailUrl ? (
          <img
            src={lightPhoto(workshop.thumbnailUrl)}
            alt={workshop.title}
            className="absolute inset-0 w-full h-full object-contain"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-400 dark:text-gray-600">
            <Calendar className="w-12 h-12" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="lg:col-span-2 flex flex-col p-5 lg:p-8">
        <div className="mb-3">
          <WorkshopStatusBadge status={status} />
        </div>
        <p className="text-sm font-semibold text-brand-primary dark:text-brand-accent">
          {dateLine}
          {tz && <span className="text-xs font-normal"> ({tz})</span>}
        </p>

        <Link
          to={`/workshops/${workshop.id}`}
          className="group mt-2"
          onClick={() => trackWorkshopCardClicked(workshop.id, workshop.title)}
        >
          <h2 className="text-xl lg:text-[28px] lg:leading-tight font-bold text-brand-text dark:text-dark-text group-hover:text-brand-primary dark:group-hover:text-brand-accent transition-colors">
            {workshop.title}
          </h2>
        </Link>

        {workshop.shortDescription?.trim() && (
          <p className="mt-3 text-sm lg:text-base text-brand-textLight dark:text-dark-textLight line-clamp-3">
            {workshop.shortDescription}
          </p>
        )}

        {/* Hosts — same markup as WorkshopCard */}
        {hosts.length > 0 && (
          <div className="mt-4 flex items-center gap-2.5">
            <div className="flex items-center flex-shrink-0">
              {hosts.map((host, i) => (
                host.avatarUrl ? (
                  <img
                    key={`${host.name}-${i}`}
                    src={host.avatarUrl}
                    alt={host.name}
                    className={`w-7 h-7 rounded-full object-cover ${i > 0 ? '-ml-2 ring-2 ring-white dark:ring-dark-bgSecondary' : ''}`}
                  />
                ) : (
                  <div
                    key={`${host.name}-${i}`}
                    className={`w-7 h-7 rounded-full bg-brand-primary/10 dark:bg-brand-accent/10 flex items-center justify-center text-xs font-medium text-brand-primary dark:text-brand-accent ${i > 0 ? '-ml-2 ring-2 ring-white dark:ring-dark-bgSecondary' : ''}`}
                  >
                    {host.name.charAt(0)}
                  </div>
                )
              ))}
            </div>
            <div className="text-sm min-w-0">
              <span className="font-medium text-brand-text dark:text-dark-text">{formatHostNames(workshop)}</span>
              {hosts.length === 1 && workshop.instructor.title && (
                <span className="text-brand-textLight dark:text-dark-textLight"> · {workshop.instructor.title}</span>
              )}
            </div>
          </div>
        )}

        {/* CTA — always links to detail page */}
        <div className="mt-6 lg:mt-auto lg:pt-6">
          <Link
            to={`/workshops/${workshop.id}`}
            onClick={() => trackWorkshopRegisterClicked(workshop.id, workshop.title, 'featured')}
            className={`w-full lg:w-auto inline-flex items-center justify-center px-6 py-3.5 rounded-xl text-base font-semibold text-white transition-colors ${
              isLive ? 'bg-green-600 hover:bg-green-700' : 'bg-brand-primary hover:bg-brand-primaryDark'
            }`}
          >
            {isLive ? 'Join Live' : 'Register'}
          </Link>
          <p className="mt-2 text-xs text-brand-textLight dark:text-dark-textLight">
            {workshop.durationMinutes} min
          </p>
        </div>
      </div>
    </div>
  );
}
