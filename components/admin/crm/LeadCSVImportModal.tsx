/**
 * LeadCSVImportModal Component
 * 4-step modal for importing leads from CSV
 */
import { useState, useRef, useCallback, useEffect } from "react";
import type { DragEvent, ChangeEvent } from "react";
import {
  X,
  Upload,
  FileSpreadsheet,
  ArrowLeft,
  ArrowRight,
  Download,
  AlertCircle,
  Loader2,
  FolderOpen,
} from "lucide-react";
import { firestoreLeadListsApi } from "../../../services/firestoreLeadLists";
import type { LeadList } from "../../../types/leadList";
import {
  parseCSVFile,
  detectColumnMappings,
  validateCSVData,
  importLeads,
  getFieldMappingsWithCustomFields,
  downloadFile,
} from "../../../services/leadCSVImport";
import { firestoreCustomFieldsApi } from "../../../services/firestoreCustomFields";
import { generateFieldKey, type CustomFieldType } from "../../../types/customField";
import {
  generateTemplate,
  LEAD_FIELD_MAPPINGS,
  type ParsedCSV,
  type ColumnMapping,
  type ImportConfig,
  type ImportProgress,
  type ImportResult,
  type RowValidationResult,
  type LeadFieldMapping,
  DEFAULT_IMPORT_CONFIG,
  INITIAL_IMPORT_PROGRESS,
} from "../../../types/csvImport";
import CSVColumnMapper from "./CSVColumnMapper";
import CSVPreviewTable from "./CSVPreviewTable";
import CSVImportResults from "./CSVImportResults";

// Hard limits for CSV import to prevent browser crashes
const MAX_FILE_SIZE_MB = 50;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const MAX_ROW_COUNT = 10000;

interface LeadCSVImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  userId: string;
}

type Step = "upload" | "mapping" | "preview" | "results";

