import { Eye, Download, Trash2 } from "lucide-react";
import type { FormSubmission, FormField } from "../../../types/form";
import { isDisplayField } from "../../../types/form";

interface FormSubmissionsListProps {
  submissions: FormSubmission[];
  fields: FormField[];
  onView: (submission: FormSubmission) => void;
  onDelete: (id: string) => void;
}

export default function FormSubmissionsList({ submissions, fields, onView, onDelete }: FormSubmissionsListProps) {
  const dataFields = fields.filter(f => !isDisplayField(f.type)).slice(0, 4);

  if (submissions.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 dark:text-gray-400">No submissions yet.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 dark:border-dark-border">
            <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Date</th>
            {dataFields.map(f => (
              <th key={f.key} className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400 hidden md:table-cell">
                {f.label}
              </th>
            ))}
            <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Status</th>
            <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Actions</th>
          </tr>
        </thead>
        <tbody>
          {submissions.map(sub => (
            <tr key={sub.id} className="border-b border-gray-100 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bgTertiary">
              <td className="py-3 px-4 text-gray-900 dark:text-white whitespace-nowrap">
                {new Date(sub.submittedAt).toLocaleDateString()}{' '}
                <span className="text-gray-400 text-xs">{new Date(sub.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </td>
              {dataFields.map(f => (
                <td key={f.key} className="py-3 px-4 text-gray-700 dark:text-gray-300 hidden md:table-cell max-w-[200px] truncate">
                  {formatValue(sub.data[f.key])}
                </td>
              ))}
              <td className="py-3 px-4">
                <span className={`inline-flex px-2 py-0.5 text-xs rounded-full font-medium
                  ${sub.status === 'complete'
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                    : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'}`}>
                  {sub.status}
                </span>
              </td>
              <td className="py-3 px-4 text-right">
                <div className="flex items-center justify-end gap-1">
                  <button onClick={() => onView(sub)} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-dark-bgTertiary text-gray-400 hover:text-gray-600" title="View">
                    <Eye className="w-4 h-4" />
                  </button>
                  <button onClick={() => onDelete(sub.id)} className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-600" title="Delete">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatValue(value: any): string {
  if (value === undefined || value === null) return '-';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}
