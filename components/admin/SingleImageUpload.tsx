import React, { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, X, Image as ImageIcon, AlertCircle, Loader, ChevronDown, ChevronUp, Link as LinkIcon } from "lucide-react";
import { uploadImage, deleteImage, UploadProgress } from "../../services/firebaseStorage";

interface SingleImageUploadProps {
  value: string | undefined;
  onChange: (url: string | undefined) => void;
  folder: string;
  label?: string;
  placeholder?: string;
  aspectRatio?: "square" | "video" | "auto";
  showUrlInput?: boolean;
  compact?: boolean;
  // The longest side, in pixels, an uploaded photo may have. A larger JPEG, PNG, WebP or GIF is
  // made smaller in the browser first. Not set: the file is uploaded as picked.
  maxDimension?: number;
  // The most bytes an uploaded photo may have. Used only together with maxDimension.
  maxBytes?: number;
}

const SHRINKABLE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
// A picked file above this is not opened in the browser at all.
const MAX_PICKED_BYTES = 25 * 1024 * 1024;
// The JPEG qualities that are tried in turn, best first, until the photo is light enough.
const JPEG_QUALITIES = [0.85, 0.75, 0.65, 0.55];
// When the lowest quality is still too heavy, the photo is drawn smaller: each round at 80% of
// the round before.
const SMALLER_STEP = 0.8;
const SMALLER_ROUNDS = 5;

