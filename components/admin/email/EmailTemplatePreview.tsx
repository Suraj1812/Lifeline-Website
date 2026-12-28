/**
 * Email Template Preview Component
 * Renders preview of email templates with variable substitution
 * Supports both plain text and HTML modes
 */
import { useMemo } from "react";
import { Eye, EyeOff } from "lucide-react";

interface EmailTemplatePreviewProps {
  subject: string;
  body: string;
  htmlBody?: string;
  isHtml: boolean;
  testValues: Record<string, string>;
  className?: string;
}

// Process template variables
const processVariables = (text: string, values: Record<string, string>): string => {
  let processed = text;
  Object.entries(values).forEach(([key, value]) => {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, "g");
    processed = processed.replace(regex, value || `{{${key}}}`);
  });
  return processed;
};

export default function EmailTemplatePreview({
  subject,
  body,
  htmlBody,
  isHtml,
  testValues,
  className = "",
}: EmailTemplatePreviewProps) {
  // Process subject and body with test values
  const processedSubject = useMemo(
    () => processVariables(subject, testValues),
    [subject, testValues]
  );

  const processedBody = useMemo(
    () => processVariables(body, testValues),
    [body, testValues]
  );

  const processedHtmlBody = useMemo(
    () => (htmlBody ? processVariables(htmlBody, testValues) : ""),
    [htmlBody, testValues]
  );

  // Determine what content to show
  const showHtml = isHtml && processedHtmlBody;

  return (
    <div className={`flex flex-col h-full ${className}`}>
      {/* Preview Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border rounded-t-lg">
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <Eye className="w-4 h-4" />
          <span>Preview</span>
        </div>
        <span className="text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-dark-border text-gray-600 dark:text-gray-400">
          {showHtml ? "HTML" : "Plain Text"}
        </span>
      </div>

      {/* Email Preview Container */}
      <div className="flex-1 overflow-auto bg-white dark:bg-dark-bgSecondary rounded-b-lg border border-t-0 border-gray-200 dark:border-dark-border">
        {/* Subject Line */}
        <div className="px-4 py-3 border-b border-gray-200 dark:border-dark-border">
          <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Subject:</div>
          <div className="font-medium text-gray-900 dark:text-white">
            {processedSubject || (
              <span className="text-gray-400 italic">No subject</span>
            )}
          </div>
        </div>

        {/* Email Body */}
        <div className="p-4">
          {showHtml ? (
            // HTML Preview using iframe
            <iframe
              srcDoc={`
                <!DOCTYPE html>
                <html>
                <head>
                  <meta charset="UTF-8">
                  <meta name="viewport" content="width=device-width, initial-scale=1.0">
                  <style>
                    body {
                      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                      font-size: 14px;
                      line-height: 1.6;
                      color: #333;
                      margin: 0;
                      padding: 0;
                    }
                    a { color: #2563eb; }
                    img { max-width: 100%; height: auto; }
                  </style>
                </head>
                <body>${processedHtmlBody}</body>
                </html>
              `}
              sandbox="allow-same-origin"
              className="w-full min-h-[300px] border-0"
              title="Email Preview"
            />
          ) : (
            // Plain Text Preview
            <div className="whitespace-pre-wrap font-mono text-sm text-gray-700 dark:text-gray-300">
              {processedBody || (
                <span className="text-gray-400 italic">No content</span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Compact preview for list views
interface CompactPreviewProps {
  body: string;
  isHtml: boolean;
  maxLength?: number;
}

export function CompactPreview({ body, isHtml, maxLength = 100 }: CompactPreviewProps) {
  // Strip HTML tags for compact view
  const plainText = isHtml
    ? body.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
    : body;

  const truncated =
    plainText.length > maxLength
      ? plainText.substring(0, maxLength) + "..."
      : plainText;

  return (
    <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
      {truncated || "No content"}
    </p>
  );
}
