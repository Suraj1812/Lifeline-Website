import React, { useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Upload, FileText, AlertCircle, Check, Download, Loader, ChevronDown, AlertTriangle } from "lucide-react";
import { productsApi, Product } from "../../services/api";

// Types for column mapping feature
type ProductField = "name" | "description" | "price" | "category" | "stockQuantity" | "barcode" | "sku" | "images" | "lowStockThreshold" | "skip";
type ConfidenceLevel = "high" | "medium" | "low" | "none";

interface FieldConfig {
    key: ProductField;
    label: string;
    required: boolean;
    aliases: string[];
    description: string;
}

interface ColumnMapping {
    csvColumnIndex: number;
    csvColumnName: string;
    mappedTo: ProductField;
    confidence: ConfidenceLevel;
    sampleValues: string[];
}

// Product field configurations with expanded aliases
const PRODUCT_FIELDS: FieldConfig[] = [
    {
        key: "name",
        label: "Name",
        required: true,
        aliases: ["name", "product name", "title", "product title", "item name", "item", "product"],
        description: "Product name (required)"
    },
    {
        key: "price",
        label: "Price",
        required: true,
        aliases: ["price", "cost", "unit price", "sale price", "selling price", "amount", "rate", "unit cost"],
        description: "Product price (required)"
    },
    {
        key: "description",
        label: "Description",
        required: false,
        aliases: ["description", "desc", "details", "product description", "about", "info", "summary"],
        description: "Product description"
    },
    {
        key: "category",
        label: "Category",
        required: false,
        aliases: ["category", "cat", "type", "product type", "group", "classification", "department"],
        description: "Product category"
    },
    {
        key: "stockQuantity",
        label: "Stock Quantity",
        required: false,
        aliases: ["stock", "quantity", "stockquantity", "stock quantity", "qty", "inventory", "on hand", "units", "count", "available"],
        description: "Available stock quantity"
    },
    {
        key: "barcode",
        label: "Barcode",
        required: false,
        aliases: ["barcode", "upc", "ean", "gtin", "bar code", "upc code", "ean code"],
        description: "Product barcode/UPC"
    },
    {
        key: "sku",
        label: "SKU",
        required: false,
        aliases: ["sku", "product code", "item code", "article number", "part number", "item number", "product id"],
        description: "Stock keeping unit"
    },
    {
        key: "images",
        label: "Images",
        required: false,
        aliases: ["image", "images", "image url", "photo", "picture", "image urls", "img", "photos", "pictures"],
        description: "Image URLs (semicolon-separated)"
    },
    {
        key: "lowStockThreshold",
        label: "Low Stock Threshold",
        required: false,
        aliases: ["threshold", "low stock", "low stock threshold", "reorder point", "min stock", "minimum stock", "reorder level"],
        description: "Low stock alert threshold"
    }
];

interface CSVImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    onImportComplete: () => void;
}

interface ParsedProduct {
    name: string;
    description: string;
    price: number;
    category: string;
    stockQuantity: number;
    lowStockThreshold: number;
    barcode: string;
    sku: string;
    images: string[];
    isActive: boolean;
    isFeatured: boolean;
}

interface ParseError {
    row: number;
    error: string;
}

