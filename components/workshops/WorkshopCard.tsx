import { Link } from 'react-router-dom';
import { Calendar, Clock, Play } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Workshop, WorkshopStatus } from '@/types/workshop';
import { computeWorkshopStatus, formatWorkshopDateTime, getTimezoneLabel, getWorkshopHosts, formatHostNames } from '@/utils/workshopStatus';
import WorkshopStatusBadge from './WorkshopStatusBadge';
import { trackWorkshopCardClicked, trackWorkshopRegisterClicked } from '@/services/analytics';
import { lightPhoto } from '@/utils/lightPhoto';

interface Props {
  workshop: Workshop;
  now?: Date;
}

function getCTA(workshop: Workshop, status: WorkshopStatus) {
  if (status === 'upcoming') {
    return { label: 'Register', variant: 'primary' as const, hasPlayIcon: false };
  }
  if (status === 'live') {
    return { label: 'Join Live', variant: 'green' as const, hasPlayIcon: false };
  }
  // A past workshop with a recording says so; the button still opens the detail page.
  if (typeof workshop.videoUrl === 'string' && workshop.videoUrl.trim() !== '') {
    return { label: 'Watch Recording', variant: 'outline' as const, hasPlayIcon: true };
  }
  return { label: 'View Details', variant: 'outline' as const, hasPlayIcon: false };
}

const variantClasses = {
  green: 'bg-green-600 hover:bg-green-700 text-white',
  primary: 'bg-brand-primary hover:bg-brand-primaryDark text-white',
  outline: 'border border-brand-primary text-brand-primary hover:bg-brand-primary/10 dark:border-brand-accent dark:text-brand-accent dark:hover:bg-brand-accent/10',
};

export default function WorkshopCard({ workshop, now }: Props) {
  const status = computeWorkshopStatus(workshop, now);
  const cta = getCTA(workshop, status);
  const tz = getTimezoneLabel();
  const hosts = getWorkshopHosts(workshop);

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="flex w-full flex-col bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-sm border border-gray-200 dark:border-dark-border overflow-hidden"
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-gray-100 dark:bg-dark-bg overflow-hidden">
        {workshop.thumbnailUrl ? (
          <img
            src={lightPhoto(workshop.thumbnailUrl)}
            alt={workshop.title}
            className="w-full h-full object-contain"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-gray-600">
            <Calendar className="w-12 h-12" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex flex-col flex-1 p-5">
        <div className="mb-2.5">
          <WorkshopStatusBadge status={status} />
        </div>
        <Link
          to={`/workshops/${workshop.id}`}
          className="group"
          onClick={() => trackWorkshopCardClicked(workshop.id, workshop.title)}
        >
          <h3 className="text-lg font-semibold text-brand-text dark:text-dark-text group-hover:text-brand-primary dark:group-hover:text-brand-accent transition-colors">
            {workshop.title}
          </h3>
        </Link>

        <p className="mt-2 text-sm text-brand-textLight dark:text-dark-textLight line-clamp-2">
          {workshop.shortDescription}
        </p>

        {/* Date & Duration */}
        <div className="mt-4 space-y-2 text-sm text-brand-textLight dark:text-dark-textLight">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 shrink-0" />
            <span>{formatWorkshopDateTime(workshop.scheduledDate)}</span>
            {tz && <span className="text-xs">({tz})</span>}
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            <span>{workshop.durationMinutes} min</span>
          </div>
        </div>

        {/* Hosts */}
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

        {/* Tags */}
        {workshop.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {workshop.tags.map(tag => (
              <span
                key={tag}
                className="px-2 py-0.5 text-xs rounded-full bg-gray-100 text-gray-600 dark:bg-dark-bg dark:text-dark-textLight"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* CTA — always links to detail page */}
        <div className="mt-auto pt-5">
          <Link
            to={`/workshops/${workshop.id}`}
            onClick={() => {
              // Upcoming/live → register intent; past → just a card click.
              if (status === 'upcoming' || status === 'live') {
                trackWorkshopRegisterClicked(workshop.id, workshop.title, 'card');
              } else {
                trackWorkshopCardClicked(workshop.id, workshop.title);
              }
            }}
            className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${variantClasses[cta.variant]}`}
          >
            {cta.hasPlayIcon && <Play className="w-4 h-4" />}
            {cta.label}
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
