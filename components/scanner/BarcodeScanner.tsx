import React, { useEffect, useRef, useState, useCallback } from "react";
import Quagga from "@ericblade/quagga2";
import { Camera, X, FlashlightOff, Flashlight, RefreshCw } from "lucide-react";
import { isNativeBarcodeDetectorSupported } from "../../hooks/useBarcodeDetector";
import NativeBarcodeScanner from "./NativeBarcodeScanner";

interface BarcodeScannerProps {
  onDetected: (barcode: string) => void;
  onError?: (error: string) => void;
  onClose?: () => void;
  continuous?: boolean;
  showOverlay?: boolean;
  confidenceThreshold?: number; // 0-1, default 0.9
  enableSound?: boolean;
  enableHaptics?: boolean;
}

// Calculate average error from Quagga result
const calculateAverageError = (result: any): number => {
  if (!result?.codeResult?.decodedCodes) return 1;

  const codes = result.codeResult.decodedCodes;
  let errorSum = 0;
  let errorCount = 0;

  for (const code of codes) {
    if (code.error !== undefined && code.error !== null) {
      errorSum += code.error;
      errorCount++;
    }
  }

  return errorCount > 0 ? errorSum / errorCount : 1;
};

// Play beep sound on successful scan
const playBeep = () => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    oscillator.frequency.value = 1200;
    oscillator.type = "sine";
    gainNode.gain.value = 0.3;

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.1);
  } catch (err) {
    console.warn("Audio feedback not supported:", err);
  }
};

// Trigger haptic feedback
const triggerHaptic = () => {
  try {
    if ("vibrate" in navigator) {
      navigator.vibrate(50);
    }
  } catch (err) {
    console.warn("Haptic feedback not supported:", err);
  }
};

export default function BarcodeScanner(props: BarcodeScannerProps) {
  // Use native BarcodeDetector API when available (Chrome/Edge/Android)
  if (isNativeBarcodeDetectorSupported()) {
    return (
      <NativeBarcodeScanner
        onDetected={props.onDetected}
        onError={props.onError}
        onClose={props.onClose}
        continuous={props.continuous}
        showOverlay={props.showOverlay}
        enableSound={props.enableSound}
        enableHaptics={props.enableHaptics}
      />
    );
  }

  // Fallback to Quagga2 for browsers without native support (Safari/Firefox)
  return <QuaggaBarcodeScanner {...props} />;
}

