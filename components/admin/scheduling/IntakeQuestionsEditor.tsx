import React from 'react';
import { Plus, Trash2, GripVertical } from 'lucide-react';
import type { IntakeQuestion } from '@/types/scheduling';

interface IntakeQuestionsEditorProps {
  questions: IntakeQuestion[];
  onChange: (questions: IntakeQuestion[]) => void;
}

export default function IntakeQuestionsEditor({ questions, onChange }: IntakeQuestionsEditorProps) {
  const addQuestion = () => {
    const newQ: IntakeQuestion = {
      id: `q_${Date.now()}`,
      label: '',
      type: 'text',
      required: false,
      order: questions.length,
    };
    onChange([...questions, newQ]);
  };

  const updateQuestion = (index: number, updates: Partial<IntakeQuestion>) => {
    const updated = [...questions];
    updated[index] = { ...updated[index], ...updates };
    onChange(updated);
  };

  const removeQuestion = (index: number) => {
    onChange(questions.filter((_, i) => i !== index).map((q, i) => ({ ...q, order: i })));
  };

  const moveQuestion = (from: number, to: number) => {
    if (to < 0 || to >= questions.length) return;
    const updated = [...questions];
    const [moved] = updated.splice(from, 1);
    updated.splice(to, 0, moved);
    onChange(updated.map((q, i) => ({ ...q, order: i })));
  };

  return (
    <div className="space-y-3">
      {questions.length === 0 && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          No custom questions. Invitees will only provide name and email.
        </p>
      )}

      {questions.map((q, idx) => (
        <div key={q.id} className="p-3 border border-gray-200 dark:border-gray-600 rounded-lg space-y-2">
          <div className="flex items-center gap-2">
            <button
              className="cursor-grab text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              onMouseDown={() => {}}
              title="Drag to reorder"
            >
              <GripVertical size={14} />
            </button>
            <input
              type="text"
              value={q.label}
              onChange={e => updateQuestion(idx, { label: e.target.value })}
              placeholder="Question label"
              className="flex-1 px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            />
            <button
              onClick={() => removeQuestion(idx)}
              className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
            >
              <Trash2 size={14} />
            </button>
          </div>

          <div className="flex items-center gap-3 pl-6">
            <select
              value={q.type}
              onChange={e => updateQuestion(idx, { type: e.target.value as IntakeQuestion['type'] })}
              className="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
            >
              <option value="text">Short text</option>
              <option value="textarea">Long text</option>
              <option value="email">Email</option>
              <option value="phone">Phone</option>
              <option value="select">Dropdown</option>
            </select>

            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={q.required}
                onChange={e => updateQuestion(idx, { required: e.target.checked })}
                className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600"
              />
              <span className="text-xs text-gray-600 dark:text-gray-400">Required</span>
            </label>

            <div className="flex gap-1 ml-auto">
              <button
                onClick={() => moveQuestion(idx, idx - 1)}
                disabled={idx === 0}
                className="px-1.5 py-0.5 text-xs text-gray-500 hover:text-gray-700 disabled:opacity-30"
              >
                ↑
              </button>
              <button
                onClick={() => moveQuestion(idx, idx + 1)}
                disabled={idx === questions.length - 1}
                className="px-1.5 py-0.5 text-xs text-gray-500 hover:text-gray-700 disabled:opacity-30"
              >
                ↓
              </button>
            </div>
          </div>

          {q.type === 'select' && (
            <div className="pl-6">
              <input
                type="text"
                value={q.options?.join(', ') || ''}
                onChange={e => updateQuestion(idx, { options: e.target.value.split(',').map(o => o.trim()).filter(Boolean) })}
                placeholder="Options (comma-separated)"
                className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              />
            </div>
          )}
        </div>
      ))}

      <button
        onClick={addQuestion}
        className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
      >
        <Plus size={14} />
        Add custom question
      </button>
    </div>
  );
}
