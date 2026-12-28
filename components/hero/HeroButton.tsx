import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { isAppPath } from './heroSlideRules';

interface HeroButtonProps {
  text: string;
  href: string;
  isSecondary?: boolean;
  onClick: () => void;
}

export default function HeroButton({ text, href, isSecondary = false, onClick }: HeroButtonProps) {
  const className = isSecondary ? 'btn btn--ghost' : 'btn';
  const label = (
    <>
      {text}
      <ArrowRight size={18} aria-hidden="true" />
    </>
  );
  return isAppPath(href) ? (
    <Link to={href} onClick={onClick} className={className}>{label}</Link>
  ) : (
    <a href={href} onClick={onClick} className={className}>{label}</a>
  );
}
