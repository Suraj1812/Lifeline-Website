import { lazy, Suspense } from 'react';
import { useParams } from 'react-router-dom';
import { isNewWorkshopPageEnabled } from '@/services/featureFlags';
import { hasServerFirstScreen } from '@/services/workshopPreload';
import WorkshopFirstScreen from '@/components/workshops/WorkshopFirstScreen';

/**
 * /workshops/:id — routes to the redesigned page or the pre-redesign one.
 *
 * Both are lazy so only the variant actually rendered is downloaded; neither the
 * new section library nor the legacy layout ships to a visitor who will not see it.
 *
 * The flag is the rollback lever. Flipping VITE_NEW_WORKSHOP_PAGE off (or setting
 * localStorage 'ff_new_workshop_page' to 'false') restores the previous page exactly
 * — WorkshopDetailPageLegacy.tsx is a verbatim copy — while leaving the new
 * analytics in place, so a conversion drop can still be diagnosed after reverting.
 *
 * Delete this switch, the flag, and the legacy file once the new page has soaked.
 */
const WorkshopDetailPageRedesign = lazy(() => import('./WorkshopDetailPageRedesign'));
const WorkshopDetailPageLegacy = lazy(() => import('./WorkshopDetailPageLegacy'));

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-bg dark:bg-dark-bg">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-brand-primary border-t-transparent" />
      <span className="sr-only" role="status">
        Loading workshop
      </span>
    </div>
  );
}

export default function WorkshopDetailPage() {
  const useRedesign = isNewWorkshopPageEnabled();
  const { workshopId } = useParams<{ workshopId: string }>();
  // While the page code loads, keep showing the page server's copy of the hero when there is one.
  const fallback = workshopId && hasServerFirstScreen(workshopId)
    ? <WorkshopFirstScreen workshopId={workshopId} />
    : <RouteFallback />;
  return (
    <Suspense fallback={fallback}>
      {useRedesign ? <WorkshopDetailPageRedesign /> : <WorkshopDetailPageLegacy />}
    </Suspense>
  );
}