// Makes a photo fit the limits before the upload. The longer side becomes at most maxDimension
// and the shape is kept. With maxBytes, the JPEG quality goes down step by step, and then the
// size, until the file is light enough. The result is a JPEG (of the first frame, for a GIF).
// A photo that is inside the limits comes back as it is. So does the picked file when anything
// goes wrong: the upload then goes on as it would without this step.
async function shrinkImage(file: File, maxDimension: number, maxBytes?: number): Promise<File> {
  if (!SHRINKABLE_TYPES.includes(file.type) || !(maxDimension > 0) || file.size > MAX_PICKED_BYTES) return file;
  const byteLimit = maxBytes && maxBytes > 0 ? maxBytes : Number.POSITIVE_INFINITY;

  let objectUrl = "";
  try {
    objectUrl = URL.createObjectURL(file);
    // An <img> turns a phone photo the right way up before it is drawn.
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not read the image"));
      element.src = objectUrl;
    });

    const longerSide = Math.max(image.naturalWidth, image.naturalHeight);
    if (!(longerSide > 0)) return file;
    if (longerSide <= maxDimension && file.size <= byteLimit) return file;

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return file;

    let side = Math.min(longerSide, maxDimension);
    let lightest: Blob | null = null;
    for (let round = 0; round <= SMALLER_ROUNDS; round += 1) {
      const scale = side / longerSide;
      // A new width also wipes the canvas, so every round starts clean.
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      // A JPEG cannot be see-through. Without this, the clear parts of a PNG turn black.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      // The first round tries every quality. After it, only the size goes down.
      const qualities = round === 0 ? JPEG_QUALITIES : JPEG_QUALITIES.slice(-1);
      for (const quality of qualities) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, "image/jpeg", quality);
        });
        if (!blob || blob.type !== "image/jpeg") return file;
        lightest = blob;
        if (blob.size <= byteLimit) break;
      }
      if (lightest && lightest.size <= byteLimit) break;
      side *= SMALLER_STEP;
    }
    if (!lightest) return file;

    const baseName = file.name.replace(/\.[^./\\]+$/, "") || "image";
    return new File([lightest], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export default function SingleImageUpload({
  value,
  onChange,
  folder,
  label,
  placeholder = "Drag and drop an image, or click to select",
  aspectRatio = "auto",
  showUrlInput = true,
  compact = false,
  maxDimension,
  maxBytes,
}: SingleImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUrlField, setShowUrlField] = useState(false);
  const [urlInputValue, setUrlInputValue] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!validTypes.includes(file.type)) {
      return `"${file.name}" is not a valid image type. Use JPG, PNG, WebP, or GIF.`;
    }
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      return `"${file.name}" exceeds 5MB limit.`;
    }
    return null;
  };

  const handleFile = useCallback(
    async (picked: File) => {
      setError(null);
      let file = picked;
      if (maxDimension) {
        // The photo is made smaller first, with the busy mark on. The checks below then run
        // on the file that will be uploaded, so a large phone photo is not turned away.
        setUploading(true);
        file = await shrinkImage(picked, maxDimension, maxBytes);
        setUploading(false);
      }
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
        return;
      }

      setUploading(true);
      setProgress(0);

      try {
        const url = await uploadImage(file, folder, (p: UploadProgress) => {
          setProgress(p.progress);
        });
        onChange(url);
      } catch (err: any) {
        setError(err.message || "Failed to upload image");
      } finally {
        setUploading(false);
        setProgress(0);
      }
    },
    [folder, onChange, maxDimension, maxBytes]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const { files } = e.dataTransfer;
      if (files && files.length > 0) {
        handleFile(files[0]);
      }
    },
    [handleFile]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const { files } = e.target;
      if (files && files.length > 0) {
        handleFile(files[0]);
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [handleFile]
  );

  const handleRemove = async () => {
    if (value) {
      // Try to delete from storage (don't block UI on failure)
      try {
        await deleteImage(value);
      } catch (err) {
        console.warn("Failed to delete image from storage:", err);
      }
    }
    onChange(undefined);
  };

  const handleUrlSubmit = () => {
    if (urlInputValue.trim()) {
      onChange(urlInputValue.trim());
      setUrlInputValue("");
      setShowUrlField(false);
    }
  };

  const aspectRatioClass =
    aspectRatio === "square"
      ? "aspect-square"
      : aspectRatio === "video"
      ? "aspect-video"
      : "aspect-auto min-h-[120px]";

  // Compact mode for inline usage
  if (compact && value) {
    return (
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 dark:bg-dark-bgTertiary flex-shrink-0">
          <img src={value} alt="Preview" className="w-full h-full object-cover" />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 text-sm text-brand-primary hover:bg-brand-primaryLight dark:hover:bg-brand-primary/20 rounded-lg transition-colors"
          >
            Change
          </button>
          <button
            type="button"
            onClick={handleRemove}
            className="px-3 py-1.5 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
          >
            Remove
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleFileSelect}
          className="hidden"
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
          {label}
        </label>
      )}

      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-2 p-2 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1">{error}</span>
            <button
              onClick={() => setError(null)}
              className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded"
            >
              <X className="w-3 h-3" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Image Preview or Drop Zone */}
      {value ? (
        <div className={`relative group rounded-lg overflow-hidden bg-gray-100 dark:bg-dark-bgTertiary ${aspectRatioClass}`}>
          <img
            src={value}
            alt="Preview"
            className="w-full h-full object-cover"
          />
          {/* Overlay on hover */}
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 bg-white text-gray-900 rounded-lg font-medium text-sm hover:bg-gray-100 transition-colors"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={`
            relative border-2 border-dashed rounded-lg p-6 text-center transition-colors
            ${uploading ? "cursor-default" : "cursor-pointer"}
            ${aspectRatioClass}
            ${
              isDragging
                ? "border-brand-primary bg-brand-primary/5"
                : "border-gray-300 dark:border-dark-border hover:border-brand-primary hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
            }
          `}
        >
          {uploading ? (
            <div className="flex flex-col items-center justify-center h-full">
              <Loader className="w-8 h-8 text-brand-primary animate-spin mb-3" />
              <div className="w-48 h-2 bg-gray-200 dark:bg-dark-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-primary rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                {Math.round(progress)}%
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full">
              {isDragging ? (
                <Upload className="w-8 h-8 text-brand-primary mb-2" />
              ) : (
                <ImageIcon className="w-8 h-8 text-gray-400 mb-2" />
              )}
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {isDragging ? "Drop image here" : placeholder}
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                JPG, PNG, WebP, GIF up to 5MB
              </p>
            </div>
          )}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileSelect}
        className="hidden"
      />

      {/* URL Input Fallback */}
      {showUrlInput && !value && (
        <div>
          <button
            type="button"
            onClick={() => setShowUrlField(!showUrlField)}
            className="flex items-center gap-1 text-sm text-gray-500 dark:text-gray-400 hover:text-brand-primary transition-colors"
          >
            <LinkIcon className="w-4 h-4" />
            <span>Or enter image URL</span>
            {showUrlField ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
          <AnimatePresence>
            {showUrlField && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="flex gap-2 mt-2">
                  <input
                    type="text"
                    value={urlInputValue}
                    onChange={(e) => setUrlInputValue(e.target.value)}
                    placeholder="https://example.com/image.jpg"
                    className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleUrlSubmit();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleUrlSubmit}
                    disabled={!urlInputValue.trim()}
                    className="px-4 py-2 text-sm bg-gray-100 dark:bg-dark-border text-gray-700 dark:text-gray-300
                             rounded-lg hover:bg-gray-200 dark:hover:bg-dark-bgTertiary transition-colors
                             disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Use URL
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
