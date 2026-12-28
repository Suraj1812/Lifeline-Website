import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Smartphone,
  Wifi,
  WifiOff,
  CheckCircle,
  Scan,
  Send,
  Loader2,
} from "lucide-react";
import BarcodeScanner from "../../components/scanner/BarcodeScanner";
import {
  connectToSession,
  sendScannedBarcode,
  subscribeToSession,
  updateSessionActivity,
  ScanSession,
} from "../../services/scanSession";

type ConnectionState = "connecting" | "connected" | "error" | "expired";

export default function MobileScannerPage() {
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session");

  const [connectionState, setConnectionState] = useState<ConnectionState>("connecting");
  const [session, setSession] = useState<ScanSession | null>(null);
  const [lastSentBarcode, setLastSentBarcode] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [scanCount, setScanCount] = useState(0);

  // Connect to session on mount
  useEffect(() => {
    if (!sessionId) {
      setConnectionState("error");
      return;
    }

    const connect = async () => {
      const success = await connectToSession(sessionId);
      if (success) {
        setConnectionState("connected");
      } else {
        setConnectionState("error");
      }
    };

    connect();

    // Subscribe to session updates
    const unsubscribe = subscribeToSession(sessionId, (sessionData) => {
      if (!sessionData) {
        setConnectionState("expired");
      } else {
        setSession(sessionData);
      }
    });

    // Heartbeat to keep session alive
    const heartbeat = setInterval(() => {
      if (sessionId) {
        updateSessionActivity(sessionId);
      }
    }, 30000);

    return () => {
      unsubscribe();
      clearInterval(heartbeat);
    };
  }, [sessionId]);

  const handleBarcodeDetected = useCallback(
    async (barcode: string) => {
      if (!sessionId || sending) return;

      setSending(true);
      setLastSentBarcode(barcode);

      try {
        await sendScannedBarcode(sessionId, barcode);
        setScanCount((prev) => prev + 1);

        // Vibrate on success if supported
        if ("vibrate" in navigator) {
          navigator.vibrate([100, 50, 100]);
        }
      } catch (err) {
        console.error("Failed to send barcode:", err);
      } finally {
        setSending(false);
      }
    },
    [sessionId, sending]
  );

  // Error state - no session ID
  if (!sessionId) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="text-center">
          <WifiOff className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-white mb-2">Invalid Session</h1>
          <p className="text-gray-400">
            Please scan the QR code from your laptop to connect.
          </p>
        </div>
      </div>
    );
  }

  // Connecting state
  if (connectionState === "connecting") {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="text-center">
          <Loader2 className="w-16 h-16 text-brand-primary mx-auto mb-4 animate-spin" />
          <h1 className="text-xl font-bold text-white mb-2">Connecting...</h1>
          <p className="text-gray-400">Session: {sessionId}</p>
        </div>
      </div>
    );
  }

  // Error state
  if (connectionState === "error") {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="text-center">
          <WifiOff className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-white mb-2">Connection Failed</h1>
          <p className="text-gray-400 mb-4">
            Could not connect to session. Please try scanning the QR code again.
          </p>
          <p className="text-gray-500 text-sm">Session: {sessionId}</p>
        </div>
      </div>
    );
  }

  // Expired state
  if (connectionState === "expired") {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="text-center">
          <WifiOff className="w-16 h-16 text-amber-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-white mb-2">Session Expired</h1>
          <p className="text-gray-400">
            The session has been closed. Please scan a new QR code from your laptop.
          </p>
        </div>
      </div>
    );
  }

  // Connected state - show scanner
  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* Header */}
      <header className="bg-gray-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
            <Wifi className="w-5 h-5 text-green-500" />
          </div>
          <div>
            <p className="text-white font-medium">Connected</p>
            <p className="text-gray-400 text-sm">Session: {sessionId}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-white">{scanCount}</p>
          <p className="text-gray-400 text-xs">Scans sent</p>
        </div>
      </header>

      {/* Scanner */}
      <div className="flex-1 relative">
        <BarcodeScanner
          onDetected={handleBarcodeDetected}
          continuous={true}
          showOverlay={true}
        />

        {/* Sending overlay */}
        <AnimatePresence>
          {sending && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50 flex items-center justify-center"
            >
              <div className="bg-white rounded-xl p-6 text-center">
                <Send className="w-8 h-8 text-brand-primary mx-auto mb-2 animate-pulse" />
                <p className="text-gray-900 font-medium">Sending to laptop...</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Last scanned */}
      <AnimatePresence>
        {lastSentBarcode && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="bg-gray-800 px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-500/20 rounded-full flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-green-500" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-gray-400 text-sm">Last sent:</p>
                <p className="text-white font-mono truncate">{lastSentBarcode}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instructions */}
      <div className="bg-gray-800 px-4 py-4 border-t border-gray-700">
        <div className="flex items-center gap-3 text-center justify-center">
          <Scan className="w-5 h-5 text-gray-400" />
          <p className="text-gray-400 text-sm">
            Point at barcode to scan and send to laptop
          </p>
        </div>
      </div>
    </div>
  );
}
