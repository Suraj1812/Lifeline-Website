import React from 'react';
import type { SchedulingProfile } from '@/types/scheduling';

interface BookingLayoutProps {
  profile?: SchedulingProfile | null;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl';
}

export default function BookingLayout({ profile, children, maxWidth = 'lg' }: BookingLayoutProps) {
  const widthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  const primaryColor = profile?.branding?.primaryColor || '#3B82F6';

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top accent bar */}
      <div className="h-1" style={{ backgroundColor: primaryColor }} />

      <div className="flex-1 flex items-start justify-center px-3 sm:px-4 py-6 sm:py-8 md:py-12">
        <div className={`w-full ${widthClasses[maxWidth]}`}>
          {children}
        </div>
      </div>

      {/* Footer */}
      <div className="py-4 text-center">
        <p className="text-xs text-gray-400">
          Powered by Lifeline
        </p>
      </div>
    </div>
  );
}
