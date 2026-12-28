import React, { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Scan,
  Package,
  CheckCircle,
  AlertCircle,
  RotateCcw,
  Keyboard,
  Smartphone,
  X,
  Wifi,
  WifiOff,
  QrCode,
  Zap,
} from "lucide-react";
import BarcodeScanner, { ManualBarcodeInput, BarcodeScannerInput } from "../../components/scanner/BarcodeScanner";
import RestockForm from "../../components/admin/inventory/RestockForm";
import QuickAddProductForm from "../../components/admin/inventory/QuickAddProductForm";
import { firestoreProductsApi, Product } from "../../services/firestoreProducts";
import {
  createScanSession,
  subscribeToSession,
  clearScannedBarcode,
  deleteScanSession,
  ScanSession,
} from "../../services/scanSession";

type ScanState = "scanning" | "loading" | "restock" | "new-product" | "success" | "error";
type ScanMode = "camera" | "scanner" | "phone";

export default function ScanInventoryPage() {
  const [scanState, setScanState] = useState<ScanState>("scanning");
  const [scanMode, setScanMode] = useState<ScanMode>("camera");
  const [scannedBarcode, setScannedBarcode] = useState<string | null>(null);
  const [foundProduct, setFoundProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showManualInput, setShowManualInput] = useState(false);

  // Phone connection state
  const [showPhoneConnect, setShowPhoneConnect] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [session, setSession] = useState<ScanSession | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);

  // Create session and listen for barcodes
  useEffect(() => {
    if (scanMode !== "phone" || !showPhoneConnect) return;

    let unsubscribe: (() => void) | null = null;

    const setupSession = async () => {
      setIsCreatingSession(true);
      try {
        const newSessionId = await createScanSession();
        setSessionId(newSessionId);

        unsubscribe = subscribeToSession(newSessionId, (sessionData) => {
          setSession(sessionData);

          // If a barcode was scanned, process it
          if (sessionData?.scannedBarcode && scanState === "scanning") {
            handleBarcodeDetected(sessionData.scannedBarcode);
            // Clear the barcode after processing
            clearScannedBarcode(newSessionId);
          }
        });
      } catch (err) {
        console.error("Failed to create session:", err);
      } finally {
        setIsCreatingSession(false);
      }
    };

    setupSession();

    return () => {
      if (unsubscribe) unsubscribe();
      if (sessionId) {
        deleteScanSession(sessionId);
      }
    };
  }, [scanMode, showPhoneConnect]);

  // Process incoming barcodes from phone
  useEffect(() => {
    if (session?.scannedBarcode && scanState === "scanning" && sessionId) {
      handleBarcodeDetected(session.scannedBarcode);
      clearScannedBarcode(sessionId);
    }
  }, [session?.scannedBarcode, session?.scannedAt]);

  const handleBarcodeDetected = useCallback(async (barcode: string) => {
    setScannedBarcode(barcode);
    setScanState("loading");
    setError(null);

    try {
      const product = await firestoreProductsApi.getByBarcode(barcode);

      if (product) {
        setFoundProduct(product);
        setScanState("restock");
      } else {
        setFoundProduct(null);
        setScanState("new-product");
      }
    } catch (err: any) {
      setError(err.message || "Failed to lookup barcode");
      setScanState("error");
    }
  }, []);

  const handleRestockSuccess = () => {
    setSuccessMessage(`Successfully restocked "${foundProduct?.name}"`);
    setScanState("success");
  };

  const handleNewProductSuccess = () => {
    setSuccessMessage(`Successfully created new product with barcode ${scannedBarcode}`);
    setScanState("success");
  };

  const handleScanAnother = () => {
    setScannedBarcode(null);
    setFoundProduct(null);
    setError(null);
    setSuccessMessage(null);
    setScanState("scanning");
  };

  const handleCancel = () => {
    handleScanAnother();
  };

  const handleScanError = (error: string) => {
    setError(error);
  };

  const handleConnectPhone = () => {
    setScanMode("phone");
    setShowPhoneConnect(true);
  };

  const handleDisconnectPhone = () => {
    if (sessionId) {
      deleteScanSession(sessionId);
    }
    setSessionId(null);
    setSession(null);
    setScanMode("camera");
    setShowPhoneConnect(false);
  };

  const getQRCodeUrl = () => {
    if (!sessionId) return "";
    const baseUrl = window.location.origin;
    const mobileUrl = `${baseUrl}/admin/mobile-scanner?session=${sessionId}`;
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(mobileUrl)}`;
  };

  const getMobileUrl = () => {
    if (!sessionId) return "";
    return `${window.location.origin}/admin/mobile-scanner?session=${sessionId}`;
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Scan Inventory</h1>
          <p className="text-gray-500 dark:text-gray-400">
            Scan barcodes to restock or add products
          </p>
        </div>
      </div>

      {/* Scan Mode Selector */}
      {scanState === "scanning" && (
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => { setScanMode("camera"); setShowPhoneConnect(false); }}
            className={`flex flex-col items-center justify-center gap-1 py-3 rounded-lg font-medium transition-colors ${
              scanMode === "camera"
                ? "bg-brand-primary text-white"
                : "bg-white dark:bg-dark-bgSecondary text-gray-700 dark:text-gray-300"
            }`}
          >
            <Scan className="w-5 h-5" />
            <span className="text-xs">Camera</span>
          </button>
          <button
            onClick={() => { setScanMode("scanner"); setShowPhoneConnect(false); }}
            className={`flex flex-col items-center justify-center gap-1 py-3 rounded-lg font-medium transition-colors ${
              scanMode === "scanner"
                ? "bg-amber-500 text-white"
                : "bg-white dark:bg-dark-bgSecondary text-gray-700 dark:text-gray-300"
            }`}
          >
            <Zap className="w-5 h-5" />
            <span className="text-xs">Scanner</span>
          </button>
          <button
            onClick={handleConnectPhone}
            className={`flex flex-col items-center justify-center gap-1 py-3 rounded-lg font-medium transition-colors ${
              scanMode === "phone"
                ? "bg-green-500 text-white"
                : "bg-white dark:bg-dark-bgSecondary text-gray-700 dark:text-gray-300"
            }`}
          >
            <Smartphone className="w-5 h-5" />
            <span className="text-xs">Phone</span>
          </button>
        </div>
      )}

      {/* Phone Connection Modal */}
      <AnimatePresence>
        {showPhoneConnect && scanMode === "phone" && scanState === "scanning" && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden"
          >
            <div className="p-4 border-b border-gray-200 dark:border-dark-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-brand-primary" />
                <span className="font-medium text-gray-900 dark:text-white">
                  Phone Scanner
                </span>
              </div>
              <div className="flex items-center gap-2">
                {session?.status === "connected" ? (
                  <span className="flex items-center gap-1 text-sm text-green-600">
                    <Wifi className="w-4 h-4" />
                    Connected
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-sm text-gray-500">
                    <WifiOff className="w-4 h-4" />
                    Waiting...
                  </span>
                )}
                <button
                  onClick={handleDisconnectPhone}
                  className="p-1 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded"
                >
                  <X className="w-4 h-4 text-gray-500" />
                </button>
              </div>
            </div>

            <div className="p-6">
              {isCreatingSession ? (
                <div className="text-center py-8">
                  <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400">Creating session...</p>
                </div>
              ) : session?.status === "connected" ? (
                <div className="text-center py-4">
                  <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Wifi className="w-8 h-8 text-green-600" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    Phone Connected!
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    Start scanning barcodes on your phone. They will appear here automatically.
                  </p>
                  <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-4">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Session ID</p>
                    <p className="font-mono text-lg text-gray-900 dark:text-white">{sessionId}</p>
                  </div>
                </div>
              ) : (
                <div className="text-center">
                  <div className="flex items-center justify-center mb-4">
                    <div className="bg-white p-2 rounded-lg shadow-sm">
                      {sessionId ? (
                        <img
                          src={getQRCodeUrl()}
                          alt="QR Code to connect phone"
                          className="w-48 h-48"
                        />
                      ) : (
                        <div className="w-48 h-48 flex items-center justify-center bg-gray-100">
                          <QrCode className="w-12 h-12 text-gray-400" />
                        </div>
                      )}
                    </div>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                    Scan with your phone
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    Open your phone's camera and scan this QR code to connect
                  </p>
                  {sessionId && (
                    <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-4 mb-4">
                      <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">
                        Or open this URL on your phone:
                      </p>
                      <p className="font-mono text-xs text-gray-700 dark:text-gray-300 break-all">
                        {getMobileUrl()}
                      </p>
                    </div>
                  )}
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Session: <span className="font-mono">{sessionId || "..."}</span>
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <AnimatePresence mode="wait">
        {/* Scanning State - Camera Mode */}
        {scanState === "scanning" && scanMode === "camera" && (
          <motion.div
            key="scanning"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-4"
          >
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
              <div className="p-4 border-b border-gray-200 dark:border-dark-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Scan className="w-5 h-5 text-brand-primary" />
                    <span className="font-medium text-gray-900 dark:text-white">
                      Camera Scanner
                    </span>
                  </div>
                  <button
                    onClick={() => setShowManualInput(!showManualInput)}
                    className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400
                             hover:text-brand-primary transition-colors"
                  >
                    <Keyboard className="w-4 h-4" />
                    {showManualInput ? "Hide" : "Manual Entry"}
                  </button>
                </div>
              </div>
              <BarcodeScanner
                onDetected={handleBarcodeDetected}
                onError={handleScanError}
                continuous={false}
                showOverlay={true}
              />
            </div>

            {/* Manual Input Fallback */}
            <AnimatePresence>
              {showManualInput && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-4"
                >
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                    Can't scan? Enter the barcode manually:
                  </p>
                  <ManualBarcodeInput
                    onSubmit={handleBarcodeDetected}
                    placeholder="Enter barcode number"
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Instructions */}
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4">
              <h3 className="font-medium text-blue-900 dark:text-blue-300 mb-2">
                How it works
              </h3>
              <ul className="text-sm text-blue-700 dark:text-blue-400 space-y-1">
                <li>1. Point the camera at a product barcode</li>
                <li>2. If found, you can add stock to the existing product</li>
                <li>3. If not found, you can create a new product</li>
              </ul>
            </div>
          </motion.div>
        )}

        {/* Scanning State - Scanner Mode (USB/Bluetooth) */}
        {scanState === "scanning" && scanMode === "scanner" && (
          <motion.div
            key="scanner"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center">
                <Zap className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">USB/Bluetooth Scanner</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">Connect your barcode gun</p>
              </div>
            </div>
            <BarcodeScannerInput
              onDetected={handleBarcodeDetected}
              placeholder="Ready for barcode scanner..."
            />
          </motion.div>
        )}

        {/* Scanning State - Phone Mode (waiting for scans) */}
        {scanState === "scanning" && scanMode === "phone" && !showPhoneConnect && (
          <motion.div
            key="phone-waiting"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-8 text-center"
          >
            <div className="w-16 h-16 bg-brand-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Smartphone className="w-8 h-8 text-brand-primary animate-pulse" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Waiting for scan...
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Scan a barcode on your phone
            </p>
          </motion.div>
        )}

        {/* Loading State */}
        {scanState === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-12 text-center"
          >
            <div className="w-12 h-12 border-3 border-brand-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-600 dark:text-gray-400">
              Looking up barcode: <span className="font-mono font-semibold">{scannedBarcode}</span>
            </p>
          </motion.div>
        )}

        {/* Restock Form */}
        {scanState === "restock" && foundProduct && (
          <motion.div
            key="restock"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <RestockForm
              product={foundProduct}
              onSuccess={handleRestockSuccess}
              onCancel={handleCancel}
            />
          </motion.div>
        )}

        {/* New Product Form */}
        {scanState === "new-product" && scannedBarcode && (
          <motion.div
            key="new-product"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <QuickAddProductForm
              barcode={scannedBarcode}
              onSuccess={handleNewProductSuccess}
              onCancel={handleCancel}
            />
          </motion.div>
        )}

        {/* Success State */}
        {scanState === "success" && (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-8 text-center"
          >
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Success!
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">{successMessage}</p>
            <button
              onClick={handleScanAnother}
              className="flex items-center gap-2 mx-auto px-6 py-3 bg-brand-primary text-white
                       rounded-lg hover:bg-opacity-90 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Scan Another
            </button>
          </motion.div>
        )}

        {/* Error State */}
        {scanState === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-8 text-center"
          >
            <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Error
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">{error}</p>
            <button
              onClick={handleScanAnother}
              className="flex items-center gap-2 mx-auto px-6 py-3 bg-brand-primary text-white
                       rounded-lg hover:bg-opacity-90 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Try Again
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Stats */}
      {scanState === "scanning" && scanMode === "camera" && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                <Package className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Restock Mode</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  Scan existing products
                </p>
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center">
                <Package className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Add New Mode</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  Create new products
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
