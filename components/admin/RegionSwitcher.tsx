import React, { useState, useRef, useEffect } from 'react';
import { useRegion } from '@/contexts/RegionContext';
import { Globe, MapPin, ChevronDown } from 'lucide-react';

type ActiveRegion = 'india' | 'global' | 'all';

const options: { value: ActiveRegion; label: string; icon: React.ElementType }[] = [
  { value: 'global', label: 'US', icon: Globe },
  { value: 'india', label: 'India', icon: MapPin },
  { value: 'all', label: 'All Regions', icon: Globe },
];

export default function RegionSwitcher() {
  const { activeRegion, setActiveRegion, canSwitchRegion, regionAccess } = useRegion();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  // India-only admin: show static badge
  if (regionAccess === 'india') {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300 rounded-lg text-sm font-medium">
        <MapPin className="w-3.5 h-3.5" />
        <span>India</span>
      </div>
    );
  }

  // Global-only admin: no badge needed
  if (!canSwitchRegion) return null;

  // Superadmin: full dropdown
  const current = options.find(o => o.value === activeRegion) || options[0];

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-300 transition-colors"
      >
        <current.icon className="w-3.5 h-3.5" />
        <span>{current.label}</span>
        <ChevronDown className={`w-3 h-3 opacity-50 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="absolute right-0 top-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1 min-w-[140px] z-50">
          {options.map(option => (
            <button
              key={option.value}
              onClick={() => {
                setActiveRegion(option.value);
                setIsOpen(false);
              }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors ${
                activeRegion === option.value ? 'text-blue-600 dark:text-blue-400 font-medium' : 'text-gray-700 dark:text-gray-300'
              }`}
            >
              <option.icon className="w-3.5 h-3.5" />
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
