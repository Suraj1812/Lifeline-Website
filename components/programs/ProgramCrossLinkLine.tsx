import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { Program } from '@/types/program';
import { firestoreSchedulesApi } from '@/services/firestoreSchedules';
import { bufferEvent } from '@/services/journeyEventBuffer';

interface Props {
  program: Program;
  className?: string;
}

/**
 * A text link to a related program (program.crossLink), for example from at-home Detox to the
 * residential week. It shows only while the target has a batch a visitor can still book, so it
 * disappears by itself when booking closes.
 */
export default function ProgramCrossLinkLine({ program, className = '' }: Props) {
  const link = program.crossLink;
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!link) return;
    let isCurrent = true;
    firestoreSchedulesApi
      .getUpcomingByProgram(link.toSlug, 1)
      .then((batches) => {
        if (isCurrent) setIsOpen(batches.some((b) => !b.capacity || (b.enrolledCount || 0) < b.capacity));
      })
      .catch(() => {
        if (isCurrent) setIsOpen(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [link?.toSlug]);

  if (!link || !isOpen) return null;

  return (
    <Link
      to={`/programs/${link.toSlug}`}
      onClick={() =>
        bufferEvent('cta_clicked', {
          metadata: { cta: 'program_cross_link', programSlug: program.slug, destination: link.toSlug },
        })
      }
      className={`inline-flex min-h-[44px] items-center justify-center gap-1 text-sm font-medium underline ${className}`}
    >
      {link.line}
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}
