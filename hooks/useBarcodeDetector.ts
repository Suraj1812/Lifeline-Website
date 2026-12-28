import { useEffect, useRef, useState, useCallback } from "react";

export interface BarcodeDetectorResult {
  rawValue: string;
  format: string;
  boundingBox?: DOMRectReadOnly;
}

interface UseBarcodeDetectorOptions {
  formats?: string[];
  onDetected: (barcode: string, format: string) => void;
  continuous?: boolean;
  cooldownMs?: number;
  enabled?: boolean;
}

// Check if the native BarcodeDetector API is available
export function isNativeBarcodeDetectorSupported(): boolean {
  return "BarcodeDetector" in window;
}

// Get supported barcode formats
export async function getSupportedFormats(): Promise<string[]> {
  if (!isNativeBarcodeDetectorSupported()) return [];
  try {
    return await (window as any).BarcodeDetector.getSupportedFormats();
  } catch {
    return [];
  }
}

export function useBarcodeDetector({
  formats = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "code_93"],
  onDetected,
  continuous = true,
  cooldownMs = 1000,
  enabled = true,
}: UseBarcodeDetectorOptions) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const detectorRef = useRef<any>(null);
  const rafRef = useRef<number | null>(null);
  const cooldownRef = useRef(false);
  const lastDetectedRef = useRef<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [isSupported, setIsSupported] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsSupported(isNativeBarcodeDetectorSupported());
  }, []);

  const detectFrame = useCallback(() => {
    if (!detectorRef.current || !videoRef.current || !enabled) return;

    const video = videoRef.current;
    if (video.readyState < video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(detectFrame);
      return;
    }

    detectorRef.current
      .detect(video)
      .then((barcodes: any[]) => {
        if (barcodes.length > 0 && !cooldownRef.current) {
          const barcode = barcodes[0];
          const code = barcode.rawValue;

          if (!continuous && code === lastDetectedRef.current) return;

          lastDetectedRef.current = code;
          cooldownRef.current = true;

          onDetected(code, barcode.format);

          setTimeout(() => {
            cooldownRef.current = false;
          }, cooldownMs);

          if (!continuous) {
            stop();
            return;
          }
        }

        if (enabled) {
          rafRef.current = requestAnimationFrame(detectFrame);
        }
      })
      .catch((err: Error) => {
        console.warn("BarcodeDetector detect error:", err);
        if (enabled) {
          rafRef.current = requestAnimationFrame(detectFrame);
        }
      });
  }, [onDetected, continuous, cooldownMs, enabled]);

  const start = useCallback(
    async (videoElement: HTMLVideoElement) => {
      if (!isNativeBarcodeDetectorSupported()) {
        setError("BarcodeDetector API not supported");
        return;
      }

      videoRef.current = videoElement;

      try {
        detectorRef.current = new (window as any).BarcodeDetector({ formats });

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });

        streamRef.current = stream;
        videoElement.srcObject = stream;
        await videoElement.play();

        setIsScanning(true);
        setError(null);
        rafRef.current = requestAnimationFrame(detectFrame);
      } catch (err: any) {
        setError(err.message || "Failed to start barcode detector");
        setIsScanning(false);
      }
    },
    [formats, detectFrame]
  );

  const stop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsScanning(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isSupported,
    isScanning,
    error,
    start,
    stop,
    videoRef,
  };
}
