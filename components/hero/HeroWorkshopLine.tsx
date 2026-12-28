import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Workshop } from '@/types/workshop';
import { computeWorkshopStatus } from '@/utils/workshopStatus';

interface HeroWorkshopLineProps {
  workshop: Workshop;
  onClick: (destination: string) => void;
}

/** One line under the hero buttons for the next free workshop. Its place is kept free (home.css), so nothing moves when it arrives. */
export default function HeroWorkshopLine({ workshop, onClick }: HeroWorkshopLineProps) {
  const destination = `/workshops/${workshop.id}`;
  const kind = /person/i.test(workshop.formatLabel ?? '') ? 'Free workshop' : 'Free online workshop';
  const isLive = computeWorkshopStatus(workshop) === 'live';
  const date = workshop.scheduledDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

  return (
    <Link
      to={destination}
      onClick={() => onClick(destination)}
      className="hero-workshop"
    >
      <span>{kind} · {isLive ? 'Live now' : date} ·</span>
      <span className="hero-workshop-act">{isLive ? 'Join' : 'Save your spot'}</span>
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
