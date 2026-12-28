import React, { useId, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

const PHONE = '(max-width: 639px)';
const watchPhone = (onChange: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const useIsPhone = () => useSyncExternalStore(watchPhone, () => window.matchMedia(PHONE).matches, () => false);

interface Props {
  title: string;
  links: { name: string; to: string }[];
  /** The public website folds each list under its heading on a phone. The blog's footer stays as it was. */
  canFold: boolean;
  listClassName?: string;
}

/** One list of links of the footer. */
const FooterLinks: React.FC<Props> = ({ title, links, canFold, listClassName = 'space-y-3' }) => {
  const isFolding = useIsPhone() && canFold;
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();

  return (
    <>
      <h4 className="text-xs font-bold uppercase tracking-wider text-white/40 mb-5">
        {isFolding ? (
          <button type="button" className="foot-fold" aria-expanded={isOpen} aria-controls={listId} onClick={() => setIsOpen(!isOpen)}>
            {title}
            <ChevronDown size={20} aria-hidden="true" />
          </button>
        ) : title}
      </h4>
      <ul className={listClassName} id={isFolding ? listId : undefined} hidden={isFolding && !isOpen}>
        {links.map((link) => (
          <li key={link.name}>
            <Link to={link.to} className="text-white/70 hover:text-brand-accent transition-colors text-sm">
              {link.name}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
};

export default FooterLinks;
