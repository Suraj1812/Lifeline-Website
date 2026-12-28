import React from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import type { RoundRobinSettings as RRSettings } from '@/types/scheduling';

interface RoundRobinSettingsProps {
  settings: RRSettings;
  onChange: (settings: RRSettings) => void;
}

export default function RoundRobinSettings({ settings, onChange }: RoundRobinSettingsProps) {
  const [newMemberId, setNewMemberId] = React.useState('');

  const addMember = () => {
    if (!newMemberId.trim()) return;
    if (settings.memberIds.includes(newMemberId.trim())) return;
    onChange({
      ...settings,
      memberIds: [...settings.memberIds, newMemberId.trim()],
    });
    setNewMemberId('');
  };

  const removeMember = (id: string) => {
    onChange({
      ...settings,
      memberIds: settings.memberIds.filter(m => m !== id),
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          Distribution Strategy
        </label>
        <select
          value={settings.strategy}
          onChange={e => onChange({ ...settings, strategy: e.target.value as RRSettings['strategy'] })}
          className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
        >
          <option value="round-robin">Round Robin (sequential rotation)</option>
          <option value="availability">By Availability (first available)</option>
          <option value="equal-distribution">Equal Distribution (fewest bookings)</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          Team Members
        </label>

        {settings.memberIds.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
            No team members added yet.
          </p>
        ) : (
          <div className="space-y-2 mb-3">
            {settings.memberIds.map((id, idx) => (
              <div key={id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-700/50 rounded-md">
                <div className="flex items-center gap-2">
                  <Users size={14} className="text-gray-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">{id}</span>
                  {idx === settings.lastAssignedIndex && (
                    <span className="text-[10px] px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded">
                      Last assigned
                    </span>
                  )}
                </div>
                <button
                  onClick={() => removeMember(id)}
                  className="p-1 text-gray-400 hover:text-red-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={newMemberId}
            onChange={e => setNewMemberId(e.target.value)}
            placeholder="Member user ID or email"
            className="flex-1 px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            onKeyDown={e => e.key === 'Enter' && addMember()}
          />
          <button
            onClick={addMember}
            disabled={!newMemberId.trim()}
            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1"
          >
            <Plus size={14} />
            Add
          </button>
        </div>
      </div>
    </div>
  );
}
