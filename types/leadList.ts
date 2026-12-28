/**
 * Lead List Types
 * Lists/Folders for organizing leads into groups
 */

// Lead list interface
export interface LeadList {
  id: string;
  name: string;
  description?: string;
  color: string;           // Color for visual identification
  icon?: string;           // Optional icon name
  leadCount: number;       // Cached count of leads in this list
  isDefault: boolean;      // Is this the default list for new leads?
  isArchived: boolean;     // Archived lists are hidden but data preserved
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  createdByName: string;
}

// Input type for creating lead lists
export interface CreateLeadListData {
  name: string;
  description?: string;
  color: string;
  icon?: string;
  isDefault?: boolean;
}

// Input type for updating lead lists
export interface UpdateLeadListData {
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  isDefault?: boolean;
  isArchived?: boolean;
}

// Predefined colors for lists
export const LIST_COLORS = [
  { id: 'blue', color: '#3B82F6', label: 'Blue' },
  { id: 'green', color: '#10B981', label: 'Green' },
  { id: 'purple', color: '#8B5CF6', label: 'Purple' },
  { id: 'orange', color: '#F97316', label: 'Orange' },
  { id: 'pink', color: '#EC4899', label: 'Pink' },
  { id: 'teal', color: '#14B8A6', label: 'Teal' },
  { id: 'red', color: '#EF4444', label: 'Red' },
  { id: 'yellow', color: '#EAB308', label: 'Yellow' },
  { id: 'indigo', color: '#6366F1', label: 'Indigo' },
  { id: 'gray', color: '#6B7280', label: 'Gray' },
];

// Predefined icons for lists
export const LIST_ICONS = [
  { id: 'folder', label: 'Folder' },
  { id: 'users', label: 'Users' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
  { id: 'bookmark', label: 'Bookmark' },
  { id: 'flag', label: 'Flag' },
  { id: 'briefcase', label: 'Briefcase' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'inbox', label: 'Inbox' },
  { id: 'archive', label: 'Archive' },
];

// Get color by ID
export function getListColor(colorId: string): string {
  const colorConfig = LIST_COLORS.find((c) => c.id === colorId);
  return colorConfig?.color || LIST_COLORS[0].color;
}

// System list ID for "All Leads" view
export const ALL_LEADS_LIST_ID = '__all__';

// System list ID for "Unassigned" leads (no list)
export const UNASSIGNED_LIST_ID = '__unassigned__';