function QuaggaBarcodeScanner({
  onDetected,
  onError,
  onClose,
  continuous = false,
  showOverlay = true,
  confidenceThreshold = 0.1,
  enableSound = true,
  enableHaptics = true,
}: BarcodeScannerProps) {
  const scannerRef = useRef<HTMLDivElement>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const isInitializedRef = useRef(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [torch, setTorch] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const lastDetectedRef = useRef<string | null>(null);
  const cooldownRef = useRef<boolean>(false);

  const initScanner = useCallback(async () => {
    if (!scannerRef.current) return;

    // Wait for the container to have valid dimensions (needed for Quagga's patchSize calculations)
    const container = scannerRef.current;
    const waitForDimensions = (): Promise<void> => {
      return new Promise((resolve) => {
        const check = () => {
          if (container.offsetWidth > 0 && container.offsetHeight > 0) {
            resolve();
          } else {
            requestAnimationFrame(check);
          }
        };
        check();
      });
    };
    await waitForDimensions();

    // Bail out if component unmounted while waiting
    if (!scannerRef.current) return;

    try {
      // Request camera permission first
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
      });
      stream.getTracks().forEach((track) => track.stop());
      setHasPermission(true);

      await Quagga.init(
        {
          inputStream: {
            name: "Live",
            type: "LiveStream",
            target: scannerRef.current,
            constraints: {
              facingMode,
              width: { ideal: 640 },
              height: { ideal: 480 },
            },
          },
          decoder: {
            readers: [
              "ean_reader",
              "ean_8_reader",
              "upc_reader",
              "upc_e_reader",
              "code_128_reader",
              "code_39_reader",
              "code_93_reader",
            ],
          },
          locate: true,
          locator: {
            patchSize: "small",
            halfSample: true,
          },
          frequency: 5, // Limit to 5 detections per second for performance
        },
        (err) => {
          if (err) {
            console.error("Quagga init error:", err);
            onError?.(err.message || "Failed to initialize scanner");
            return;
          }
          Quagga.start();
          isInitializedRef.current = true;
          setIsInitialized(true);
        }
      );

      Quagga.onDetected((result) => {
        const code = result.codeResult.code;
        if (!code) return;

        // Check confidence threshold - reject low quality scans
        const avgError = calculateAverageError(result);
        if (avgError > confidenceThreshold) {
          console.log(`Rejected scan: ${code} (error: ${avgError.toFixed(3)} > threshold: ${confidenceThreshold})`);
          return;
        }

        // Prevent duplicate scans
        if (cooldownRef.current) return;
        if (!continuous && code === lastDetectedRef.current) return;

        lastDetectedRef.current = code;
        setLastScanned(code);

        // Visual success feedback
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 500);

        // Audio feedback
        if (enableSound) {
          playBeep();
        }

        // Haptic feedback
        if (enableHaptics) {
          triggerHaptic();
        }

        // Add cooldown to prevent rapid duplicate scans
        cooldownRef.current = true;
        setTimeout(() => {
          cooldownRef.current = false;
        }, 1000);

        onDetected(code);

        // If not continuous, stop after first detection
        if (!continuous) {
          Quagga.stop();
          isInitializedRef.current = false;
          setIsInitialized(false);
        }
      });
    } catch (err: any) {
      console.error("Camera access error:", err);
      setHasPermission(false);
      onError?.(err.message || "Camera access denied");
    }
  }, [facingMode, continuous, onDetected, onError]);

  useEffect(() => {
    initScanner();

    return () => {
      if (isInitializedRef.current) {
        Quagga.stop();
        Quagga.offDetected();
        isInitializedRef.current = false;
        setIsInitialized(false);
      }
      // Explicitly stop camera tracks to ensure the camera is released
      try {
        const track = Quagga.CameraAccess.getActiveTrack();
        if (track) {
          track.stop();
        }
      } catch (e) {
        // Quagga may not have an active track
      }
    };
  }, [facingMode]);

  const toggleTorch = async () => {
    try {
      const track = Quagga.CameraAccess.getActiveTrack();
      if (track && "applyConstraints" in track) {
        await (track as any).applyConstraints({
          advanced: [{ torch: !torch }],
        });
        setTorch(!torch);
      }
    } catch (err) {
      console.error("Torch not supported:", err);
    }
  };

  const switchCamera = () => {
    if (isInitializedRef.current) {
      Quagga.stop();
      isInitializedRef.current = false;
      setIsInitialized(false);
    }
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const restartScanner = () => {
    if (isInitializedRef.current) {
      Quagga.stop();
      isInitializedRef.current = false;
      setIsInitialized(false);
    }
    lastDetectedRef.current = null;
    setLastScanned(null);
    initScanner();
  };

  if (hasPermission === false) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-gray-100 dark:bg-gray-800 rounded-xl">
        <Camera className="w-16 h-16 text-gray-400 mb-4" />
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Camera Access Required
        </h3>
        <p className="text-gray-600 dark:text-gray-400 text-center mb-4">
          Please allow camera access to scan barcodes. Check your browser settings.
        </p>
        <button
          onClick={initScanner}
          className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 transition-colors"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full bg-black rounded-xl overflow-hidden">
      {/* Scanner viewport */}
      <div
        ref={scannerRef}
        className="relative w-full aspect-[4/3] bg-black"
        style={{ minHeight: "300px" }}
      />

      {/* Scanning overlay */}
      {showOverlay && (
        <div className="absolute inset-0 pointer-events-none">
          {/* Dark corners */}
          <div className="absolute inset-0 bg-black/50" />

          {/* Clear scanning area */}
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
                       w-64 h-32 border-2 border-white rounded-lg"
            style={{
              boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.5)",
            }}
          >
            {/* Corner markers */}
            <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-brand-primary rounded-tl" />
            <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-brand-primary rounded-tr" />
            <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-brand-primary rounded-bl" />
            <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-brand-primary rounded-br" />

            {/* Scanning line animation */}
            <div
              className="absolute left-2 right-2 h-0.5 bg-brand-primary/70"
              style={{
                animation: "scanLine 2s ease-in-out infinite",
              }}
            />
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
        <button
          onClick={toggleTorch}
          className="p-3 bg-white/20 backdrop-blur-sm rounded-full text-white
                     hover:bg-white/30 transition-colors"
          title={torch ? "Turn off flashlight" : "Turn on flashlight"}
        >
          {torch ? <Flashlight className="w-5 h-5" /> : <FlashlightOff className="w-5 h-5" />}
        </button>

        <button
          onClick={switchCamera}
          className="p-3 bg-white/20 backdrop-blur-sm rounded-full text-white
                     hover:bg-white/30 transition-colors"
          title="Switch camera"
        >
          <RefreshCw className="w-5 h-5" />
        </button>

        {!continuous && !isInitialized && lastScanned && (
          <button
            onClick={restartScanner}
            className="px-4 py-2 bg-brand-primary text-white rounded-full
                       hover:bg-opacity-90 transition-colors"
          >
            Scan Again
          </button>
        )}
      </div>

      {/* Close button */}
      {onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 bg-white/20 backdrop-blur-sm rounded-full
                     text-white hover:bg-white/30 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      {/* Success flash overlay */}
      {showSuccess && (
        <div className="absolute inset-0 bg-green-500/30 pointer-events-none animate-pulse" />
      )}

      {/* Last scanned indicator */}
      {lastScanned && (
        <div className="absolute top-4 left-4 px-3 py-1 bg-green-500 text-white text-sm
                        rounded-full animate-pulse">
          Scanned: {lastScanned}
        </div>
      )}

      {/* Loading state */}
      {hasPermission === null && (
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <div className="text-white text-center">
            <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full
                           animate-spin mx-auto mb-2" />
            <p>Initializing camera...</p>
          </div>
        </div>
      )}

      {/* CSS for scan line animation */}
      <style>{`
        @keyframes scanLine {
          0%, 100% { top: 10%; }
          50% { top: 90%; }
        }
      `}</style>
    </div>
  );
}

// Manual barcode input fallback
export function ManualBarcodeInput({
  onSubmit,
  placeholder = "Enter barcode manually",
  autoFocus = true,
}: {
  onSubmit: (barcode: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus on mount
  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
    }
  }, [autoFocus]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      onSubmit(value.trim());
      setValue("");
      // Re-focus for next scan
      inputRef.current?.focus();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg
                   bg-white dark:bg-gray-800 text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
      />
      <button
        type="submit"
        disabled={!value.trim()}
        className="px-4 py-2 bg-brand-primary text-white rounded-lg
                   hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                   transition-colors"
      >
        Add
      </button>
    </form>
  );
}

