/**
 * CSVImportResults Component
 * Display import results with success/error summary
 */
import {
  Check,
  X,
  AlertCircle,
  Download,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import type { ImportResult } from "../../../types/csvImport";
import { generateFailedRowsCSV, downloadFile } from "../../../services/leadCSVImport";

interface CSVImportResultsProps {
  result: ImportResult;
  originalHeaders: string[];
  onClose: () => void;
  onStartNew: () => void;
}

export default function CSVImportResults({
  result,
  originalHeaders,
  onClose,
  onStartNew,
}: CSVImportResultsProps) {
  const hasErrors = result.errors.length > 0;
  const isSuccess = result.failed === 0;

  const handleDownloadFailed = () => {
    const csv = generateFailedRowsCSV(result.errors, originalHeaders);
    downloadFile(csv, "failed-leads-import.csv", "text/csv");
  };

  // Calculate percentages
  const createdPercent = result.totalRows > 0
    ? Math.round((result.created / result.totalRows) * 100)
    : 0;
  const updatedPercent = result.totalRows > 0
    ? Math.round((result.updated / result.totalRows) * 100)
    : 0;
  const skippedPercent = result.totalRows > 0
    ? Math.round((result.skipped / result.totalRows) * 100)
    : 0;
  const failedPercent = result.totalRows > 0
    ? Math.round((result.failed / result.totalRows) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Main status */}
      <div
        className={`text-center py-6 rounded-lg ${
          isSuccess
            ? "bg-green-50 dark:bg-green-900/20"
            : "bg-amber-50 dark:bg-amber-900/20"
        }`}
      >
        <div
          className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 ${
            isSuccess
              ? "bg-green-100 dark:bg-green-900/40"
              : "bg-amber-100 dark:bg-amber-900/40"
          }`}
        >
          {isSuccess ? (
            <Check className="w-8 h-8 text-green-600 dark:text-green-400" />
          ) : (
            <AlertCircle className="w-8 h-8 text-amber-600 dark:text-amber-400" />
          )}
        </div>
        <h3
          className={`text-lg font-semibold ${
            isSuccess
              ? "text-green-800 dark:text-green-300"
              : "text-amber-800 dark:text-amber-300"
          }`}
        >
          {isSuccess ? "Import Completed Successfully" : "Import Completed with Errors"}
        </h3>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
          Processed {result.totalRows} rows in{" "}
          {(result.duration / 1000).toFixed(1)}s
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          label="Created"
          value={result.created}
          percent={createdPercent}
          color="green"
        />
        <StatCard
          label="Updated"
          value={result.updated}
          percent={updatedPercent}
          color="blue"
        />
        <StatCard
          label="Skipped"
          value={result.skipped}
          percent={skippedPercent}
          color="gray"
        />
        <StatCard
          label="Failed"
          value={result.failed}
          percent={failedPercent}
          color="red"
        />
      </div>

      {/* Error details */}
      {hasErrors && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-gray-900 dark:text-white">
              Failed Rows ({result.errors.length})
            </h4>
            <button
              onClick={handleDownloadFailed}
              className="text-sm text-brand-primary hover:underline flex items-center gap-1"
            >
              <Download className="w-4 h-4" />
              Download Failed Rows
            </button>
          </div>
          <div className="max-h-48 overflow-y-auto border border-gray-200 dark:border-dark-border rounded-lg">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50 dark:bg-dark-bg">
                <tr>
                  <th className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300">
                    Row
                  </th>
                  <th className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300">
                    Email
                  </th>
                  <th className="text-left py-2 px-3 font-medium text-gray-700 dark:text-gray-300">
                    Error
                  </th>
                </tr>
              </thead>
              <tbody>
                {result.errors.slice(0, 20).map((error, index) => (
                  <tr
                    key={index}
                    className="border-t border-gray-100 dark:border-dark-border/50"
                  >
                    <td className="py-2 px-3 text-gray-500 dark:text-gray-400">
                      {error.rowNumber}
                    </td>
                    <td className="py-2 px-3 text-gray-700 dark:text-gray-300">
                      {error.email || "-"}
                    </td>
                    <td className="py-2 px-3 text-red-600 dark:text-red-400">
                      {error.error}
                    </td>
                  </tr>
                ))}
                {result.errors.length > 20 && (
                  <tr className="border-t border-gray-100 dark:border-dark-border/50">
                    <td
                      colSpan={3}
                      className="py-2 px-3 text-center text-gray-500 dark:text-gray-400"
                    >
                      ... and {result.errors.length - 20} more errors
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 pt-4 border-t border-gray-200 dark:border-dark-border">
        <button
          onClick={onStartNew}
          className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border rounded-lg
            text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-dark-bg
            transition-colors flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Import Another File
        </button>
        <button
          onClick={onClose}
          className="flex-1 px-4 py-2 bg-brand-primary text-white rounded-lg
            hover:bg-opacity-90 transition-colors flex items-center justify-center gap-2"
        >
          Done
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// Stat card component
interface StatCardProps {
  label: string;
  value: number;
  percent: number;
  color: "green" | "blue" | "gray" | "red";
}

function StatCard({ label, value, percent, color }: StatCardProps) {
  const colorClasses = {
    green: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400",
    blue: "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400",
    gray: "bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-400",
    red: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400",
  };

  return (
    <div className={`p-4 rounded-lg ${colorClasses[color]}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm opacity-80">
        {label} ({percent}%)
      </p>
    </div>
  );
}