export default function CSVImportModal({ isOpen, onClose, onImportComplete }: CSVImportModalProps) {
    const [file, setFile] = useState<File | null>(null);
    const [parsedProducts, setParsedProducts] = useState<ParsedProduct[]>([]);
    const [parseErrors, setParseErrors] = useState<ParseError[]>([]);
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState<{ imported: number; errors: ParseError[] } | null>(null);
    const [step, setStep] = useState<"upload" | "mapping" | "preview" | "result">("upload");

    // New state for column mapping
    const [rawCsvData, setRawCsvData] = useState<{ headers: string[]; rows: string[][] } | null>(null);
    const [columnMappings, setColumnMappings] = useState<ColumnMapping[]>([]);

    const generateBarcode = () => {
        return Math.floor(Math.random() * 9000000000000 + 1000000000000).toString();
    };

    const generateSKU = (category: string) => {
        const prefix = category ? category.substring(0, 3).toUpperCase() : "PRD";
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
        return `${prefix}-${random}`;
    };

    // Normalize header for comparison (lowercase, remove spaces/underscores/special chars)
    const normalizeHeader = (header: string): string => {
        return header.toLowerCase().replace(/[_\-\s]+/g, " ").trim();
    };

    // Check if value looks like a price
    const looksLikePrice = (value: string): boolean => {
        const cleaned = value.replace(/[$,\s]/g, "");
        return /^\d+\.?\d*$/.test(cleaned) && parseFloat(cleaned) > 0;
    };

    // Check if value looks like a barcode (12-13 digits)
    const looksLikeBarcode = (value: string): boolean => {
        const cleaned = value.replace(/\s/g, "");
        return /^\d{12,13}$/.test(cleaned);
    };

    // Check if value looks like a number/quantity
    const looksLikeQuantity = (value: string): boolean => {
        return /^\d+$/.test(value.trim());
    };

    // Auto-detect column mappings based on header names and sample values
    const autoDetectMappings = useCallback((headers: string[], rows: string[][]): ColumnMapping[] => {
        const mappings: ColumnMapping[] = [];
        const usedFields = new Set<ProductField>();

        headers.forEach((header, index) => {
            const normalizedHeader = normalizeHeader(header);
            const sampleValues = rows.slice(0, 5).map(row => row[index] || "").filter(v => v.trim() !== "");

            let mappedTo: ProductField = "skip";
            let confidence: ConfidenceLevel = "none";

            // Try exact match first
            for (const field of PRODUCT_FIELDS) {
                if (usedFields.has(field.key)) continue;

                // Exact match with any alias
                if (field.aliases.some(alias => normalizeHeader(alias) === normalizedHeader)) {
                    mappedTo = field.key;
                    confidence = "high";
                    usedFields.add(field.key);
                    break;
                }
            }

            // Try partial match if no exact match found
            if (mappedTo === "skip") {
                for (const field of PRODUCT_FIELDS) {
                    if (usedFields.has(field.key)) continue;

                    // Partial match - header contains alias or alias contains header
                    if (field.aliases.some(alias =>
                        normalizedHeader.includes(normalizeHeader(alias)) ||
                        normalizeHeader(alias).includes(normalizedHeader)
                    )) {
                        mappedTo = field.key;
                        confidence = "medium";
                        usedFields.add(field.key);
                        break;
                    }
                }
            }

            // Try value heuristics for low confidence if still no match
            if (mappedTo === "skip" && sampleValues.length > 0) {
                // Check if most values look like prices
                if (!usedFields.has("price") && sampleValues.filter(looksLikePrice).length >= sampleValues.length * 0.6) {
                    mappedTo = "price";
                    confidence = "low";
                    usedFields.add("price");
                }
                // Check if most values look like barcodes
                else if (!usedFields.has("barcode") && sampleValues.filter(looksLikeBarcode).length >= sampleValues.length * 0.6) {
                    mappedTo = "barcode";
                    confidence = "low";
                    usedFields.add("barcode");
                }
                // Check if most values look like quantities (only integers)
                else if (!usedFields.has("stockQuantity") && sampleValues.filter(looksLikeQuantity).length >= sampleValues.length * 0.6) {
                    mappedTo = "stockQuantity";
                    confidence = "low";
                    usedFields.add("stockQuantity");
                }
            }

            mappings.push({
                csvColumnIndex: index,
                csvColumnName: header || `Column ${index + 1}`,
                mappedTo,
                confidence,
                sampleValues
            });
        });

        return mappings;
    }, []);

    // Parse CSV line handling quoted values
    const parseCSVLine = (line: string): string[] => {
        const values: string[] = [];
        let current = "";
        let inQuotes = false;

        for (const char of line) {
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === "," && !inQuotes) {
                values.push(current.trim());
                current = "";
            } else {
                current += char;
            }
        }
        values.push(current.trim());
        return values;
    };

    // Phase 1: Raw CSV parsing (extracts headers and rows)
    const parseCSVRaw = useCallback((text: string): { headers: string[]; rows: string[][] } | null => {
        // Handle Windows line endings
        const normalizedText = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        const lines = normalizedText.trim().split("\n");

        if (lines.length < 1) {
            setParseErrors([{ row: 0, error: "CSV file is empty" }]);
            return null;
        }

        const headerLine = lines[0];
        let headers = parseCSVLine(headerLine).map(h => h.replace(/"/g, "").trim());

        // Generate column names if no header row detected (all numeric values in first row)
        const firstRowAllNumeric = headers.every(h => /^[\d.,\-$]+$/.test(h) || h === "");
        if (firstRowAllNumeric && lines.length > 1) {
            // Treat first row as data, generate column names
            const dataRows = lines.map(line => parseCSVLine(line).map(v => v.replace(/"/g, "").trim()));
            const colCount = Math.max(...dataRows.map(r => r.length));
            headers = Array.from({ length: colCount }, (_, i) => `Column ${i + 1}`);
            return { headers, rows: dataRows };
        }

        // Parse data rows
        const rows: string[][] = [];
        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;
            const values = parseCSVLine(line).map(v => v.replace(/"/g, "").trim());
            rows.push(values);
        }

        return { headers, rows };
    }, []);

    // Phase 2: Transform with mappings (creates ParsedProduct objects)
    const transformWithMappings = useCallback((data: { headers: string[]; rows: string[][] }, mappings: ColumnMapping[]): void => {
        const products: ParsedProduct[] = [];
        const errors: ParseError[] = [];

        // Find mapped column indexes
        const getColumnIndex = (field: ProductField): number => {
            const mapping = mappings.find(m => m.mappedTo === field);
            return mapping ? mapping.csvColumnIndex : -1;
        };

        const nameIdx = getColumnIndex("name");
        const priceIdx = getColumnIndex("price");
        const descIdx = getColumnIndex("description");
        const categoryIdx = getColumnIndex("category");
        const stockIdx = getColumnIndex("stockQuantity");
        const barcodeIdx = getColumnIndex("barcode");
        const skuIdx = getColumnIndex("sku");
        const imageIdx = getColumnIndex("images");
        const thresholdIdx = getColumnIndex("lowStockThreshold");

        if (nameIdx === -1 || priceIdx === -1) {
            setParseErrors([{ row: 0, error: "Required fields 'name' and 'price' must be mapped" }]);
            return;
        }

        for (let i = 0; i < data.rows.length; i++) {
            const values = data.rows[i];
            const rowNum = i + 2; // +2 because of 0-index and header row

            try {
                const name = values[nameIdx]?.trim();
                const priceStr = values[priceIdx] || "0";
                const price = parseFloat(priceStr.replace(/[$,]/g, ""));

                if (!name) {
                    errors.push({ row: rowNum, error: "Missing product name" });
                    continue;
                }

                if (isNaN(price) || price <= 0) {
                    errors.push({ row: rowNum, error: `Invalid price for "${name}"` });
                    continue;
                }

                const category = categoryIdx >= 0 ? values[categoryIdx]?.trim() || "General" : "General";

                const product: ParsedProduct = {
                    name,
                    description: descIdx >= 0 ? values[descIdx]?.trim() || "" : "",
                    price,
                    category,
                    stockQuantity: stockIdx >= 0 ? parseInt(values[stockIdx]) || 0 : 0,
                    lowStockThreshold: thresholdIdx >= 0 ? parseInt(values[thresholdIdx]) || 10 : 10,
                    barcode: barcodeIdx >= 0 && values[barcodeIdx] ? values[barcodeIdx].trim() : generateBarcode(),
                    sku: skuIdx >= 0 && values[skuIdx] ? values[skuIdx].trim() : generateSKU(category),
                    images: imageIdx >= 0 && values[imageIdx] ? values[imageIdx].split(";").map(s => s.trim()).filter(Boolean) : [],
                    isActive: true,
                    isFeatured: false,
                };

                products.push(product);
            } catch (err) {
                errors.push({ row: rowNum, error: "Failed to parse row" });
            }
        }

        setParsedProducts(products);
        setParseErrors(errors);
    }, []);

    // Legacy parseCSV kept for reference but no longer used
    const parseCSV = useCallback((text: string) => {
        const lines = text.trim().split("\n");
        if (lines.length < 2) {
            setParseErrors([{ row: 0, error: "CSV must have a header row and at least one data row" }]);
            return;
        }

        const headerLine = lines[0].toLowerCase();
        const headers = headerLine.split(",").map((h) => h.trim().replace(/"/g, ""));

        // Find column indexes
        const nameIdx = headers.findIndex((h) => h === "name" || h === "product name" || h === "title");
        const descIdx = headers.findIndex((h) => h === "description" || h === "desc");
        const priceIdx = headers.findIndex((h) => h === "price" || h === "cost");
        const categoryIdx = headers.findIndex((h) => h === "category" || h === "cat" || h === "type");
        const stockIdx = headers.findIndex((h) => h === "stock" || h === "quantity" || h === "stockquantity" || h === "stock quantity");
        const barcodeIdx = headers.findIndex((h) => h === "barcode" || h === "upc" || h === "ean");
        const skuIdx = headers.findIndex((h) => h === "sku" || h === "product code");
        const imageIdx = headers.findIndex((h) => h === "image" || h === "images" || h === "image url");
        const thresholdIdx = headers.findIndex((h) => h.includes("threshold") || h === "low stock");

        if (nameIdx === -1 || priceIdx === -1) {
            setParseErrors([{ row: 0, error: "CSV must have 'name' and 'price' columns" }]);
            return;
        }

        const products: ParsedProduct[] = [];
        const errors: ParseError[] = [];

        for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            // Parse CSV line (handling quoted values with commas)
            const values: string[] = [];
            let current = "";
            let inQuotes = false;

            for (const char of line) {
                if (char === '"') {
                    inQuotes = !inQuotes;
                } else if (char === "," && !inQuotes) {
                    values.push(current.trim());
                    current = "";
                } else {
                    current += char;
                }
            }
            values.push(current.trim());

            try {
                const name = values[nameIdx]?.replace(/"/g, "").trim();
                const price = parseFloat(values[priceIdx]?.replace(/[$",]/g, "") || "0");

                if (!name) {
                    errors.push({ row: i + 1, error: "Missing product name" });
                    continue;
                }

                if (isNaN(price) || price <= 0) {
                    errors.push({ row: i + 1, error: `Invalid price for "${name}"` });
                    continue;
                }

                const category = categoryIdx >= 0 ? values[categoryIdx]?.replace(/"/g, "").trim() || "General" : "General";

                const product: ParsedProduct = {
                    name,
                    description: descIdx >= 0 ? values[descIdx]?.replace(/"/g, "").trim() || "" : "",
                    price,
                    category,
                    stockQuantity: stockIdx >= 0 ? parseInt(values[stockIdx]) || 0 : 0,
                    lowStockThreshold: thresholdIdx >= 0 ? parseInt(values[thresholdIdx]) || 10 : 10,
                    barcode: barcodeIdx >= 0 && values[barcodeIdx] ? values[barcodeIdx].replace(/"/g, "").trim() : generateBarcode(),
                    sku: skuIdx >= 0 && values[skuIdx] ? values[skuIdx].replace(/"/g, "").trim() : generateSKU(category),
                    images: imageIdx >= 0 && values[imageIdx] ? values[imageIdx].replace(/"/g, "").split(";").map((s) => s.trim()).filter(Boolean) : [],
                    isActive: true,
                    isFeatured: false,
                };

                products.push(product);
            } catch (err) {
                errors.push({ row: i + 1, error: "Failed to parse row" });
            }
        }

        setParsedProducts(products);
        setParseErrors(errors);
        if (products.length > 0) {
            setStep("preview");
        }
    }, []);

    // Process uploaded file: parse raw CSV, auto-detect mappings, go to mapping step
    const processFile = useCallback((text: string) => {
        const data = parseCSVRaw(text);
        if (data && data.rows.length > 0) {
            setRawCsvData(data);
            const mappings = autoDetectMappings(data.headers, data.rows);
            setColumnMappings(mappings);
            setParseErrors([]);
            setStep("mapping");
        } else if (data && data.rows.length === 0) {
            setParseErrors([{ row: 0, error: "CSV file has no data rows" }]);
        }
    }, [parseCSVRaw, autoDetectMappings]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            setFile(selectedFile);
            const reader = new FileReader();
            reader.onload = (event) => {
                const text = event.target?.result as string;
                processFile(text);
            };
            reader.readAsText(selectedFile);
        }
    };

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile && droppedFile.name.endsWith(".csv")) {
            setFile(droppedFile);
            const reader = new FileReader();
            reader.onload = (event) => {
                const text = event.target?.result as string;
                processFile(text);
            };
            reader.readAsText(droppedFile);
        }
    }, [processFile]);

    const handleImport = async () => {
        setImporting(true);
        try {
            const result = await productsApi.bulkImport(parsedProducts);
            setImportResult(result);
            setStep("result");
            if (result.imported > 0) {
                onImportComplete();
            }
        } catch (err: any) {
            setImportResult({ imported: 0, errors: [{ row: 0, error: err.message || "Import failed" }] });
            setStep("result");
        } finally {
            setImporting(false);
        }
    };

    const handleClose = () => {
        setFile(null);
        setParsedProducts([]);
        setParseErrors([]);
        setImportResult(null);
        setRawCsvData(null);
        setColumnMappings([]);
        setStep("upload");
        onClose();
    };

    // Handle mapping change from dropdown
    const handleMappingChange = (columnIndex: number, newField: ProductField) => {
        setColumnMappings(prev => {
            const updated = [...prev];
            // If another column is already mapped to this field (except 'skip'), set it to skip
            if (newField !== "skip") {
                updated.forEach((mapping, idx) => {
                    if (idx !== columnIndex && mapping.mappedTo === newField) {
                        updated[idx] = { ...mapping, mappedTo: "skip", confidence: "none" };
                    }
                });
            }
            // Update the target column
            updated[columnIndex] = { ...updated[columnIndex], mappedTo: newField, confidence: newField === "skip" ? "none" : "high" };
            return updated;
        });
    };

    // Continue from mapping to preview
    const handleContinueFromMapping = () => {
        if (rawCsvData) {
            transformWithMappings(rawCsvData, columnMappings);
            setStep("preview");
        }
    };

    // Validation: check if required fields are mapped
    const mappingValidation = useMemo(() => {
        const requiredFields = PRODUCT_FIELDS.filter(f => f.required);
        const mappedRequired = requiredFields.filter(f => columnMappings.some(m => m.mappedTo === f.key));
        const unmappedRequired = requiredFields.filter(f => !columnMappings.some(m => m.mappedTo === f.key));
        const mappedOptional = PRODUCT_FIELDS.filter(f => !f.required && columnMappings.some(m => m.mappedTo === f.key));
        const skippedColumns = columnMappings.filter(m => m.mappedTo === "skip");
        const lowConfidenceMappings = columnMappings.filter(m => m.confidence === "low");

        const isValid = unmappedRequired.length === 0;

        // Check for duplicate mappings
        const mappedFields = columnMappings.filter(m => m.mappedTo !== "skip").map(m => m.mappedTo);
        const hasDuplicates = new Set(mappedFields).size !== mappedFields.length;

        return {
            isValid: isValid && !hasDuplicates,
            mappedRequired,
            unmappedRequired,
            mappedOptional,
            skippedColumns,
            lowConfidenceMappings,
            hasDuplicates
        };
    }, [columnMappings]);

    const downloadTemplate = () => {
        const csv = `name,description,price,category,stock,barcode,sku,image
"Example Product","A great product description",29.99,Supplements,100,1234567890123,SUP-0001,https://example.com/image.jpg
"Another Product","Another description",49.99,Equipment,50,,,`;
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "products_template.csv";
        a.click();
        URL.revokeObjectURL(url);
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
                onClick={handleClose}
            >
                <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-xl max-w-3xl w-full max-h-[85vh] overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-dark-border">
                        <div>
                            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Import Products from CSV</h2>
                            {/* Step indicator */}
                            {step !== "result" && (
                                <div className="flex items-center gap-2 mt-1">
                                    <span className={`text-xs ${step === "upload" ? "text-brand-primary font-medium" : "text-gray-400"}`}>
                                        1. Upload
                                    </span>
                                    <span className="text-gray-300">→</span>
                                    <span className={`text-xs ${step === "mapping" ? "text-brand-primary font-medium" : "text-gray-400"}`}>
                                        2. Map Columns
                                    </span>
                                    <span className="text-gray-300">→</span>
                                    <span className={`text-xs ${step === "preview" ? "text-brand-primary font-medium" : "text-gray-400"}`}>
                                        3. Preview
                                    </span>
                                </div>
                            )}
                            {step === "result" && (
                                <p className="text-sm text-gray-500 dark:text-gray-400">
                                    Import complete
                                </p>
                            )}
                        </div>
                        <button onClick={handleClose} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg">
                            <X className="w-5 h-5 text-gray-500" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="p-6 overflow-y-auto max-h-[60vh]">
                        {step === "upload" && (
                            <div className="space-y-6">
                                {/* Drop Zone */}
                                <div
                                    onDrop={handleDrop}
                                    onDragOver={(e) => e.preventDefault()}
                                    className="border-2 border-dashed border-gray-300 dark:border-dark-border rounded-xl p-8 text-center hover:border-brand-primary transition-colors"
                                >
                                    <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                                    <p className="text-gray-600 dark:text-gray-400 mb-2">
                                        Drag and drop your CSV file here, or
                                    </p>
                                    <label className="inline-block px-4 py-2 bg-brand-primary text-white rounded-lg cursor-pointer hover:bg-opacity-90">
                                        Browse Files
                                        <input
                                            type="file"
                                            accept=".csv"
                                            onChange={handleFileChange}
                                            className="hidden"
                                        />
                                    </label>
                                </div>

                                {/* Template Download */}
                                <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <FileText className="w-5 h-5 text-brand-primary" />
                                        <div>
                                            <p className="font-medium text-gray-900 dark:text-white">Need a template?</p>
                                            <p className="text-sm text-gray-500 dark:text-gray-400">
                                                Download our CSV template with example data
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={downloadTemplate}
                                        className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bg"
                                    >
                                        <Download className="w-4 h-4" />
                                        Download
                                    </button>
                                </div>

                                {/* Column Info */}
                                <div className="text-sm text-gray-500 dark:text-gray-400">
                                    <p className="font-medium text-gray-700 dark:text-gray-300 mb-2">Required columns:</p>
                                    <ul className="list-disc list-inside space-y-1">
                                        <li><code className="bg-gray-100 dark:bg-dark-bgTertiary px-1 rounded">name</code> - Product name</li>
                                        <li><code className="bg-gray-100 dark:bg-dark-bgTertiary px-1 rounded">price</code> - Price (number)</li>
                                    </ul>
                                    <p className="font-medium text-gray-700 dark:text-gray-300 mt-4 mb-2">Optional columns:</p>
                                    <ul className="list-disc list-inside space-y-1">
                                        <li><code className="bg-gray-100 dark:bg-dark-bgTertiary px-1 rounded">description</code>, <code className="bg-gray-100 dark:bg-dark-bgTertiary px-1 rounded">category</code>, <code className="bg-gray-100 dark:bg-dark-bgTertiary px-1 rounded">stock</code>, <code className="bg-gray-100 dark:bg-dark-bgTertiary px-1 rounded">barcode</code>, <code className="bg-gray-100 dark:bg-dark-bgTertiary px-1 rounded">sku</code>, <code className="bg-gray-100 dark:bg-dark-bgTertiary px-1 rounded">image</code></li>
                                    </ul>
                                </div>

                                {parseErrors.length > 0 && (
                                    <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                                        <p className="font-medium text-red-600 dark:text-red-400 mb-2">Errors found:</p>
                                        <ul className="text-sm text-red-600 dark:text-red-400 space-y-1">
                                            {parseErrors.map((err, idx) => (
                                                <li key={idx}>Row {err.row}: {err.error}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === "mapping" && (
                            <div className="space-y-4">
                                {/* Status Summary */}
                                <div className="flex flex-wrap items-center gap-4 p-3 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg text-sm">
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                        <span className="text-gray-600 dark:text-gray-400">
                                            {mappingValidation.mappedRequired.length} required mapped
                                        </span>
                                    </span>
                                    {mappingValidation.unmappedRequired.length > 0 && (
                                        <span className="flex items-center gap-1.5">
                                            <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                            <span className="text-red-600 dark:text-red-400">
                                                {mappingValidation.unmappedRequired.length} required unmapped
                                            </span>
                                        </span>
                                    )}
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                        <span className="text-gray-600 dark:text-gray-400">
                                            {mappingValidation.mappedOptional.length} optional mapped
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-gray-400"></span>
                                        <span className="text-gray-600 dark:text-gray-400">
                                            {mappingValidation.skippedColumns.length} skipped
                                        </span>
                                    </span>
                                </div>

                                {/* Validation Messages */}
                                {!mappingValidation.isValid && (
                                    <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                                        <div className="flex items-start gap-2">
                                            <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                                            <div className="text-sm text-red-600 dark:text-red-400">
                                                {mappingValidation.unmappedRequired.length > 0 && (
                                                    <p>
                                                        Required fields not mapped: {mappingValidation.unmappedRequired.map(f => f.label).join(", ")}
                                                    </p>
                                                )}
                                                {mappingValidation.hasDuplicates && (
                                                    <p>Duplicate field mappings detected. Each field can only be mapped once.</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {mappingValidation.lowConfidenceMappings.length > 0 && (
                                    <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                                        <div className="flex items-start gap-2">
                                            <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                                            <p className="text-sm text-amber-600 dark:text-amber-400">
                                                {mappingValidation.lowConfidenceMappings.length} column(s) have low-confidence mappings. Please verify.
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Column Mappings */}
                                <div className="space-y-2 max-h-[40vh] overflow-y-auto">
                                    {columnMappings.map((mapping, idx) => {
                                        const fieldConfig = PRODUCT_FIELDS.find(f => f.key === mapping.mappedTo);
                                        const isRequired = fieldConfig?.required;
                                        const isMapped = mapping.mappedTo !== "skip";

                                        // Status styling
                                        let borderColor = "border-gray-200 dark:border-dark-border";
                                        let statusIcon = <span className="w-5 h-5 rounded-full bg-gray-200 dark:bg-dark-bg flex items-center justify-center text-gray-400 text-xs">○</span>;

                                        if (isMapped && isRequired) {
                                            borderColor = "border-green-300 dark:border-green-700";
                                            statusIcon = <span className="w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center"><Check className="w-3 h-3 text-green-600" /></span>;
                                        } else if (isMapped && !isRequired) {
                                            borderColor = "border-green-200 dark:border-green-800";
                                            statusIcon = <span className="w-5 h-5 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center"><Check className="w-3 h-3 text-green-600" /></span>;
                                        }

                                        if (mapping.confidence === "low" && isMapped) {
                                            borderColor = "border-amber-300 dark:border-amber-700";
                                            statusIcon = <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center"><AlertTriangle className="w-3 h-3 text-amber-600" /></span>;
                                        }

                                        return (
                                            <div
                                                key={idx}
                                                className={`p-3 border rounded-lg ${borderColor} bg-white dark:bg-dark-bg`}
                                            >
                                                <div className="flex items-center justify-between gap-4">
                                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                                        {statusIcon}
                                                        <div className="min-w-0 flex-1">
                                                            <p className="font-medium text-gray-900 dark:text-white truncate" title={mapping.csvColumnName}>
                                                                {mapping.csvColumnName.length > 30
                                                                    ? `${mapping.csvColumnName.substring(0, 30)}...`
                                                                    : mapping.csvColumnName
                                                                }
                                                            </p>
                                                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                                                Sample: {mapping.sampleValues.length > 0
                                                                    ? mapping.sampleValues.slice(0, 3).map(v => v || "(empty)").join(", ")
                                                                    : "(empty)"
                                                                }
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-gray-400">→</span>
                                                        <div className="relative">
                                                            <select
                                                                value={mapping.mappedTo}
                                                                onChange={(e) => handleMappingChange(idx, e.target.value as ProductField)}
                                                                className="appearance-none pl-3 pr-8 py-1.5 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgSecondary text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:border-transparent min-w-[140px]"
                                                            >
                                                                <option value="skip">Skip</option>
                                                                {PRODUCT_FIELDS.map(field => (
                                                                    <option key={field.key} value={field.key}>
                                                                        {field.label}{field.required ? " *" : ""}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Data preview info */}
                                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                                    {rawCsvData?.rows.length || 0} data rows found in file
                                </p>
                            </div>
                        )}

                        {step === "preview" && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <p className="text-gray-600 dark:text-gray-400">
                                        Found <span className="font-bold text-gray-900 dark:text-white">{parsedProducts.length}</span> products to import
                                        {parseErrors.length > 0 && (
                                            <span className="text-amber-600"> ({parseErrors.length} rows skipped due to errors)</span>
                                        )}
                                    </p>
                                    <button
                                        onClick={() => {
                                            setStep("upload");
                                            setRawCsvData(null);
                                            setColumnMappings([]);
                                            setFile(null);
                                            setParsedProducts([]);
                                            setParseErrors([]);
                                        }}
                                        className="text-sm text-brand-primary hover:underline"
                                    >
                                        Upload different file
                                    </button>
                                </div>

                                {/* Preview Table */}
                                <div className="border border-gray-200 dark:border-dark-border rounded-lg overflow-hidden">
                                    <div className="overflow-x-auto max-h-80">
                                        <table className="w-full text-sm">
                                            <thead className="bg-gray-50 dark:bg-dark-bgTertiary sticky top-0">
                                                <tr>
                                                    <th className="px-4 py-2 text-left font-semibold text-gray-600 dark:text-gray-400">Name</th>
                                                    <th className="px-4 py-2 text-left font-semibold text-gray-600 dark:text-gray-400">Category</th>
                                                    <th className="px-4 py-2 text-left font-semibold text-gray-600 dark:text-gray-400">Price</th>
                                                    <th className="px-4 py-2 text-left font-semibold text-gray-600 dark:text-gray-400">Stock</th>
                                                    <th className="px-4 py-2 text-left font-semibold text-gray-600 dark:text-gray-400">SKU</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-200 dark:divide-dark-border">
                                                {parsedProducts.slice(0, 50).map((product, idx) => (
                                                    <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-dark-bgTertiary">
                                                        <td className="px-4 py-2 text-gray-900 dark:text-white truncate max-w-[200px]">{product.name}</td>
                                                        <td className="px-4 py-2 text-gray-600 dark:text-gray-400">{product.category}</td>
                                                        <td className="px-4 py-2 text-gray-900 dark:text-white">${product.price.toFixed(2)}</td>
                                                        <td className="px-4 py-2 text-gray-600 dark:text-gray-400">{product.stockQuantity}</td>
                                                        <td className="px-4 py-2 text-gray-600 dark:text-gray-400 font-mono text-xs">{product.sku}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                    {parsedProducts.length > 50 && (
                                        <div className="px-4 py-2 bg-gray-50 dark:bg-dark-bgTertiary text-center text-sm text-gray-500">
                                            ... and {parsedProducts.length - 50} more products
                                        </div>
                                    )}
                                </div>

                                {parseErrors.length > 0 && (
                                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                                        <p className="font-medium text-amber-600 dark:text-amber-400 flex items-center gap-2">
                                            <AlertCircle className="w-4 h-4" />
                                            {parseErrors.length} rows were skipped
                                        </p>
                                        <ul className="text-sm text-amber-600 dark:text-amber-400 mt-2 space-y-1 max-h-24 overflow-y-auto">
                                            {parseErrors.map((err, idx) => (
                                                <li key={idx}>Row {err.row}: {err.error}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === "result" && importResult && (
                            <div className="text-center py-8">
                                {importResult.imported > 0 ? (
                                    <>
                                        <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Check className="w-8 h-8 text-green-600" />
                                        </div>
                                        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                                            Import Successful!
                                        </h3>
                                        <p className="text-gray-600 dark:text-gray-400">
                                            {importResult.imported} products have been imported.
                                        </p>
                                    </>
                                ) : (
                                    <>
                                        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <AlertCircle className="w-8 h-8 text-red-600" />
                                        </div>
                                        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                                            Import Failed
                                        </h3>
                                        <p className="text-gray-600 dark:text-gray-400">
                                            {importResult.errors[0]?.error || "An error occurred during import"}
                                        </p>
                                    </>
                                )}

                                {importResult.errors.length > 0 && importResult.imported > 0 && (
                                    <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-left">
                                        <p className="font-medium text-amber-600 dark:text-amber-400 mb-2">
                                            {importResult.errors.length} products failed to import:
                                        </p>
                                        <ul className="text-sm text-amber-600 dark:text-amber-400 space-y-1 max-h-24 overflow-y-auto">
                                            {importResult.errors.map((err, idx) => (
                                                <li key={idx}>Row {err.row}: {err.error}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bgTertiary">
                        <div>
                            {step === "mapping" && (
                                <button
                                    onClick={() => {
                                        setStep("upload");
                                        setRawCsvData(null);
                                        setColumnMappings([]);
                                        setFile(null);
                                    }}
                                    className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                                >
                                    ← Back
                                </button>
                            )}
                            {step === "preview" && (
                                <button
                                    onClick={() => setStep("mapping")}
                                    className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                                >
                                    ← Back to Mapping
                                </button>
                            )}
                        </div>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={handleClose}
                                className="px-4 py-2 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bg"
                            >
                                {step === "result" ? "Close" : "Cancel"}
                            </button>
                            {step === "mapping" && (
                                <button
                                    onClick={handleContinueFromMapping}
                                    disabled={!mappingValidation.isValid}
                                    className="flex items-center gap-2 px-6 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Continue →
                                </button>
                            )}
                            {step === "preview" && (
                                <button
                                    onClick={handleImport}
                                    disabled={importing || parsedProducts.length === 0}
                                    className="flex items-center gap-2 px-6 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 disabled:opacity-50"
                                >
                                    {importing ? (
                                        <>
                                            <Loader className="w-4 h-4 animate-spin" />
                                            Importing...
                                        </>
                                    ) : (
                                        <>
                                            <Upload className="w-4 h-4" />
                                            Import {parsedProducts.length} Products
                                        </>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}