// USB/Bluetooth Barcode Scanner Input - Full screen optimized for barcode guns
export function BarcodeScannerInput({
  onDetected,
  placeholder = "Scan barcode with scanner...",
}: {
  onDetected: (barcode: string) => void;
  placeholder?: string;
}) {
  const [value, setValue] = useState("");
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus on mount and keep focus
  useEffect(() => {
    inputRef.current?.focus();

    // Keep focus on this input - barcode scanners need it
    const handleFocusOut = () => {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    };

    const input = inputRef.current;
    input?.addEventListener('blur', handleFocusOut);

    return () => {
      input?.removeEventListener('blur', handleFocusOut);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      const barcode = value.trim();
      setLastScanned(barcode);
      onDetected(barcode);
      setValue("");

      // Play beep sound
      playBeep();

      // Haptic feedback
      triggerHaptic();
    }
  };

  // Handle paste (some scanners paste instead of type)
  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text').trim();
    if (pastedText) {
      setLastScanned(pastedText);
      onDetected(pastedText);
      setValue("");
      playBeep();
      triggerHaptic();
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={handlePaste}
          placeholder={placeholder}
          autoFocus
          autoComplete="off"
          className="w-full px-6 py-4 text-xl text-center border-2 border-brand-primary rounded-xl
                     bg-white dark:bg-gray-800 text-gray-900 dark:text-white
                     focus:ring-4 focus:ring-brand-primary/30 focus:border-brand-primary
                     placeholder:text-gray-400"
        />
      </form>

      {lastScanned && (
        <div className="flex items-center justify-center gap-2 text-green-600 dark:text-green-400">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          <span className="text-sm">Last scanned: <span className="font-mono font-semibold">{lastScanned}</span></span>
        </div>
      )}

      <p className="text-center text-sm text-gray-500 dark:text-gray-400">
        Input is ready for USB/Bluetooth barcode scanner
      </p>
    </div>
  );
}
