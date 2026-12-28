import React, { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Scan,
  ShoppingCart,
  Keyboard,
  AlertCircle,
  Check,
  ChevronRight,
  Package,
  Smartphone,
  Wifi,
  WifiOff,
  X,
  QrCode,
  Plus,
  Minus,
  Trash2,
  Zap,
} from "lucide-react";
import BarcodeScanner, { ManualBarcodeInput, BarcodeScannerInput } from "../../components/scanner/BarcodeScanner";
import { usePOS } from "../../contexts/POSContext";
import { useAuth } from "../../contexts/AuthContext";
import { firestoreProductsApi, Product, ProductVariant, getVariantLabel } from "../../services/firestoreProducts";
import {
  createScanSession,
  subscribeToSession,
  clearScannedBarcode,
  deleteScanSession,
  ScanSession,
} from "../../services/scanSession";

type ScanMode = "camera" | "phone" | "scanner" | "manual";

export default function POSScanPage({ posMode = "sale" }: { posMode?: "sale" | "internal_use" }) {
  const navigate = useNavigate();
  const { user, hasAnyAdminRole, loading: authLoading } = useAuth();
  const { items, itemCount, total, addItemByBarcode, mode, setMode, removeItem, updateQuantity } = usePOS();

  // Set mode on mount based on prop
  React.useEffect(() => {
    setMode(posMode);
  }, [posMode, setMode]);
  const [scanMode, setScanMode] = useState<ScanMode>("camera");
  const [lastScanned, setLastScanned] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // In-memory barcode-to-product cache for instant lookups
  // Stores { product, variant? } so variant barcodes resolve correctly
  const barcodeCacheRef = useRef<Map<string, { product: Product; variant?: ProductVariant }>>(new Map());
  const [cacheReady, setCacheReady] = useState(false);

  // Phone connection state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [session, setSession] = useState<ScanSession | null>(null);
  const [isCreatingSession, setIsCreatingSession] = useState(false);

  // Redirect to admin login if not authenticated or not an admin
  useEffect(() => {
    if (!authLoading && (!user || !hasAnyAdminRole)) {
      navigate("/admin/login");
    }
  }, [user, hasAnyAdminRole, authLoading, navigate]);

  // Preload all product barcodes (including variant barcodes) into memory
  useEffect(() => {
    if (!user || !hasAnyAdminRole) return;

    const loadBarcodeCache = async () => {
      try {
        const { products } = await firestoreProductsApi.list();
        const cache = new Map<string, { product: Product; variant?: ProductVariant }>();
        for (const product of products) {
          if (product.barcode) {
            cache.set(product.barcode, { product });
          }
          // Also cache variant barcodes
          if (product.hasVariants && product.variants) {
            for (const variant of product.variants) {
              if (variant.barcode && variant.isActive) {
                cache.set(variant.barcode, { product, variant });
              }
            }
          }
        }
        barcodeCacheRef.current = cache;
        setCacheReady(true);
      } catch (err) {
        console.error("Failed to load barcode cache:", err);
        setCacheReady(true);
      }
    };

    loadBarcodeCache();
  }, [user, hasAnyAdminRole]);

  // Create session when phone mode is selected
  useEffect(() => {
    if (scanMode !== "phone") return;

    let unsubscribe: (() => void) | null = null;

    const setupSession = async () => {
      setIsCreatingSession(true);
      try {
        const newSessionId = await createScanSession();
        setSessionId(newSessionId);

        unsubscribe = subscribeToSession(newSessionId, (sessionData) => {
          setSession(sessionData);
        });
      } catch (err) {
        console.error("Failed to create session:", err);
        setError("Failed to create phone connection");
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
  }, [scanMode]);

  // Process incoming barcodes from phone
  useEffect(() => {
    if (session?.scannedBarcode && sessionId) {
      handleBarcodeDetected(session.scannedBarcode);
      clearScannedBarcode(sessionId);
    }
  }, [session?.scannedBarcode, session?.scannedAt]);

  const handleBarcodeDetected = useCallback(
    async (barcode: string) => {
      setError(null);
      setLoading(true);

      try {
        // Try in-memory cache first (instant lookup)
        let cached = barcodeCacheRef.current.get(barcode) || null;

        // Fallback to Firestore query if not in cache
        if (!cached) {
          const product = await firestoreProductsApi.getByBarcode(barcode);
          if (product) {
            // Check if barcode matches a variant
            let matchedVariant: ProductVariant | undefined;
            if (product.hasVariants && product.variants) {
              matchedVariant = product.variants.find((v) => v.barcode === barcode);
            }
            cached = { product, variant: matchedVariant };
            barcodeCacheRef.current.set(barcode, cached);
          }
        }

        if (!cached) {
          setError(`Product not found: ${barcode}`);
          return;
        }

        const { product, variant } = cached;

        // Inactive products must not be sellable at POS (covers both the cache-hit
        // and getByBarcode fallback paths, since both resolve through `cached`).
        if (product.isActive === false) {
          setError(`${product.name} is no longer available`);
          return;
        }

        const stock = variant ? variant.stockQuantity : product.stockQuantity;

        if (stock < 1) {
          const label = variant
            ? `${product.name} (${getVariantLabel(variant)})`
            : product.name;
          setError(`${label} is out of stock`);
          return;
        }

        if (variant) {
          addItemByBarcode(product, variant.id, {
            size: variant.size,
            color: variant.color,
            options: variant.options,
            price: variant.price,
            stockQuantity: variant.stockQuantity,
            barcode: variant.barcode,
          });
        } else {
          addItemByBarcode(product);
        }

        setLastScanned(product);
        setError(null);

        if (navigator.vibrate) {
          navigator.vibrate(100);
        }
      } catch (err: any) {
        console.error("Barcode lookup error:", err);
        setError(err.message || "Failed to lookup product");
      } finally {
        setLoading(false);
      }
    },
    [addItemByBarcode]
  );

  const handleDisconnectPhone = () => {
    if (sessionId) {
      deleteScanSession(sessionId);
    }
    setSessionId(null);
    setSession(null);
    setScanMode("camera");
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

  // Show loading while checking auth
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-dark-bg">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Not authenticated
  if (!user || !hasAnyAdminRole) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-dark-bg">
      {/* Header */}
      <div className="bg-white dark:bg-dark-bgSecondary shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Scan className="w-6 h-6 text-brand-primary" />
              {mode === "sale" ? "POS Scan" : "Internal Use"}
            </h1>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Scan Mode Selector */}
        <div className="grid grid-cols-4 gap-2">
          <button
            onClick={() => setScanMode("camera")}
            className={`flex flex-col items-center justify-center gap-1 py-3 rounded-lg font-medium transition-colors ${
              scanMode === "camera"
                ? "bg-brand-primary text-white"
                : "bg-white dark:bg-dark-bgSecondary text-gray-700 dark:text-gray-300"
            }`}
          >
            <Scan className="w-4 h-4" />
            <span className="text-xs">Camera</span>
          </button>
          <button
            onClick={() => setScanMode("scanner")}
            className={`flex flex-col items-center justify-center gap-1 py-3 rounded-lg font-medium transition-colors ${
              scanMode === "scanner"
                ? "bg-amber-500 text-white"
                : "bg-white dark:bg-dark-bgSecondary text-gray-700 dark:text-gray-300"
            }`}
          >
            <Zap className="w-4 h-4" />
            <span className="text-xs">Scanner</span>
          </button>
          <button
            onClick={() => setScanMode("phone")}
            className={`flex flex-col items-center justify-center gap-1 py-3 rounded-lg font-medium transition-colors ${
              scanMode === "phone"
                ? "bg-green-500 text-white"
                : "bg-white dark:bg-dark-bgSecondary text-gray-700 dark:text-gray-300"
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span className="text-xs">Phone</span>
          </button>
          <button
            onClick={() => setScanMode("manual")}
            className={`flex flex-col items-center justify-center gap-1 py-3 rounded-lg font-medium transition-colors ${
              scanMode === "manual"
                ? "bg-gray-700 text-white"
                : "bg-white dark:bg-dark-bgSecondary text-gray-700 dark:text-gray-300"
            }`}
          >
            <Keyboard className="w-4 h-4" />
            <span className="text-xs">Manual</span>
          </button>
        </div>

        {/* Camera Scanner */}
        <AnimatePresence mode="wait">
          {scanMode === "camera" && (
            <motion.div
              key="camera"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <BarcodeScanner
                onDetected={handleBarcodeDetected}
                onError={(err) => setError(err)}
                continuous={true}
                showOverlay={true}
              />
            </motion.div>
          )}

          {/* USB/Bluetooth Barcode Scanner */}
          {scanMode === "scanner" && (
            <motion.div
              key="scanner"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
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

          {/* Phone Scanner */}
          {scanMode === "phone" && (
            <motion.div
              key="phone"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden"
            >
              <div className="p-4 border-b border-gray-200 dark:border-dark-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-green-500" />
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
                    <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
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
                      Scan barcodes on your phone. Products will be added to cart automatically.
                    </p>
                    <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-3">
                      <p className="text-sm text-gray-500 dark:text-gray-400">Session</p>
                      <p className="font-mono text-gray-900 dark:text-white">{sessionId}</p>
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
                            className="w-40 h-40"
                          />
                        ) : (
                          <div className="w-40 h-40 flex items-center justify-center bg-gray-100">
                            <QrCode className="w-12 h-12 text-gray-400" />
                          </div>
                        )}
                      </div>
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      Scan with your phone
                    </h3>
                    <p className="text-gray-600 dark:text-gray-400 mb-4 text-sm">
                      Open your phone's camera and scan this QR code
                    </p>
                    {sessionId && (
                      <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-3 text-left">
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                          Or open this URL:
                        </p>
                        <p className="font-mono text-xs text-gray-700 dark:text-gray-300 break-all">
                          {getMobileUrl()}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Manual Input */}
          {scanMode === "manual" && (
            <motion.div
              key="manual"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 space-y-4"
            >
              <h2 className="font-semibold text-gray-900 dark:text-white">Manual Entry</h2>
              <ManualBarcodeInput
                onSubmit={handleBarcodeDetected}
                placeholder="Enter or scan barcode"
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-4">
            <div className="w-6 h-6 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* Error Message */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg"
          >
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
            <p className="text-red-600 dark:text-red-400">{error}</p>
          </motion.div>
        )}

        {/* Last Scanned Success */}
        {lastScanned && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg"
          >
            <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
              <Check className="w-5 h-5 text-green-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 dark:text-white truncate">
                {lastScanned.name}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Added to cart - ${lastScanned.price.toFixed(2)}
              </p>
            </div>
          </motion.div>
        )}

        {/* Cart Preview */}
        {itemCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-lg overflow-hidden"
          >
            <div className="p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-brand-primary" />
                  Cart ({itemCount} items)
                </h2>
                {mode === "sale" && (
                  <span className="text-xl font-bold text-brand-primary">${total.toFixed(2)}</span>
                )}
              </div>

              {/* Item List with Edit Controls */}
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {items.map((item) => {
                  const itemKey = item.variantId ? `${item.productId}:${item.variantId}` : item.productId;
                  const variantStr = item.options
                    ? Object.values(item.options).join(", ")
                    : [item.size, item.color].filter(Boolean).join(", ");
                  const displayName = variantStr
                    ? `${item.name} (${variantStr})`
                    : item.name;
                  return (
                    <div
                      key={itemKey}
                      className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-dark-border last:border-0"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <Package className="w-4 h-4 text-gray-400 flex-shrink-0" />
                        <span className="text-sm text-gray-900 dark:text-white truncate">
                          {displayName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg">
                          <button
                            onClick={() => updateQuantity(item.productId, item.quantity - 1, item.variantId)}
                            className="p-1.5 hover:bg-gray-200 dark:hover:bg-dark-bg rounded-l-lg transition-colors"
                          >
                            <Minus className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                          </button>
                          <span className="w-8 text-center text-sm font-medium text-gray-900 dark:text-white">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.productId, item.quantity + 1, item.variantId)}
                            disabled={item.quantity >= item.maxStock}
                            className="p-1.5 hover:bg-gray-200 dark:hover:bg-dark-bg rounded-r-lg transition-colors
                                     disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                          </button>
                        </div>
                        {mode === "sale" && (
                          <span className="text-sm font-medium text-gray-900 dark:text-white w-16 text-right">
                            ${(item.price * item.quantity).toFixed(2)}
                          </span>
                        )}
                        <button
                          onClick={() => removeItem(item.productId, item.variantId)}
                          className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Checkout Button */}
            <button
              onClick={() =>
                navigate(mode === "sale" ? "/pos/payment" : "/pos/internal-use")
              }
              className={`w-full py-4 font-semibold flex items-center justify-center gap-2 transition-colors ${
                mode === "sale"
                  ? "bg-brand-primary text-white hover:bg-opacity-90"
                  : "bg-amber-500 text-white hover:bg-amber-600"
              }`}
            >
              {mode === "sale" ? "Proceed to Payment" : "Complete Internal Use"}
              <ChevronRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
