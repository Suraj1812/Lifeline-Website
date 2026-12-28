/**
 * Search input for finding leads by email, phone, or name.
 * Dropdown with keyboard navigation (arrow keys + enter).
 */
import { useState, useRef, useEffect, useCallback } from 'react';
import type { KeyboardEvent } from 'react';
import { Search, Mail, Phone, User, X } from 'lucide-react';

export interface SearchResult {
  id: string;
  name: string;
  email: string;
  phone?: string;
  source?: string;
}

interface Props {
  onSelectUser: (lead: SearchResult) => void;
  searchFn: (term: string, maxResults?: number) => Promise<SearchResult[]>;
}

export default function JourneyUserSearch({ onSelectUser, searchFn }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const doSearch = useCallback(async (term: string) => {
    if (term.trim().length < 2) {
      setResults([]);
      setIsOpen(false);
      return;
    }
    setIsSearching(true);
    try {
      const hits = await searchFn(term.trim(), 10);
      setResults(hits);
      setIsOpen(hits.length > 0);
      setActiveIndex(-1);
    } catch {
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [searchFn]);

  const handleChange = (value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(value), 300);
  };

  const handleSelect = (lead: SearchResult) => {
    onSelectUser(lead);
    setQuery('');
    setResults([]);
    setIsOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => Math.min(prev + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        !inputRef.current?.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Scroll active item into view
  useEffect(() => {
    if (activeIndex >= 0 && dropdownRef.current) {
      const item = dropdownRef.current.children[activeIndex] as HTMLElement;
      item?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  // Detect search strategy icon
  const getSearchIcon = () => {
    if (!query.trim()) return Search;
    if (query.includes('@')) return Mail;
    if (/^[+\d]/.test(query.trim())) return Phone;
    return User;
  };
  const SearchIcon = getSearchIcon();

  return (
    <div className="relative">
      <div className="relative">
        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setIsOpen(true)}
          placeholder="Search by email, phone, or name..."
          className="w-full pl-9 pr-8 py-2 text-sm bg-white dark:bg-dark-bgSecondary
            border border-gray-200 dark:border-dark-border rounded-lg
            text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500
            focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400
            dark:focus:ring-blue-500/20 dark:focus:border-blue-500/50
            transition-shadow"
        />
        {query && (
          <button
            onClick={() => { setQuery(''); setResults([]); setIsOpen(false); }}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600
              dark:text-gray-500 dark:hover:text-gray-300 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isSearching && (
        <div className="absolute right-10 top-1/2 -translate-y-1/2">
          <div className="w-3.5 h-3.5 border-2 border-gray-300 dark:border-gray-600 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {isOpen && results.length > 0 && (
        <div
          ref={dropdownRef}
          className="absolute z-50 w-full mt-1 max-h-64 overflow-auto
            bg-white dark:bg-dark-bgSecondary
            border border-gray-200 dark:border-dark-border
            rounded-lg shadow-lg dark:shadow-dark-border/10"
        >
          {results.map((lead, idx) => (
            <button
              key={lead.id}
              onClick={() => handleSelect(lead)}
              className={`w-full text-left px-3 py-2.5 flex items-center gap-3
                transition-colors
                ${idx === activeIndex
                  ? 'bg-blue-50 dark:bg-blue-900/20'
                  : 'hover:bg-gray-50 dark:hover:bg-dark-border/30'
                }
                ${idx > 0 ? 'border-t border-gray-100 dark:border-dark-border/50' : ''}
              `}
            >
              <div className="w-7 h-7 rounded-full bg-gray-100 dark:bg-dark-border flex items-center justify-center flex-shrink-0">
                <User className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                  {lead.name || 'Unknown'}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {lead.email}
                </p>
              </div>
              {lead.source && (
                <span className="px-1.5 py-0.5 text-[10px] font-medium rounded
                  bg-gray-100 text-gray-600 dark:bg-dark-border dark:text-gray-400 flex-shrink-0">
                  {lead.source}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
