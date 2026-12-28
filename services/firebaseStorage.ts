import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  UploadTaskSnapshot,
  UploadMetadata,
} from "firebase/storage";
import { storage } from "./firebase";

export interface UploadProgress {
  progress: number;
  bytesTransferred: number;
  totalBytes: number;
}

export type ProgressCallback = (progress: UploadProgress) => void;

/**
 * Generate a unique filename with timestamp
 */
function generateUniqueFilename(originalName: string): string {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 8);
  const extension = originalName.split(".").pop() || "jpg";
  const baseName = originalName.split(".").slice(0, -1).join(".").replace(/[^a-zA-Z0-9]/g, "_");
  return `${baseName}_${timestamp}_${randomString}.${extension}`;
}

/**
 * Upload a single image to Firebase Storage
 * @param file - The file to upload
 * @param path - The storage path (e.g., "products/abc123")
 * @param onProgress - Optional progress callback
 * @param metadata - Optional Storage metadata (e.g. contentType, cacheControl)
 * @returns The download URL of the uploaded file
 */
export async function uploadImage(
  file: File,
  path: string,
  onProgress?: ProgressCallback,
  metadata?: UploadMetadata
): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not initialized");
  }

  // Validate file type
  const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!validTypes.includes(file.type)) {
    throw new Error("Invalid file type. Please upload JPG, PNG, WebP, or GIF images.");
  }

  // Validate file size (5MB max)
  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    throw new Error("File size exceeds 5MB limit.");
  }

  const filename = generateUniqueFilename(file.name);
  const fullPath = `${path}/${filename}`;
  const storageRef = ref(storage, fullPath);

  return new Promise((resolve, reject) => {
    const uploadTask = uploadBytesResumable(storageRef, file, metadata);

    uploadTask.on(
      "state_changed",
      (snapshot: UploadTaskSnapshot) => {
        if (onProgress) {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          onProgress({
            progress,
            bytesTransferred: snapshot.bytesTransferred,
            totalBytes: snapshot.totalBytes,
          });
        }
      },
      (error) => {
        console.error("Upload error:", error);
        reject(new Error(`Failed to upload image: ${error.message}`));
      },
      async () => {
        try {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(downloadURL);
        } catch (error: any) {
          reject(new Error(`Failed to get download URL: ${error.message}`));
        }
      }
    );
  });
}

/**
 * Upload any file type to Firebase Storage (no image-type restriction).
 * Mirrors uploadImage's resumable-upload + progress pattern, with a 25MB size limit.
 * @param file - The file to upload
 * @param path - The storage path (e.g., "crm/custom-fields")
 * @param onProgress - Optional progress callback
 * @returns The download URL of the uploaded file
 */
export async function uploadFile(
  file: File,
  path: string,
  onProgress?: ProgressCallback
): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not initialized");
  }

  // Validate file size (25MB max) — no file-type validation, any type allowed
  const maxSize = 25 * 1024 * 1024;
  if (file.size > maxSize) {
    throw new Error("File size exceeds 25MB limit.");
  }

  const filename = generateUniqueFilename(file.name);
  const fullPath = `${path}/${filename}`;
  const storageRef = ref(storage, fullPath);

  return new Promise((resolve, reject) => {
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on(
      "state_changed",
      (snapshot: UploadTaskSnapshot) => {
        if (onProgress) {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          onProgress({
            progress,
            bytesTransferred: snapshot.bytesTransferred,
            totalBytes: snapshot.totalBytes,
          });
        }
      },
      (error) => {
        console.error("Upload error:", error);
        reject(new Error(`Failed to upload file: ${error.message}`));
      },
      async () => {
        try {
          const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(downloadURL);
        } catch (error: any) {
          reject(new Error(`Failed to get download URL: ${error.message}`));
        }
      }
    );
  });
}

/**
 * Delete an image from Firebase Storage by its URL
 * @param url - The download URL of the image to delete
 */
