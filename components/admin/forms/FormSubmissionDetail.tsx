import { X, Download } from "lucide-react";
import type { FormSubmission, FormField } from "../../../types/form";
import { isDisplayField } from "../../../types/form";

interface FormSubmissionDetailProps {
  submission: FormSubmission;
  fields: FormField[];
  onClose: () => void;
}

export default function FormSubmissionDetail({ submission, fields, onClose }: FormSubmissionDetailProps) {
  const dataFields = fields.filter(f => !isDisplayField(f.type));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl w-full max-w-lg max-h-[80vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-dark-border">
          <div>
            <h3 className="font-semibold text-gray-900 dark:text-white">Submission Detail</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {new Date(submission.submittedAt).toLocaleString()}
            </p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {dataFields.map(field => {
            const value = submission.data[field.key];
            return (
              <div key={field.key}>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">
                  {field.label}
                </label>
                <div className="text-sm text-gray-900 dark:text-white">
                  {renderValue(field, value)}
                </div>
              </div>
            );
          })}

          {/* Files */}
          {submission.files.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                Attachments
              </label>
              <div className="space-y-2">
                {submission.files.map((file, i) => (
                  <a
                    key={i}
                    href={file.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3 py-2 bg-gray-50 dark:bg-dark-bg rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary"
                  >
                    <Download className="w-4 h-4 text-gray-400" />
                    <span className="text-sm text-gray-700 dark:text-gray-300 flex-1 truncate">{file.fileName}</span>
                    <span className="text-xs text-gray-400">{formatFileSize(file.fileSize)}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Metadata */}
          <div className="pt-4 border-t border-gray-200 dark:border-dark-border space-y-2">
            <p className="text-xs text-gray-500">
              <span className="font-medium">Status:</span> {submission.status}
            </p>
            {submission.submitterEmail && (
              <p className="text-xs text-gray-500">
                <span className="font-medium">Email:</span> {submission.submitterEmail}
              </p>
            )}
            {submission.leadId && (
              <p className="text-xs text-gray-500">
                <span className="font-medium">Lead ID:</span> {submission.leadId}
              </p>
            )}
            {submission.utmSource && (
              <p className="text-xs text-gray-500">
                <span className="font-medium">UTM:</span> {submission.utmSource}/{submission.utmMedium}/{submission.utmCampaign}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function renderValue(field: FormField, value: any): string {
  if (value === undefined || value === null || value === '') return '-';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (field.type === 'rating') return `${value} / ${field.validation?.ratingScale || 5}`;
  if (field.type === 'signature') return '[Signature provided]';
  return String(value);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
