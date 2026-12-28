import type { WorkshopStatus } from '@/types/workshop';
import { useWorkshopText } from './WorkshopTextContext';

interface Props {
  status: WorkshopStatus;
  className?: string;
}

/** Text follows the workshop page's language; English elsewhere (the /workshops cards have no provider). */
export default function WorkshopStatusBadge({ status, className = '' }: Props) {
  const { t } = useWorkshopText();
  if (status === 'live') {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 ${className}`}>
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600" />
        </span>
        {t.statusLive}
      </span>
    );
  }

  if (status === 'upcoming') {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 ${className}`}>
        <span className="inline-flex rounded-full h-2 w-2 bg-blue-500" />
        {t.statusUpcoming}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400 ${className}`}>
      {t.statusPast}
    </span>
  );
}