export default function LeadCSVImportModal({
  isOpen,
  onClose,
  onSuccess,
  userId,
}: LeadCSVImportModalProps) {
  const [step, setStep] = useState<Step>("upload");
  const [parsedCSV, setParsedCSV] = useState<ParsedCSV | null>(null);
  const [mappings, setMappings] = useState<ColumnMapping[]>([]);
  const [fieldMappings, setFieldMappings] = useState<LeadFieldMapping[]>([]);
  const [config, setConfig] = useState<ImportConfig>(DEFAULT_IMPORT_CONFIG);
  const [validRows, setValidRows] = useState<RowValidationResult[]>([]);
  const [invalidRows, setInvalidRows] = useState<RowValidationResult[]>([]);
  const [duplicatesInCSV, setDuplicatesInCSV] = useState<Map<string, number[]>>(
    new Map()
  );
  const [existingEmails, setExistingEmails] = useState<Set<string>>();
  const [progress, setProgress] = useState<ImportProgress>(INITIAL_IMPORT_PROGRESS);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // List selection
  const [lists, setLists] = useState<LeadList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load available lists when modal opens
  useEffect(() => {
    if (isOpen) {
      loadLists();
    }
  }, [isOpen]);

  const loadLists = async () => {
    try {
      const data = await firestoreLeadListsApi.list();
      setLists(data);
      // Auto-select default list if exists
      const defaultList = data.find((l) => l.isDefault);
      if (defaultList) {
        setSelectedListId(defaultList.id);
      }
    } catch (err) {
      console.error("Error loading lists:", err);
    }
  };

  // Reset state
  const resetState = useCallback(() => {
    setStep("upload");
    setParsedCSV(null);
    setMappings([]);
    setValidRows([]);
    setInvalidRows([]);
    setDuplicatesInCSV(new Map());
    setExistingEmails(undefined);
    setProgress(INITIAL_IMPORT_PROGRESS);
    setResult(null);
    setError(null);
    setConfig(DEFAULT_IMPORT_CONFIG);
    // Reset list selection but keep default if exists
    const defaultList = lists.find((l) => l.isDefault);
    setSelectedListId(defaultList?.id || "");
  }, [lists]);

  // Handle file upload
  const handleFileUpload = async (file: File) => {
    setError(null);
    setLoading(true);

    // Check file size before processing
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError(`File too large. Maximum size is ${MAX_FILE_SIZE_MB} MB. Your file is ${(file.size / 1024 / 1024).toFixed(1)} MB.`);
      setLoading(false);
      return;
    }

    try {
      // Read file
      const text = await file.text();

      // Parse CSV
      const parsed = parseCSVFile(text);

      // Check row count limit
      if (parsed.rowCount > MAX_ROW_COUNT) {
        setError(`Too many rows. Maximum is ${MAX_ROW_COUNT.toLocaleString()} rows. Your file has ${parsed.rowCount.toLocaleString()} rows.`);
        setLoading(false);
        return;
      }

      if (parsed.rowCount === 0) {
        setError("The CSV file is empty or has no data rows");
        setLoading(false);
        return;
      }

      setParsedCSV(parsed);

      // Load field mappings
      const fields = await getFieldMappingsWithCustomFields();
      setFieldMappings(fields);

      // Auto-detect mappings
      const autoMappings = await detectColumnMappings(parsed.headers);
      setMappings(autoMappings);

      setStep("mapping");
    } catch (err: any) {
      setError(err.message || "Failed to parse CSV file");
    } finally {
      setLoading(false);
    }
  };

  // Handle drag and drop
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && (file.type === "text/csv" || file.name.endsWith(".csv"))) {
      handleFileUpload(file);
    } else {
      setError("Please upload a CSV file");
    }
  };

  // Handle file input change
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  // Handle mapping change
  const handleMappingChange = (index: number, mappedTo: string | null) => {
    setMappings((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], mappedTo };
      return updated;
    });
  };

  // Handle creating a new custom field during mapping
  const handleCreateField = async (
    name: string,
    type: CustomFieldType,
    columnIndex: number
  ) => {
    // Create the field in Firestore
    const newField = await firestoreCustomFieldsApi.create({
      name,
      key: generateFieldKey(name),
      type,
      required: false,
      order: fieldMappings.filter((f) => f.isCustomField).length,
      isActive: true,
    });

    // Refresh field mappings to include the new field
    const updatedFields = await getFieldMappingsWithCustomFields();
    setFieldMappings(updatedFields);

    // Auto-select the new field for this column
    handleMappingChange(columnIndex, `customFields.${newField.key}`);
  };

  // Handle creating all unmapped columns as new custom fields
  const handleCreateAllFields = async () => {
    const unmappedIndices = mappings
      .map((m, i) => (m.mappedTo === null ? i : -1))
      .filter((i) => i !== -1);

    if (unmappedIndices.length === 0) return;

    const currentCustomFieldCount = fieldMappings.filter((f) => f.isCustomField).length;
    const existingKeys = new Set(
      fieldMappings.filter((f) => f.isCustomField).map((f) => f.key.replace("customFields.", ""))
    );

    let createdCount = 0;
    for (const columnIndex of unmappedIndices) {
      const name = mappings[columnIndex].csvColumn;
      const key = generateFieldKey(name);

      // Skip creation if a field with this key already exists
      if (!existingKeys.has(key)) {
        await firestoreCustomFieldsApi.create({
          name,
          key,
          type: "text",
          required: false,
          order: currentCustomFieldCount + createdCount,
          isActive: true,
        });
        createdCount++;
        existingKeys.add(key);
      }
    }

    // Refresh field mappings to include all new fields
    const updatedFields = await getFieldMappingsWithCustomFields();
    setFieldMappings(updatedFields);

    // Auto-map each previously unmapped column to its new/existing custom field
    setMappings((prev) => {
      const updated = [...prev];
      for (const columnIndex of unmappedIndices) {
        const key = generateFieldKey(prev[columnIndex].csvColumn);
        updated[columnIndex] = { ...updated[columnIndex], mappedTo: `customFields.${key}` };
      }
      return updated;
    });
  };

  // Validate and proceed to preview
  const handleProceedToPreview = async () => {
    if (!parsedCSV) return;

    setError(null);
    setLoading(true);

    try {
      const validation = await validateCSVData(parsedCSV, mappings, config);
      setValidRows(validation.validRows);
      setInvalidRows(validation.invalidRows);
      setDuplicatesInCSV(validation.duplicatesInCSV);
      setExistingEmails(validation.existingEmails);
      setStep("preview");
    } catch (err: any) {
      setError(err.message || "Failed to validate CSV data");
    } finally {
      setLoading(false);
    }
  };

  // Start import
  const handleStartImport = async () => {
    if (validRows.length === 0) return;

    setError(null);
    setLoading(true);
    setProgress({ ...INITIAL_IMPORT_PROGRESS, status: "importing" });

    try {
      const importResult = await importLeads(
        validRows,
        mappings,
        config,
        userId,
        (p) => setProgress(p),
        selectedListId || undefined,
        lists.find((l) => l.id === selectedListId)?.name // Lists→Tags: mirror as a tag
      );
      setResult(importResult);
      setStep("results");
      if (importResult.created > 0 || importResult.updated > 0) {
        onSuccess();
      }
    } catch (err: any) {
      setError(err.message || "Import failed");
    } finally {
      setLoading(false);
    }
  };

  // Download template
  const handleDownloadTemplate = async () => {
    const fields = await getFieldMappingsWithCustomFields();
    const csv = generateTemplate(fields);
    downloadFile(csv, "leads-import-template.csv", "text/csv");
  };

  // Close handler
  const handleClose = () => {
    resetState();
    onClose();
  };

  if (!isOpen) return null;

  // Check required fields are mapped
  const requiredMapped = fieldMappings
    .filter((f) => f.required)
    .every((f) => mappings.some((m) => m.mappedTo === f.key));

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl max-w-3xl w-full max-h-[90vh] overflow-hidden shadow-xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-5 h-5 text-brand-primary" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Import Leads from CSV
            </h2>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Steps indicator */}
        <div className="px-4 py-3 bg-gray-50 dark:bg-dark-bg border-b border-gray-200 dark:border-dark-border">
          <div className="flex items-center justify-between max-w-md mx-auto">
            {["Upload", "Map Columns", "Preview", "Results"].map(
              (label, index) => {
                const stepIndex = ["upload", "mapping", "preview", "results"].indexOf(
                  step
                );
                const isActive = index === stepIndex;
                const isComplete = index < stepIndex;

                return (
                  <div key={label} className="flex items-center">
                    <div
                      className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium
                        ${isActive
                          ? "bg-brand-primary text-white"
                          : isComplete
                          ? "bg-green-500 text-white"
                          : "bg-gray-200 dark:bg-dark-border text-gray-500 dark:text-gray-400"
                        }`}
                    >
                      {isComplete ? "✓" : index + 1}
                    </div>
                    <span
                      className={`ml-2 text-sm ${
                        isActive
                          ? "text-gray-900 dark:text-white font-medium"
                          : "text-gray-500 dark:text-gray-400"
                      }`}
                    >
                      {label}
                    </span>
                    {index < 3 && (
                      <div className="w-8 h-px bg-gray-300 dark:bg-dark-border mx-2" />
                    )}
                  </div>
                );
              }
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Error message */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Upload */}
          {step === "upload" && (
            <div className="space-y-4">
              {/* Drop zone */}
              <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 dark:border-dark-border rounded-lg p-8
                  hover:border-brand-primary hover:bg-brand-primary/5 transition-colors cursor-pointer"
              >
                <div className="text-center">
                  <Upload className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                  <p className="text-gray-700 dark:text-gray-300 mb-1">
                    Drop your CSV file here or click to browse
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Supports .csv files
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {/* Download template */}
              <div className="flex justify-center">
                <button
                  onClick={handleDownloadTemplate}
                  className="text-sm text-brand-primary hover:underline flex items-center gap-1"
                >
                  <Download className="w-4 h-4" />
                  Download CSV Template
                </button>
              </div>

              {/* Instructions */}
              <div className="bg-gray-50 dark:bg-dark-bg rounded-lg p-4 text-sm text-gray-600 dark:text-gray-400">
                <h4 className="font-medium text-gray-900 dark:text-white mb-2">
                  CSV Requirements:
                </h4>
                <ul className="list-disc list-inside space-y-1">
                  <li>First row must contain column headers</li>
                  <li>Required columns: First Name, Email</li>
                  <li>Optional: Last Name, Phone, Source, Tags, etc.</li>
                  <li>Tags can be separated by semicolons</li>
                  <li className="text-amber-600 dark:text-amber-400">Maximum file size: 50 MB</li>
                  <li className="text-amber-600 dark:text-amber-400">Maximum rows: 10,000</li>
                </ul>
              </div>
            </div>
          )}

          {/* Step 2: Mapping */}
          {step === "mapping" && parsedCSV && (
            <div className="space-y-4">
              {/* List selection */}
              {lists.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-4 h-4" />
                      Import to List
                    </div>
                  </label>
                  <select
                    value={selectedListId}
                    onChange={(e) => setSelectedListId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                      bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                      focus:outline-none focus:ring-2 focus:ring-brand-primary/50"
                  >
                    <option value="">No list (unassigned)</option>
                    {lists.map((list) => (
                      <option key={list.id} value={list.id}>
                        {list.name} {list.isDefault ? "(Default)" : ""}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    All imported leads will be added to this list
                  </p>
                </div>
              )}

              {/* Import mode */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Import Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      value: "create",
                      label: "Create Only",
                      desc: "Skip if match exists",
                    },
                    {
                      value: "update",
                      label: "Update Only",
                      desc: "Only update existing leads",
                    },
                    {
                      value: "upsert",
                      label: "Create & Update",
                      desc: "Create new, update existing",
                    },
                  ].map((mode) => (
                    <button
                      key={mode.value}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          mode: mode.value as any,
                        }))
                      }
                      className={`p-3 rounded-lg border text-left transition-colors
                        ${config.mode === mode.value
                          ? "border-brand-primary bg-brand-primary/5"
                          : "border-gray-200 dark:border-dark-border hover:border-gray-300"
                        }`}
                    >
                      <p className="font-medium text-gray-900 dark:text-white text-sm">
                        {mode.label}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {mode.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Match field selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Match Leads By
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      value: "email",
                      label: "Email",
                      desc: "Match by email address",
                    },
                    {
                      value: "phone",
                      label: "Phone",
                      desc: "Match by phone number",
                    },
                    {
                      value: "both",
                      label: "Email or Phone",
                      desc: "Match by email first, then phone",
                    },
                  ].map((field) => (
                    <button
                      key={field.value}
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          matchField: field.value as any,
                        }))
                      }
                      className={`p-3 rounded-lg border text-left transition-colors
                        ${config.matchField === field.value
                          ? "border-brand-primary bg-brand-primary/5"
                          : "border-gray-200 dark:border-dark-border hover:border-gray-300"
                        }`}
                    >
                      <p className="font-medium text-gray-900 dark:text-white text-sm">
                        {field.label}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {field.desc}
                      </p>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Used to detect duplicates and match existing leads for updates
                </p>
              </div>

              {/* Column mapping */}
              <div>
                <h4 className="font-medium text-gray-900 dark:text-white mb-2">
                  Map CSV Columns to Lead Fields
                </h4>
                <CSVColumnMapper
                  mappings={mappings}
                  fieldMappings={fieldMappings}
                  onMappingChange={handleMappingChange}
                  onCreateField={handleCreateField}
                  onCreateAllFields={handleCreateAllFields}
                  previewData={parsedCSV.rows.slice(0, 1)}
                />
              </div>

              {/* Row count */}
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Found {parsedCSV.rowCount} rows to import
              </p>
            </div>
          )}

          {/* Step 3: Preview */}
          {step === "preview" && (
            <div className="space-y-4">
              <CSVPreviewTable
                validRows={validRows}
                invalidRows={invalidRows}
                mappings={mappings}
                duplicatesInCSV={duplicatesInCSV}
                existingEmails={existingEmails}
              />

              {/* Progress during import */}
              {progress.status === "importing" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">
                      Importing...
                    </span>
                    <span className="text-gray-900 dark:text-white">
                      {progress.processed} / {progress.total}
                    </span>
                  </div>
                  <div className="h-2 bg-gray-200 dark:bg-dark-border rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-primary transition-all duration-300"
                      style={{
                        width: `${(progress.processed / progress.total) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Results */}
          {step === "results" && result && (
            <CSVImportResults
              result={result}
              originalHeaders={parsedCSV?.headers || []}
              onClose={handleClose}
              onStartNew={resetState}
            />
          )}
        </div>

        {/* Footer */}
        {step !== "results" && (
          <div className="flex justify-between items-center p-4 border-t border-gray-200 dark:border-dark-border">
            <button
              onClick={step === "upload" ? handleClose : () => setStep(step === "mapping" ? "upload" : "mapping")}
              disabled={loading}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bg
                rounded-lg transition-colors flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              {step === "upload" ? "Cancel" : "Back"}
            </button>

            {step === "mapping" && (
              <button
                onClick={handleProceedToPreview}
                disabled={!requiredMapped || loading}
                className="px-4 py-2 bg-brand-primary text-white rounded-lg
                  hover:bg-opacity-90 disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Preview
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}

            {step === "preview" && (
              <button
                onClick={handleStartImport}
                disabled={validRows.length === 0 || loading}
                className="px-4 py-2 bg-brand-primary text-white rounded-lg
                  hover:bg-opacity-90 disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    Import {validRows.length} Leads
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