export async function deleteImage(url: string): Promise<void> {
  if (!storage) {
    throw new Error("Firebase Storage is not initialized");
  }

  try {
    // Extract the path from the download URL
    // Firebase Storage URLs contain the path encoded in the URL
    const baseUrl = "firebasestorage.googleapis.com";
    if (!url.includes(baseUrl)) {
      console.warn("URL is not a Firebase Storage URL, skipping deletion:", url);
      return;
    }

    // Create a reference from the URL
    const imageRef = ref(storage, url);
    await deleteObject(imageRef);
  } catch (error: any) {
    // If the file doesn't exist, that's okay
    if (error.code === "storage/object-not-found") {
      console.warn("Image not found in storage, may have been already deleted:", url);
      return;
    }
    throw new Error(`Failed to delete image: ${error.message}`);
  }
}

/**
 * Upload multiple images to Firebase Storage
 * @param files - Array of files to upload
 * @param basePath - The base storage path (e.g., "products/abc123")
 * @param onProgress - Optional progress callback (receives overall progress)
 * @returns Array of download URLs
 */
export async function uploadMultipleImages(
  files: File[],
  basePath: string,
  onProgress?: ProgressCallback
): Promise<string[]> {
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  let totalBytesTransferred = 0;
  const completedBytes: number[] = files.map(() => 0);

  const uploadPromises = files.map((file, index) =>
    uploadImage(file, basePath, (progress) => {
      completedBytes[index] = progress.bytesTransferred;
      totalBytesTransferred = completedBytes.reduce((sum, bytes) => sum + bytes, 0);
      if (onProgress) {
        onProgress({
          progress: (totalBytesTransferred / totalSize) * 100,
          bytesTransferred: totalBytesTransferred,
          totalBytes: totalSize,
        });
      }
    })
  );

  return Promise.all(uploadPromises);
}

/** Meta template media-header limits (approval sample) by header format. */
export const WA_TEMPLATE_MEDIA_RULES: Record<
  "IMAGE" | "VIDEO" | "DOCUMENT",
  { types: string[]; maxMB: number; label: string; accept: string }
> = {
  IMAGE: { types: ["image/jpeg", "image/png"], maxMB: 5, label: "JPG or PNG", accept: "image/jpeg,image/png" },
  VIDEO: { types: ["video/mp4", "video/3gpp"], maxMB: 16, label: "MP4", accept: "video/mp4,video/3gpp" },
  DOCUMENT: { types: ["application/pdf"], maxMB: 100, label: "PDF", accept: "application/pdf" },
};

/**
 * Upload a WhatsApp template media-header sample (image/video/document) to Storage and return
 * the download URL. Validates type + size against Meta's limits so the user can't pick an
 * unapprovable file. The returned URL is what the backend fetches for the Meta resumable upload.
 */
export async function uploadWhatsAppTemplateMedia(
  file: File,
  format: "IMAGE" | "VIDEO" | "DOCUMENT",
  onProgress?: ProgressCallback
): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not initialized");
  }
  const rule = WA_TEMPLATE_MEDIA_RULES[format];
  if (!rule.types.includes(file.type)) {
    throw new Error(`Please upload ${rule.label} for a ${format.toLowerCase()} header.`);
  }
  if (file.size > rule.maxMB * 1024 * 1024) {
    throw new Error(`File exceeds the ${rule.maxMB}MB limit for ${format.toLowerCase()} headers.`);
  }

  const filename = generateUniqueFilename(file.name);
  const storageRef = ref(storage, `whatsapp_template_media/${filename}`);

  return new Promise((resolve, reject) => {
    const uploadTask = uploadBytesResumable(storageRef, file);
    uploadTask.on(
      "state_changed",
      (snapshot: UploadTaskSnapshot) => {
        if (onProgress) {
          onProgress({
            progress: (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            bytesTransferred: snapshot.bytesTransferred,
            totalBytes: snapshot.totalBytes,
          });
        }
      },
      (error) => reject(new Error(`Upload failed: ${error.message}`)),
      async () => {
        try {
          resolve(await getDownloadURL(uploadTask.snapshot.ref));
        } catch (error: any) {
          reject(new Error(`Failed to get download URL: ${error.message}`));
        }
      }
    );
  });
}
