export default function WorkshopCardSkeleton() {
  return (
    <div className="flex flex-col bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-sm border border-gray-200 dark:border-dark-border overflow-hidden animate-pulse">
      {/* Thumbnail */}
      <div className="aspect-video bg-gray-200 dark:bg-dark-bg" />

      {/* Content */}
      <div className="p-5 space-y-4">
        {/* Title */}
        <div className="h-5 bg-gray-200 dark:bg-dark-bg rounded w-3/4" />

        {/* Description */}
        <div className="space-y-2">
          <div className="h-3.5 bg-gray-200 dark:bg-dark-bg rounded w-full" />
          <div className="h-3.5 bg-gray-200 dark:bg-dark-bg rounded w-2/3" />
        </div>

        {/* Date & Duration */}
        <div className="space-y-2">
          <div className="h-3.5 bg-gray-200 dark:bg-dark-bg rounded w-1/2" />
          <div className="h-3.5 bg-gray-200 dark:bg-dark-bg rounded w-1/4" />
        </div>

        {/* Instructor */}
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-gray-200 dark:bg-dark-bg" />
          <div className="h-3.5 bg-gray-200 dark:bg-dark-bg rounded w-24" />
        </div>

        {/* Tags */}
        <div className="flex gap-1.5">
          <div className="h-5 bg-gray-200 dark:bg-dark-bg rounded-full w-16" />
          <div className="h-5 bg-gray-200 dark:bg-dark-bg rounded-full w-12" />
        </div>

        {/* CTA */}
        <div className="h-10 bg-gray-200 dark:bg-dark-bg rounded-xl w-full mt-2" />
      </div>
    </div>
  );
}
