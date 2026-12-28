/**
 * CSVPreviewTable Component
 * Preview parsed CSV data with error highlighting
 */
import { AlertCircle, Check, Copy, AlertTriangle } from "lucide-react";
import type { RowValidationResult, ColumnMapping } from "../../../types/csvImport";

interface CSVPreviewTableProps {
  validRows: RowValidationResult[];
  invalidRows: RowValidationResult[];
  mappings: ColumnMapping[];
  duplicatesInCSV: Map<string, number[]>;
  existingEmails?: Set<string>;
  maxRows?: number;
}

export default function CSVPreviewTable({
  validRows,
  invalidRows,
  mappings,
  duplicatesInCSV,
  existingEmails,
  maxRows = 50,
}: CSVPreviewTableProps) {
  // Combine and sort by row number
  const allRows = [...validRows, ...invalidRows].sort(
    (a, b) => a.rowNumber - b.rowNumber
  );

  const displayRows = allRows.slice(0, maxRows);
  const mappedColumns = mappings.filter((m) => m.mappedTo);

  // Check if email exists in DB
  const isExistingEmail = (email: string) => {
    return existingEmails?.has(email?.toLowerCase());
  };

  // Check if email is duplicate within CSV
  const isDuplicateInCSV = (email: string) => {
    return duplicatesInCSV.has(email?.toLowerCase());
  };

  return (
    <div className="space-y-4">
      {/* Summary stats */}
      <div className="flex flex-wrap gap-4 text-sm">
        <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 rounded-lg">
          <Check className="w-4 h-4 text-green-600 dark:text-green-400" />
          <span className="text-green-700 dark:text-green-400">
            {validRows.length} valid rows
          </span>
        </div>
        {invalidRows.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 dark:bg-red-900/20 rounded-lg">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
            <span className="text-red-700 dark:text-red-400">
              {invalidRows.length} rows with errors
            </span>
          </div>
        )}
        {duplicatesInCSV.size > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
            <Copy className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span className="text-amber-700 dark:text-amber-400">
              {duplicatesInCSV.size} duplicate emails in CSV
            </span>
          </div>
        )}
        {existingEmails && existingEmails.size > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-blue-700 dark:text-blue-400">
              Some emails exist in database
            </span>
          </div>
        )}
      </div>

      {/* Preview table */}
      <div className="overflow-x-auto border border-gray-200 dark:border-dark-border rounded-lg">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 dark:bg-dark-bg">
              <th className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-dark-border">
                Row
              </th>
              <th className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-dark-border">
                Status
              </th>
              {mappedColumns.map((mapping) => (
                <th
                  key={mapping.csvColumn}
                  className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-dark-border"
                >
                  {mapping.mappedTo?.replace("customFields.", "")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row) => {
              const email = row.data.email;
              const hasErrors = !row.isValid;
              const isDuplicate = email && isDuplicateInCSV(email);
              const existsInDB = email && isExistingEmail(email);

              return (
                <tr
                  key={row.rowNumber}
                  className={`border-b border-gray-100 dark:border-dark-border/50
                    ${hasErrors ? "bg-red-50/50 dark:bg-red-900/10" : ""}
                    ${isDuplicate ? "bg-amber-50/50 dark:bg-amber-900/10" : ""}
                  `}
                >
                  <td className="py-2 px-3 text-gray-500 dark:text-gray-400">
                    {row.rowNumber}
                  </td>
                  <td className="py-2 px-3">
                    {hasErrors ? (
                      <div className="flex items-center gap-1 text-red-600 dark:text-red-400">
                        <AlertCircle className="w-4 h-4" />
                        <span className="text-xs">
                          {row.errors.join(", ")}
                        </span>
                      </div>
                    ) : isDuplicate ? (
                      <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Copy className="w-4 h-4" />
                        <span className="text-xs">Duplicate</span>
                      </div>
                    ) : existsInDB ? (
                      <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                        <AlertTriangle className="w-4 h-4" />
                        <span className="text-xs">Exists</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                        <Check className="w-4 h-4" />
                        <span className="text-xs">Valid</span>
                      </div>
                    )}
                  </td>
                  {mappedColumns.map((mapping) => {
                    const key = mapping.mappedTo || "";
                    const value = row.data[key];
                    const displayValue = Array.isArray(value)
                      ? value.join(", ")
                      : value?.toString() || "";

                    return (
                      <td
                        key={mapping.csvColumn}
                        className="py-2 px-3 text-gray-700 dark:text-gray-300 max-w-[200px] truncate"
                        title={displayValue}
                      >
                        {displayValue || (
                          <span className="text-gray-400 italic">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* More rows indicator */}
      {allRows.length > maxRows && (
        <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
          Showing {maxRows} of {allRows.length} rows
        </p>
      )}
    </div>
  );
}
