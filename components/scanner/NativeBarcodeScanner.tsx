import React, { useRef, useEffect, useState, useCallback } from "react";
import { Camera, X, FlashlightOff, Flashlight, RefreshCw } from "lucide-react";

interface NativeBarcodeScannerProps {
  onDetected: (barcode: string) => void;
  onError?: (error: string) => void;
  onClose?: () => void;
  continuous?: boolean;
  showOverlay?: boolean;
  cooldownMs?: number;
  enableSound?: boolean;
  enableHaptics?: boolean;
}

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

const triggerHaptic = () => {
  try {
    if ("vibrate" in navigator) {
      navigator.vibrate(50);
    }
  } catch (err) {
    console.warn("Haptic feedback not supported:", err);
  }
};

export default function NativeBarcodeScanner({
  onDetected,
  onError,
  onClose,
  continuous = false,
  showOverlay = true,
  cooldownMs = 1000,
  enableSound = true,
  enableHaptics = true,
}: NativeBarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<any>(null);
  const rafRef = useRef<number | null>(null);
  const cooldownRef = useRef(false);
  const lastDetectedRef = useRef<string | null>(null);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [torch, setTorch] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const stopScanning = useCallback(() => {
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

  const detectFrame = useCallback(() => {
    if (!detectorRef.current || !videoRef.current) return;

    const video = videoRef.current;
    if (video.readyState < video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(detectFrame);
      return;
    }

    detectorRef.current
      .detect(video)
      .then((barcodes: any[]) => {
        if (barcodes.length > 0 && !cooldownRef.current) {
          const code = barcodes[0].rawValue;
          if (!code) return;

          if (!continuous && code === lastDetectedRef.current) return;

          lastDetectedRef.current = code;
          setLastScanned(code);
          setShowSuccess(true);
          setTimeout(() => setShowSuccess(false), 500);

          if (enableSound) playBeep();
          if (enableHaptics) triggerHaptic();

          cooldownRef.current = true;
          setTimeout(() => {
            cooldownRef.current = false;
          }, cooldownMs);

          onDetected(code);

          if (!continuous) {
            stopScanning();
            return;
          }
        }

        rafRef.current = requestAnimationFrame(detectFrame);
      })
      .catch(() => {
        rafRef.current = requestAnimationFrame(detectFrame);
      });
  }, [onDetected, continuous, cooldownMs, enableSound, enableHaptics, stopScanning]);

  const startScanning = useCallback(async () => {
    try {
      const formats = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "code_93"];
      detectorRef.current = new (window as any).BarcodeDetector({ formats });

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      streamRef.current = stream;
      setHasPermission(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsScanning(true);
        rafRef.current = requestAnimationFrame(detectFrame);
      }
    } catch (err: any) {
      console.error("Native scanner error:", err);
      setHasPermission(false);
      onError?.(err.message || "Failed to start camera");
    }
  }, [facingMode, detectFrame, onError]);

  useEffect(() => {
    startScanning();
    return () => {
      stopScanning();
    };
  }, [facingMode]);

  const toggleTorch = async () => {
    try {
      if (streamRef.current) {
        const track = streamRef.current.getVideoTracks()[0];
        if (track && "applyConstraints" in track) {
          await (track as any).applyConstraints({
            advanced: [{ torch: !torch }],
          });
          setTorch(!torch);
        }
      }
    } catch (err) {
      console.error("Torch not supported:", err);
    }
  };

  const switchCamera = () => {
    stopScanning();
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const restartScanner = () => {
    stopScanning();
    lastDetectedRef.current = null;
    setLastScanned(null);
    startScanning();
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
          onClick={startScanning}
          className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 transition-colors"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full bg-black rounded-xl overflow-hidden">
      <div className="relative w-full aspect-[4/3] bg-black" style={{ minHeight: "300px" }}>
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          playsInline
          muted
        />
      </div>

      {showOverlay && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute inset-0 bg-black/50" />
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2
                       w-64 h-32 border-2 border-white rounded-lg"
            style={{ boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.5)" }}
          >
            <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-brand-primary rounded-tl" />
            <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-brand-primary rounded-tr" />
            <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-brand-primary rounded-bl" />
            <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-brand-primary rounded-br" />
            <div
              className="absolute left-2 right-2 h-0.5 bg-brand-primary/70"
              style={{ animation: "scanLine 2s ease-in-out infinite" }}
            />
          </div>
        </div>
      )}

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
        <button
          onClick={toggleTorch}
          className="p-3 bg-white/20 backdrop-blur-sm rounded-full text-white hover:bg-white/30 transition-colors"
          title={torch ? "Turn off flashlight" : "Turn on flashlight"}
        >
          {torch ? <Flashlight className="w-5 h-5" /> : <FlashlightOff className="w-5 h-5" />}
        </button>
        <button
          onClick={switchCamera}
          className="p-3 bg-white/20 backdrop-blur-sm rounded-full text-white hover:bg-white/30 transition-colors"
          title="Switch camera"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
        {!continuous && !isScanning && lastScanned && (
          <button
            onClick={restartScanner}
            className="px-4 py-2 bg-brand-primary text-white rounded-full hover:bg-opacity-90 transition-colors"
          >
            Scan Again
          </button>
        )}
      </div>

      {onClose && (
        <button
          onClick={() => { stopScanning(); onClose(); }}
          className="absolute top-4 right-4 p-2 bg-white/20 backdrop-blur-sm rounded-full text-white hover:bg-white/30 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      {showSuccess && (
        <div className="absolute inset-0 bg-green-500/30 pointer-events-none animate-pulse" />
      )}

      {lastScanned && (
        <div className="absolute top-4 left-4 px-3 py-1 bg-green-500 text-white text-sm rounded-full animate-pulse">
          Scanned: {lastScanned}
        </div>
      )}

      {hasPermission === null && (
        <div className="absolute inset-0 flex items-center justify-center bg-black">
          <div className="text-white text-center">
            <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p>Initializing camera...</p>
          </div>
        </div>
      )}

      <style>{`
        @keyframes scanLine {
          0%, 100% { top: 10%; }
          50% { top: 90%; }
        }
      `}</style>
    </div>
  );
}
