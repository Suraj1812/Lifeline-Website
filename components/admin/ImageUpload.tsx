import React, { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, X, Image as ImageIcon, AlertCircle, Loader } from "lucide-react";
import { uploadImage, deleteImage, UploadProgress } from "../../services/firebaseStorage";

interface ImageUploadProps {
  images: string[];
  onImagesChange: (urls: string[]) => void;
  folder: string;
  maxImages?: number;
}

interface UploadingFile {
  id: string;
  file: File;
  preview: string;
  progress: number;
  error?: string;
}

export default function ImageUpload({
  images,
  onImagesChange,
  folder,
  maxImages = 10,
}: ImageUploadProps) {
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      setError(null);
      const fileArray = Array.from(files);

      // Check max images limit
      const remainingSlots = maxImages - images.length - uploadingFiles.length;
      if (fileArray.length > remainingSlots) {
        setError(`Can only upload ${remainingSlots} more image(s). Maximum is ${maxImages}.`);
        return;
      }

      // Validate files
      const validFiles: File[] = [];
      for (const file of fileArray) {
        const validationError = validateFile(file);
        if (validationError) {
          setError(validationError);
          return;
        }
        validFiles.push(file);
      }

      // Create uploading file entries with previews
      const newUploadingFiles: UploadingFile[] = validFiles.map((file) => ({
        id: `${file.name}-${Date.now()}-${Math.random()}`,
        file,
        preview: URL.createObjectURL(file),
        progress: 0,
      }));

      setUploadingFiles((prev) => [...prev, ...newUploadingFiles]);

      // Upload each file
      for (const uploadingFile of newUploadingFiles) {
        try {
          const url = await uploadImage(
            uploadingFile.file,
            folder,
            (progress: UploadProgress) => {
              setUploadingFiles((prev) =>
                prev.map((f) =>
                  f.id === uploadingFile.id ? { ...f, progress: progress.progress } : f
                )
              );
            }
          );

          // Remove from uploading and add to images
          setUploadingFiles((prev) => prev.filter((f) => f.id !== uploadingFile.id));
          onImagesChange([...images, url]);

          // Revoke preview URL to free memory
          URL.revokeObjectURL(uploadingFile.preview);
        } catch (err: any) {
          setUploadingFiles((prev) =>
            prev.map((f) =>
              f.id === uploadingFile.id ? { ...f, error: err.message } : f
            )
          );
        }
      }
    },
    [images, folder, maxImages, uploadingFiles.length, onImagesChange]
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
        handleFiles(files);
      }
    },
    [handleFiles]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const { files } = e.target;
      if (files && files.length > 0) {
        handleFiles(files);
      }
      // Reset input so the same file can be selected again
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [handleFiles]
  );

  const removeImage = async (index: number) => {
    const urlToRemove = images[index];
    const newImages = images.filter((_, i) => i !== index);
    onImagesChange(newImages);

    // Try to delete from storage (don't block UI on failure)
    try {
      await deleteImage(urlToRemove);
    } catch (err) {
      console.warn("Failed to delete image from storage:", err);
    }
  };

  const removeUploadingFile = (id: string) => {
    setUploadingFiles((prev) => {
      const file = prev.find((f) => f.id === id);
      if (file) {
        URL.revokeObjectURL(file.preview);
      }
      return prev.filter((f) => f.id !== id);
    });
  };

  const totalImages = images.length + uploadingFiles.length;
  const canUploadMore = totalImages < maxImages;

  return (
    <div className="space-y-4">
      {/* Error Message */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
            <button
              onClick={() => setError(null)}
              className="ml-auto p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drop Zone */}
      {canUploadMore && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`
            relative border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
            transition-colors duration-200
            ${
              isDragging
                ? "border-brand-primary bg-brand-primary/5"
                : "border-gray-300 dark:border-dark-border hover:border-brand-primary hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
            }
          `}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={handleFileSelect}
            className="hidden"
          />
          <Upload
            className={`w-10 h-10 mx-auto mb-3 ${
              isDragging ? "text-brand-primary" : "text-gray-400"
            }`}
          />
          <p className="text-gray-700 dark:text-gray-300 font-medium">
            {isDragging ? "Drop images here" : "Drag and drop images here"}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            or click to select files
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
            JPG, PNG, WebP, GIF up to 5MB each ({maxImages - totalImages} remaining)
          </p>
        </div>
      )}

      {/* Image Grid */}
      {(images.length > 0 || uploadingFiles.length > 0) && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {/* Existing Images */}
          {images.map((url, index) => (
            <motion.div
              key={url}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative group aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-dark-bgTertiary"
            >
              <img
                src={url}
                alt={`Product image ${index + 1}`}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => removeImage(index)}
                className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full
                         opacity-0 group-hover:opacity-100 transition-opacity shadow-lg
                         hover:bg-red-600"
              >
                <X className="w-4 h-4" />
              </button>
              {index === 0 && (
                <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-brand-primary text-white text-xs rounded-full">
                  Primary
                </span>
              )}
            </motion.div>
          ))}

          {/* Uploading Images */}
          {uploadingFiles.map((uploadingFile) => (
            <motion.div
              key={uploadingFile.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-dark-bgTertiary"
            >
              <img
                src={uploadingFile.preview}
                alt="Uploading"
                className={`w-full h-full object-cover ${
                  uploadingFile.error ? "opacity-50" : "opacity-70"
                }`}
              />
              {/* Progress Overlay */}
              {!uploadingFile.error && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30">
                  <Loader className="w-8 h-8 text-white animate-spin mb-2" />
                  <div className="w-3/4 h-2 bg-white/30 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-white rounded-full transition-all duration-300"
                      style={{ width: `${uploadingFile.progress}%` }}
                    />
                  </div>
                  <span className="text-white text-xs mt-1">
                    {Math.round(uploadingFile.progress)}%
                  </span>
                </div>
              )}
              {/* Error Overlay */}
              {uploadingFile.error && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-500/80 p-2">
                  <AlertCircle className="w-6 h-6 text-white mb-1" />
                  <span className="text-white text-xs text-center line-clamp-2">
                    {uploadingFile.error}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeUploadingFile(uploadingFile.id)}
                    className="mt-2 px-2 py-1 bg-white/20 text-white text-xs rounded hover:bg-white/30"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </motion.div>
          ))}

          {/* Add More Button (when grid has items) */}
          {canUploadMore && (images.length > 0 || uploadingFiles.length > 0) && (
            <motion.button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="aspect-square rounded-lg border-2 border-dashed border-gray-300 dark:border-dark-border
                       flex flex-col items-center justify-center gap-2
                       hover:border-brand-primary hover:bg-gray-50 dark:hover:bg-dark-bgTertiary
                       transition-colors"
            >
              <ImageIcon className="w-6 h-6 text-gray-400" />
              <span className="text-xs text-gray-500 dark:text-gray-400">Add More</span>
            </motion.button>
          )}
        </div>
      )}

      {/* Empty State */}
      {images.length === 0 && uploadingFiles.length === 0 && !canUploadMore && (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">
          <ImageIcon className="w-12 h-12 mx-auto mb-2 opacity-50" />
          <p>Maximum number of images reached</p>
        </div>
      )}
    </div>
  );
}
