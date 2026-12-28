import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Search,
  Filter,
  Eye,
  Package,
  Truck,
  CheckCircle,
  Clock,
  XCircle,
  ChevronRight,
  ShoppingCart,
  CreditCard,
  Banknote,
  RefreshCw,
  MapPin,
  Smartphone,
  AlertTriangle,
} from "lucide-react";
import { firestoreOrdersApi, Order, isPickupOrder } from "../../services/firestoreOrders";
import { ordersApi, shipstationApi } from "../../services/api";

const statusColors: Record<string, string> = {
  pending: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400",
  processing: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400",
  packed: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400",
  shipped: "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400",
  delivered: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400",
  handed_over: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400",
  cancelled: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
};

const paymentStatusColors: Record<string, string> = {
  pending: "text-amber-600",
  paid: "text-green-600",
  failed: "text-red-600",
  refunded: "text-purple-600",
  partially_paid: "text-orange-600",
};

const orderTypeIcons = {
  online: ShoppingCart,
  in_person: CreditCard,
  internal_use: Package,
};

export default function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState(searchParams.get("payment") || "");
  const [typeFilter, setTypeFilter] = useState(searchParams.get("type") || "");
  const [unpaidFlaggedOnly, setUnpaidFlaggedOnly] = useState(searchParams.get("flagged") === "1");
  const [shipModalOrderId, setShipModalOrderId] = useState<string | null>(null);
  const [shipTrackingUrl, setShipTrackingUrl] = useState("");
  const [shipTrackingNumber, setShipTrackingNumber] = useState("");
  const [shipping, setShipping] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, [statusFilter, paymentStatusFilter, typeFilter, unpaidFlaggedOnly]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const data = await firestoreOrdersApi.list({
        fulfillmentStatus: statusFilter || undefined,
        paymentStatus: paymentStatusFilter || undefined,
        orderType: typeFilter || undefined,
        unpaidBalanceFlaggedOnly: unpaidFlaggedOnly || undefined,
      });
      setOrders(data.orders);
    } catch (error) {
      console.error("Failed to fetch orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    // For "shipped" status, open the tracking modal instead of direct update
    if (newStatus === "shipped") {
      setShipModalOrderId(orderId);
      return;
    }
    // Optimistic update
    setOrders(
      orders.map((order) =>
        order.id === orderId ? { ...order, fulfillmentStatus: newStatus as Order["fulfillmentStatus"] } : order
      )
    );
    // Use backend API for handed_over (sends email), direct Firestore for others
    if (newStatus === "handed_over") {
      ordersApi.updateStatus(orderId, newStatus).catch(() => {
        fetchOrders();
      });
    } else {
      firestoreOrdersApi.updateStatus(orderId, newStatus).catch(() => {
        fetchOrders();
      });
    }
  };

  const handleConfirmShip = async () => {
    if (!shipModalOrderId) return;
    try {
      setShipping(true);
      const trackUrl = shipTrackingUrl.trim() || undefined;
      const trackNum = shipTrackingNumber.trim() || undefined;
      await ordersApi.updateStatus(shipModalOrderId, "shipped", trackNum, trackUrl);
      setOrders(
        orders.map((order) =>
          order.id === shipModalOrderId
            ? { ...order, fulfillmentStatus: "shipped" as Order["fulfillmentStatus"], trackingUrl: trackUrl, trackingNumber: trackNum }
            : order
        )
      );
      setShipModalOrderId(null);
      setShipTrackingUrl("");
      setShipTrackingNumber("");
    } catch (err) {
      console.error("Failed to ship order:", err);
    } finally {
      setShipping(false);
    }
  };

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.orderNumber.toLowerCase().includes(search.toLowerCase()) ||
      order.customerName?.toLowerCase().includes(search.toLowerCase()) ||
      order.customerEmail?.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return Clock;
      case "processing":
      case "packed":
        return Package;
      case "shipped":
        return Truck;
      case "delivered":
      case "handed_over":
        return CheckCircle;
      case "cancelled":
        return XCircle;
      default:
        return Clock;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Orders</h1>
          <p className="text-gray-500 dark:text-gray-400">
            Manage and fulfill customer orders
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              try {
                const dryRun = await shipstationApi.backfill(true);
                const candidates = dryRun.ordersCandidates + dryRun.enrollmentsCandidates + dryRun.partnerKitsCandidates;
                if (candidates === 0) {
                  alert(`No missed shipments to backfill in ${dryRun.environment}.`);
                  return;
                }
                const proceed = window.confirm(
                  `Backfill missed ShipStation shipments in ${dryRun.environment}?\n\n` +
                  `Candidates:\n` +
                  `  • Orders: ${dryRun.ordersCandidates}\n` +
                  `  • Enrollment kits: ${dryRun.enrollmentsCandidates}\n` +
                  `  • Partner kits: ${dryRun.partnerKitsCandidates}\n\n` +
                  `Customer emails will NOT be sent. CRM activity logs and order status will update.`
                );
                if (!proceed) return;
                const result = await shipstationApi.backfill(false);
                alert(
                  `Backfill complete (${result.environment}).\n\n` +
                  `Orders: ${result.ordersBackfilled}/${result.ordersCandidates}\n` +
                  `Enrollment kits: ${result.enrollmentsBackfilled}/${result.enrollmentsCandidates}\n` +
                  `Partner kits: ${result.partnerKitsBackfilled}/${result.partnerKitsCandidates}\n` +
                  `Shipments recorded: ${result.shipmentsRecorded}\n` +
                  `Status synced (no tracking data): ${result.statusOnlyShipped} shipped, ${result.statusOnlyCancelled} cancelled\n` +
                  (result.errors.length ? `Errors: ${result.errors.length} (see console)` : "No errors")
                );
                if (result.errors.length) console.warn("ShipStation backfill errors:", result.errors);
                fetchOrders();
              } catch (err) {
                console.error("ShipStation backfill failed:", err);
                alert("ShipStation backfill failed: " + (err instanceof Error ? err.message : String(err)));
              }
            }}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border
                     text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
            title="Pull missed ShipStation shipments into Firestore (silent — no customer emails)"
          >
            <Truck className="w-4 h-4" />
            Backfill Shipments
          </button>
          <button
            onClick={fetchOrders}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border
                     text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by order #, customer name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setSearchParams((prev) => {
              if (e.target.value) prev.set("status", e.target.value);
              else prev.delete("status");
              return prev;
            });
          }}
          className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="packed">Packed</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="handed_over">Handed Over</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select
          value={paymentStatusFilter}
          onChange={(e) => {
            setPaymentStatusFilter(e.target.value);
            setSearchParams((prev) => {
              if (e.target.value) prev.set("payment", e.target.value);
              else prev.delete("payment");
              return prev;
            });
          }}
          className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary"
        >
          <option value="">All Payments</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="partially_paid">Partially Paid</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setSearchParams((prev) => {
              if (e.target.value) prev.set("type", e.target.value);
              else prev.delete("type");
              return prev;
            });
          }}
          className="px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgSecondary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary"
        >
          <option value="">All Types</option>
          <option value="online">Online</option>
          <option value="in_person">In Person</option>
          <option value="internal_use">Internal Use</option>
        </select>
        <button
          type="button"
          onClick={() => {
            const next = !unpaidFlaggedOnly;
            setUnpaidFlaggedOnly(next);
            setSearchParams((prev) => {
              if (next) prev.set("flagged", "1");
              else prev.delete("flagged");
              return prev;
            });
          }}
          className={`px-4 py-2 border rounded-lg flex items-center gap-2 text-sm font-medium transition-colors ${
            unpaidFlaggedOnly
              ? "bg-red-600 border-red-600 text-white hover:bg-red-700"
              : "bg-white dark:bg-dark-bgSecondary border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:bg-red-50 dark:hover:bg-red-900/20"
          }`}
          title="Show only orders with an unpaid card balance flagged for admin review (7+ days past edit)"
        >
          <AlertTriangle className="w-4 h-4" />
          Flagged Balance
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Pending"
          count={orders.filter((o) => o.fulfillmentStatus === "pending").length}
          color="amber"
        />
        <StatCard
          label="Processing"
          count={orders.filter((o) => ["processing", "packed"].includes(o.fulfillmentStatus)).length}
          color="blue"
        />
        <StatCard
          label="Shipped"
          count={orders.filter((o) => o.fulfillmentStatus === "shipped").length}
          color="indigo"
        />
        <StatCard
          label="Completed"
          count={orders.filter((o) => o.fulfillmentStatus === "delivered" || o.fulfillmentStatus === "handed_over").length}
          color="green"
        />
      </div>

      {/* Orders List */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12">
            <ShoppingCart className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-4" />
            <p className="text-gray-500 dark:text-gray-400">No orders found</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-dark-border">
            {filteredOrders.map((order) => {
              const StatusIcon = getStatusIcon(order.fulfillmentStatus);
              const TypeIcon = orderTypeIcons[order.orderType] || ShoppingCart;

              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-4 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary transition-colors"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      {/* Order Type Icon */}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          order.orderType === "online"
                            ? "bg-blue-100 dark:bg-blue-900/30"
                            : order.orderType === "in_person"
                            ? "bg-green-100 dark:bg-green-900/30"
                            : "bg-amber-100 dark:bg-amber-900/30"
                        }`}
                      >
                        <TypeIcon
                          className={`w-5 h-5 ${
                            order.orderType === "online"
                              ? "text-blue-600"
                              : order.orderType === "in_person"
                              ? "text-green-600"
                              : "text-amber-600"
                          }`}
                        />
                      </div>

                      {/* Order Info */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-gray-900 dark:text-white">
                            {order.orderNumber}
                          </p>
                          <span
                            className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                              statusColors[order.fulfillmentStatus] || statusColors.pending
                            }`}
                          >
                            {order.fulfillmentStatus === "handed_over" ? "Handed Over" : order.fulfillmentStatus}
                          </span>
                          {order.unpaidBalanceFlagged && (
                            <span
                              className="px-2 py-0.5 text-xs font-medium rounded-full bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 flex items-center gap-1"
                              title={`Unpaid balance of $${(order.balanceDue ?? 0).toFixed(2)} — customer has not paid after 7+ days`}
                            >
                              <AlertTriangle className="w-3 h-3" />
                              Unpaid
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                          {order.customerName || "Walk-in"} - {order.items.length} item
                          {order.items.length !== 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Payment Info */}
                      <div className="hidden sm:block text-right">
                        <p className="font-semibold text-gray-900 dark:text-white">
                          ${order.total.toFixed(2)}
                        </p>
                        <p className={`text-sm flex items-center justify-end gap-1 ${paymentStatusColors[order.paymentStatus]}`}>
                          {order.paymentMethod === "card" ? (
                            <CreditCard className="w-3 h-3" />
                          ) : order.paymentMethod === "zelle" ? (
                            <Smartphone className="w-3 h-3" />
                          ) : order.paymentMethod === "cash_on_pickup" ? (
                            <MapPin className="w-3 h-3" />
                          ) : (
                            <Banknote className="w-3 h-3" />
                          )}
                          {order.paymentStatus === "partially_paid" ? "Balance Due" : order.paymentMethod === "zelle" && order.paymentStatus === "pending" ? "Zelle Pending" : order.paymentMethod === "cash_on_pickup" && order.paymentStatus === "pending" ? "Pickup" : order.paymentStatus}
                        </p>
                      </div>

                      {/* Quick Actions */}
                      {order.fulfillmentStatus === "pending" && (order.paymentStatus === "paid" || isPickupOrder(order)) && (
                        <button
                          onClick={() => handleStatusChange(order.id, "processing")}
                          className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          Start
                        </button>
                      )}
                      {order.fulfillmentStatus === "processing" && (
                        <button
                          onClick={() => handleStatusChange(order.id, "packed")}
                          className="px-3 py-1 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                        >
                          Pack
                        </button>
                      )}
                      {order.fulfillmentStatus === "packed" && isPickupOrder(order) && (
                        <button
                          onClick={() => handleStatusChange(order.id, "handed_over")}
                          className="px-3 py-1 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700"
                        >
                          Hand Over
                        </button>
                      )}
                      {order.fulfillmentStatus === "packed" && !isPickupOrder(order) && (
                        <button
                          onClick={() => handleStatusChange(order.id, "shipped")}
                          className="px-3 py-1 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                        >
                          Ship
                        </button>
                      )}

                      {/* View Details */}
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg"
                      >
                        <ChevronRight className="w-5 h-5 text-gray-400" />
                      </Link>
                    </div>
                  </div>

                  {/* Order Items Preview */}
                  <div className="mt-3 ml-14 flex flex-wrap gap-2">
                    {order.items.slice(0, 3).map((item, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 text-xs bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 rounded"
                      >
                        {item.name} x{item.quantity}
                      </span>
                    ))}
                    {order.items.length > 3 && (
                      <span className="px-2 py-1 text-xs text-gray-500 dark:text-gray-400">
                        +{order.items.length - 3} more
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ship Order Modal */}
      {shipModalOrderId && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-xl w-full max-w-md p-6"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-full flex items-center justify-center">
                <Truck className="w-5 h-5 text-indigo-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Ship Order</h3>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
              Enter tracking details. The customer will receive a shipping notification email.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Tracking URL
                </label>
                <input
                  type="url"
                  value={shipTrackingUrl}
                  onChange={(e) => setShipTrackingUrl(e.target.value)}
                  placeholder="https://track.carrier.com/..."
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm
                           focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Tracking Number <span className="text-gray-400">(optional)</span>
                </label>
                <input
                  type="text"
                  value={shipTrackingNumber}
                  onChange={(e) => setShipTrackingNumber(e.target.value)}
                  placeholder="e.g. 1Z999AA10123456784"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm
                           focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => { setShipModalOrderId(null); setShipTrackingUrl(""); setShipTrackingNumber(""); }}
                className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmShip}
                disabled={shipping}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm font-medium"
              >
                {shipping && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                Confirm Ship
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: "amber" | "blue" | "indigo" | "green";
}) {
  const colorClasses = {
    amber: "bg-amber-100 dark:bg-amber-900/30 text-amber-600",
    blue: "bg-blue-100 dark:bg-blue-900/30 text-blue-600",
    indigo: "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600",
    green: "bg-green-100 dark:bg-green-900/30 text-green-600",
  };

  return (
    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4 shadow-sm">
      <div
        className={`inline-flex items-center justify-center w-10 h-10 rounded-lg mb-3 ${colorClasses[color]}`}
      >
        <span className="text-lg font-bold">{count}</span>
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  );
}
