import { useState } from "react";
import { motion } from "framer-motion";
import {
  Package,
  Truck,
  ExternalLink,
  Copy,
  RefreshCw,
  Upload,
  CheckCircle,
  Clock,
} from "lucide-react";
import { shipstationApi } from "@/services/api";
import { useToast } from "@/contexts/ToastContext";
import { CARRIER_DISPLAY_NAMES, buildTrackingUrl } from "@/types/shipstation";
import type { Order } from "@/services/firestoreOrders";

interface Props {
  order: Order;
  onRefresh: () => void;
}

export default function ShipStationPanel({ order, onRefresh }: Props) {
  const toast = useToast();
  const [pushing, setPushing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Only show for online orders with shipping address
  if (!order.shippingAddress || order.orderType !== "online") return null;

  const isSynced = !!order.shipStationPushedAt;
  const hasShipments = order.shipments.length > 0;

  const handlePush = async () => {
    try {
      setPushing(true);
      const result = await shipstationApi.push(order.id);
      toast.success("ShipStation Sync", result.message);
      onRefresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to push to ShipStation";
      toast.error("ShipStation Error", message);
    } finally {
      setPushing(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      const result = await shipstationApi.refresh(order.id);
      toast.success("ShipStation Sync", result.message);
      onRefresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to refresh shipments";
      toast.error("ShipStation Error", message);
    } finally {
      setRefreshing(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copied", "Tracking number copied to clipboard");
  };

  const getCarrierDisplayName = (carrierCode: string): string => {
    return CARRIER_DISPLAY_NAMES[carrierCode?.toLowerCase()] || carrierCode || "Carrier";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-dark-border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Package className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          <h3 className="font-semibold text-gray-900 dark:text-white">ShipStation</h3>
          {isSynced ? (
            <span className="flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400">
              <CheckCircle className="w-3 h-3" />
              Synced
            </span>
          ) : (
            <span className="flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400">
              <Clock className="w-3 h-3" />
              Not Synced
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isSynced && (
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-200 dark:border-dark-border
                       text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary
                       disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
              Sync Latest
            </button>
          )}
          {!isSynced && (
            <button
              onClick={handlePush}
              disabled={pushing}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-brand-primary text-white
                       rounded-lg hover:bg-opacity-90 disabled:opacity-50 transition-colors"
            >
              {pushing ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              Push to ShipStation
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {/* ShipStation Order ID reference */}
        {order.shipStationOrderId && (
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
            ShipStation Order ID: {order.shipStationOrderId}
            {order.shipStationStatus && (
              <span className="ml-2 text-gray-400 dark:text-gray-500">
                Status: {order.shipStationStatus}
              </span>
            )}
          </p>
        )}

        {/* Shipments list */}
        {hasShipments ? (
          <div className="space-y-3">
            {order.shipments.map((shipment, idx) => {
              const carrierDisplay = getCarrierDisplayName(shipment.carrierCode);
              const trackingUrl = shipment.trackingUrl || buildTrackingUrl(shipment.carrierCode, shipment.trackingNumber);

              return (
                <motion.div
                  key={shipment.shipStationShipmentId || idx}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg"
                >
                  <Truck className="w-5 h-5 text-brand-primary mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 text-xs font-medium rounded bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
                        {carrierDisplay}
                      </span>
                      {order.shipments.length > 1 && (
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          Shipment {idx + 1} of {order.shipments.length}
                        </span>
                      )}
                      {shipment.shipDate && (
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {new Date(shipment.shipDate).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <code className="text-sm font-mono text-gray-900 dark:text-white truncate">
                        {shipment.trackingNumber}
                      </code>
                      <button
                        onClick={() => copyToClipboard(shipment.trackingNumber)}
                        className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded"
                        title="Copy tracking number"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-2 text-sm text-brand-primary hover:underline font-medium"
                    >
                      Track Package
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : isSynced ? (
          <div className="text-center py-6 text-gray-500 dark:text-gray-400">
            <Truck className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Awaiting shipment</p>
            <p className="text-xs mt-1">Order has been pushed to ShipStation. Tracking will appear here once shipped.</p>
          </div>
        ) : (
          <div className="text-center py-6 text-gray-500 dark:text-gray-400">
            <Upload className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Push this order to ShipStation to begin fulfillment</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}
