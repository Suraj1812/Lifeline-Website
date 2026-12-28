import { useState, useRef } from "react";
import type { DragEvent } from "react";
import { Upload, X, File } from "lucide-react";

interface UploadedFile {
  file: File;
  preview?: string;
}

interface FileUploadFieldProps {
  value: UploadedFile[];
  onChange: (files: UploadedFile[]) => void;
  maxFiles?: number;
  maxFileSize?: number;
  allowedMimeTypes?: string[];
  disabled?: boolean;
}

export default function FileUploadField({
  value = [],
  onChange,
  maxFiles = 1,
  maxFileSize = 10 * 1024 * 1024,
  allowedMimeTypes,
  disabled,
}: FileUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    setError(null);

    const newFiles: UploadedFile[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];

      if (value.length + newFiles.length >= maxFiles) {
        setError(`Maximum ${maxFiles} file(s) allowed`);
        break;
      }

      if (file.size > maxFileSize) {
        setError(`File "${file.name}" exceeds ${(maxFileSize / (1024 * 1024)).toFixed(0)}MB limit`);
        continue;
      }

      if (allowedMimeTypes && allowedMimeTypes.length > 0 && !allowedMimeTypes.includes(file.type)) {
        setError(`File type "${file.type}" is not allowed`);
        continue;
      }

      newFiles.push({ file });
    }

    if (newFiles.length > 0) {
      onChange([...value, ...newFiles]);
    }
  };

  const removeFile = (index: number) => {
    onChange(value.filter((_, i) => i !== index));
    setError(null);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (!disabled) handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="space-y-2">
      {/* Drop zone */}
      {value.length < maxFiles && (
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => !disabled && inputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
            ${dragOver ? 'border-brand-primary bg-brand-primary/5' : 'border-gray-300 dark:border-dark-border hover:border-gray-400'}
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Drop files here or <span className="text-brand-primary font-medium">browse</span>
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Max {(maxFileSize / (1024 * 1024)).toFixed(0)}MB
            {allowedMimeTypes && ` • ${allowedMimeTypes.join(', ')}`}
          </p>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple={maxFiles > 1}
        accept={allowedMimeTypes?.join(',')}
        onChange={e => handleFiles(e.target.files)}
        disabled={disabled}
      />

      {/* File list */}
      {value.length > 0 && (
        <div className="space-y-2">
          {value.map((item, index) => (
            <div key={index} className="flex items-center gap-3 px-3 py-2 bg-gray-50 dark:bg-dark-bg rounded-lg">
              <File className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <span className="text-sm text-gray-700 dark:text-gray-300 flex-1 truncate">{item.file.name}</span>
              <span className="text-xs text-gray-400">{(item.file.size / 1024).toFixed(0)} KB</span>
              {!disabled && (
                <button type="button" onClick={() => removeFile(index)} className="p-1 text-gray-400 hover:text-red-500">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}
