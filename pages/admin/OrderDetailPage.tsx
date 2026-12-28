import React, { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Package,
  Truck,
  CheckCircle,
  Clock,
  XCircle,
  CreditCard,
  Banknote,
  User,
  Mail,
  Phone,
  MapPin,
  ShoppingCart,
  RefreshCw,
  Smartphone,
  Pencil,
  History,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Send,
  DollarSign,
  HandCoins,
} from "lucide-react";
import { firestoreOrdersApi, Order, isPickupOrder } from "../../services/firestoreOrders";
import type { OrderItem } from "@/services/firestoreOrders";
import { ordersApi, paymentsApi } from "../../services/api";
import { useToast } from "../../contexts/ToastContext";
import ShipStationPanel from "@/components/admin/orders/ShipStationPanel";
import OrderItemsEditor from "@/components/admin/orders/OrderItemsEditor";
import { validatePhoneNumber } from "@/services/phoneValidation";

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
  pending: "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400",
  paid: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400",
  failed: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
  refunded: "bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400",
  partially_paid: "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400",
};

const statusDisplayNames: Record<string, string> = {
  pending: "Pending",
  processing: "Processing",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  handed_over: "Handed Over",
  cancelled: "Cancelled",
};

export default function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTrackingInput, setShowTrackingInput] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [markingPaid, setMarkingPaid] = useState(false);
  const [isEditingItems, setIsEditingItems] = useState(false);
  const [editedItems, setEditedItems] = useState<OrderItem[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [showEditHistory, setShowEditHistory] = useState(false);
  const [resendingLink, setResendingLink] = useState(false);
  const [resolvingBalance, setResolvingBalance] = useState(false);
  const [showWaiveConfirm, setShowWaiveConfirm] = useState(false);
  const [waiveNote, setWaiveNote] = useState("");
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [custForm, setCustForm] = useState({ customerName: "", customerEmail: "", customerPhone: "", reason: "" });

  useEffect(() => {
    if (orderId) {
      fetchOrder();
    }
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await firestoreOrdersApi.get(orderId!);
      setOrder(data);
    } catch (err: any) {
      setError(err.message || "Failed to fetch order");
    } finally {
      setLoading(false);
    }
  };

  const startEditingCustomer = () => {
    if (!order) return;
    setCustForm({
      customerName: order.customerName || "",
      customerEmail: order.customerEmail || "",
      customerPhone: order.customerPhone || "",
      reason: "",
    });
    setIsEditingCustomer(true);
  };

  const handleSaveCustomer = async () => {
    if (!order) return;
    const name = custForm.customerName.trim();
    const email = custForm.customerEmail.trim();
    const phone = custForm.customerPhone.trim();
    if (!name) {
      toast.error("Name required", "Customer name cannot be empty");
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Invalid email", "Please enter a valid email address");
      return;
    }
    // Clearing the phone stays allowed; a non-empty one must be valid. Catches
    // the junk value locally so the admin gets a specific message instead of a
    // generic 400 from the server.
    if (phone) {
      const match = phone.match(/^(\+\d{1,3})\s*(.*)$/);
      const result = match
        ? validatePhoneNumber(match[2], match[1])
        : validatePhoneNumber(phone, "+1");
      if (!result.isValid) {
        toast.error("Invalid phone", result.error || "Please enter a valid phone number");
        return;
      }
    }
    try {
      setSavingCustomer(true);
      await ordersApi.updateCustomer(order.id, {
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        reason: custForm.reason.trim() || undefined,
      });
      setOrder({ ...order, customerName: name, customerEmail: email, customerPhone: phone });
      setIsEditingCustomer(false);
      toast.success("Customer updated", "Order customer details saved");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update customer details";
      toast.error("Update failed", message);
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!order) return;

    // If transitioning to shipped, show tracking input first
    if (newStatus === "shipped" && !showTrackingInput) {
      // Pre-fill from latest ShipStation shipment if available
      if (order.shipments.length > 0) {
        const latest = order.shipments[order.shipments.length - 1];
        setTrackingNumber(latest.trackingNumber || "");
        setTrackingUrl(latest.trackingUrl || "");
      }
      setShowTrackingInput(true);
      return;
    }

    try {
      setUpdating(true);
      const tracking = newStatus === "shipped" ? trackingNumber.trim() || undefined : undefined;
      const trackUrl = newStatus === "shipped" ? trackingUrl.trim() || undefined : undefined;
      // Use backend API for shipped/handed_over status (sends email), direct Firestore for others
      if (newStatus === "shipped" || newStatus === "handed_over") {
        await ordersApi.updateStatus(order.id, newStatus, tracking, trackUrl);
      } else {
        await firestoreOrdersApi.updateStatus(order.id, newStatus as Order["fulfillmentStatus"], tracking);
      }
      setOrder({
        ...order,
        fulfillmentStatus: newStatus as Order["fulfillmentStatus"],
        ...(tracking ? { trackingNumber: tracking } : {}),
        ...(trackUrl ? { trackingUrl: trackUrl } : {}),
      });
      setShowTrackingInput(false);
      setTrackingNumber("");
      setTrackingUrl("");
    } catch (err: unknown) {
      console.error("Failed to update status:", err);
      const message = err instanceof Error ? err.message : "Failed to update status";
      toast.error("Status Update Failed", message);
    } finally {
      setUpdating(false);
    }
  };

  const getStatusFlow = () => {
    if (!order) return ["pending", "processing", "packed", "shipped", "delivered"];
    return isPickupOrder(order)
      ? ["pending", "processing", "packed", "handed_over"]
      : ["pending", "processing", "packed", "shipped", "delivered"];
  };

  const isShipStationManaged = !!(order?.shippingAddress && order?.orderType === "online" &&
    order?.paymentMethod !== "cash_on_pickup" && order?.paymentMethod !== "zelle");

  const getNextStatus = () => {
    if (!order) return null;
    const flow = getStatusFlow();
    const currentIndex = flow.indexOf(order.fulfillmentStatus);
    if (currentIndex === -1 || currentIndex === flow.length - 1) return null;
    const next = flow[currentIndex + 1];
    // For ShipStation-managed orders, stop manual progression at "packed" —
    // "shipped" and "delivered" are set automatically by the ShipStation webhook
    if (isShipStationManaged && (next === "shipped" || next === "delivered")) return null;
    return next;
  };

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

  const handleCancelOrder = async () => {
    if (!order || !cancelReason.trim()) return;
    try {
      setCancelling(true);
      await ordersApi.updateStatus(order.id, "cancelled", undefined, undefined, cancelReason.trim());
      setOrder({ ...order, fulfillmentStatus: "cancelled", cancellationReason: cancelReason.trim() });
      setShowCancelConfirm(false);
      setCancelReason("");
    } catch (err: unknown) {
      console.error("Failed to cancel order:", err);
      const message = err instanceof Error ? err.message : "Failed to cancel order";
      toast.error("Cancel Failed", message);
    } finally {
      setCancelling(false);
    }
  };

  const [undoing, setUndoing] = useState(false);

  const handleUndoCancel = async () => {
    if (!order) return;
    try {
      setUndoing(true);
      await ordersApi.updateStatus(order.id, "pending", undefined, undefined, undefined);
      setOrder({ ...order, fulfillmentStatus: "pending" });
    } catch (err: unknown) {
      console.error("Failed to undo cancellation:", err);
      const message = err instanceof Error ? err.message : "Failed to undo cancellation";
      toast.error("Undo Failed", message);
    } finally {
      setUndoing(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!order) return;
    try {
      setMarkingPaid(true);
      await paymentsApi.markPickupPaid(order.id);
      setOrder({ ...order, paymentStatus: "paid" });
    } catch (err: unknown) {
      console.error("Failed to mark as paid:", err);
      const message = err instanceof Error ? err.message : "Failed to mark as paid";
      toast.error("Payment Failed", message);
    } finally {
      setMarkingPaid(false);
    }
  };

  const handleSaveEditedItems = async (items: OrderItem[], reason: string) => {
    if (!order) return;
    try {
      setSavingEdit(true);
      const result = await ordersApi.editItems(order.id, {
        items,
        editReason: reason,
        expectedUpdatedAt: new Date(order.updatedAt!).getTime(),
      });

      if (result.additionalPaymentCreated) {
        toast.success(
          "Order Updated — Payment Link Sent",
          `Balance of $${(result.balanceDue ?? result.priceDifference).toFixed(2)} due. A payment link has been emailed to the customer.`
        );
      } else if (result.priceDifference < 0 && order.paymentMethod === "card" && order.paymentStatus === "paid") {
        toast.success(
          "Order Updated",
          `Total decreased by $${Math.abs(result.priceDifference).toFixed(2)}. Consider issuing a refund.`
        );
      } else if (result.priceDifference > 0) {
        toast.success(
          "Order Updated",
          `Total increased by $${result.priceDifference.toFixed(2)}. Collect additional payment separately.`
        );
      } else {
        toast.success("Order Updated", "Items have been updated successfully.");
      }

      if (result.shipStationWarning) {
        toast.error("ShipStation Warning", result.shipStationWarning);
      }

      setIsEditingItems(false);
      setEditedItems([]);
      await fetchOrder();
    } catch (err: unknown) {
      if (err instanceof Error && "status" in err && (err as any).status === 409) {
        toast.error("Conflict", "Order was modified by another user. Refreshing...");
        await fetchOrder();
        setIsEditingItems(false);
      } else {
        const message = err instanceof Error ? err.message : "Failed to update order items";
        toast.error("Edit Failed", message);
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResendPaymentLink = async () => {
    if (!order) return;
    try {
      setResendingLink(true);
      await ordersApi.getPaymentLink(order.id);
      toast.success("Payment Link Sent", "A new payment link has been emailed to the customer.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to send payment link";
      toast.error("Failed to Send Link", message);
    } finally {
      setResendingLink(false);
    }
  };

  const handleResolveBalance = async (resolution: "paid_cash" | "paid_other" | "waived", note?: string) => {
    if (!order) return;
    try {
      setResolvingBalance(true);
      await paymentsApi.resolveBalance(order.id, resolution, note);
      const label = resolution === "paid_cash" ? "Cash payment" : resolution === "paid_other" ? "Other payment" : "Balance waived";
      toast.success("Balance Resolved", `${label} recorded. Order is now fully paid.`);
      setShowWaiveConfirm(false);
      setWaiveNote("");
      await fetchOrder();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to resolve balance";
      toast.error("Resolution Failed", message);
    } finally {
      setResolvingBalance(false);
    }
  };

  const canEditItems = order &&
    (order.fulfillmentStatus === "pending" ||
     order.fulfillmentStatus === "processing" ||
     order.fulfillmentStatus === "packed") &&
    order.orderType !== "internal_use";

  const canCancel = order && order.fulfillmentStatus !== "delivered" && order.fulfillmentStatus !== "handed_over" && order.fulfillmentStatus !== "cancelled";

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-6">
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Orders
        </Link>
        <div className="bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 p-6 rounded-xl text-center">
          <p>{error || "Order not found"}</p>
        </div>
      </div>
    );
  }

  const StatusIcon = getStatusIcon(order.fulfillmentStatus);
  const nextStatus = getNextStatus();
  const statusFlow = getStatusFlow();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            to="/admin/orders"
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {order.orderNumber}
            </h1>
            <p className="text-gray-500 dark:text-gray-400">
              {order.createdAt ? new Date(order.createdAt).toLocaleString() : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canCancel && (
            <button
              onClick={() => setShowCancelConfirm(true)}
              className="flex items-center gap-2 px-4 py-2 border border-red-300 dark:border-red-700
                       text-red-600 dark:text-red-400 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
            >
              <XCircle className="w-4 h-4" />
              Cancel Order
            </button>
          )}
          {canEditItems && (
            <button
              onClick={() => {
                setEditedItems([...order.items]);
                setIsEditingItems(true);
              }}
              className="flex items-center gap-2 px-4 py-2 border border-brand-primary
                       text-brand-primary rounded-lg hover:bg-brand-primary/10"
            >
              <Pencil className="w-4 h-4" />
              Edit Items
            </button>
          )}
          {order.fulfillmentStatus === "cancelled" && (
            <button
              onClick={handleUndoCancel}
              disabled={undoing}
              className="flex items-center gap-2 px-4 py-2 bg-amber-500 text-white
                       rounded-lg hover:bg-amber-600 disabled:opacity-50"
            >
              {undoing ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              Undo Cancellation
            </button>
          )}
          <button
            onClick={fetchOrder}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-dark-border
                     text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          {(order.paymentMethod === "cash_on_pickup" || order.paymentMethod === "zelle") && order.paymentStatus === "pending" && (
            <button
              onClick={handleMarkPaid}
              disabled={markingPaid}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white
                       rounded-lg hover:bg-green-700 disabled:opacity-50"
            >
              {markingPaid ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : order.paymentMethod === "zelle" ? (
                <Smartphone className="w-4 h-4" />
              ) : (
                <Banknote className="w-4 h-4" />
              )}
              Mark as Paid
            </button>
          )}
          {nextStatus && (order.paymentStatus === "paid" || order.paymentStatus === "partially_paid" || order.paymentMethod === "cash_on_pickup" || order.paymentMethod === "zelle") && (
            <div className="flex items-center gap-2">
              {showTrackingInput && (
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    type="url"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    readOnly={order.shipments.length > 0}
                    placeholder="Tracking URL (e.g. https://track.carrier.com/...)"
                    className={`px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent w-full sm:w-72
                             ${order.shipments.length > 0 ? "opacity-75 cursor-not-allowed" : ""}`}
                  />
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    readOnly={order.shipments.length > 0}
                    placeholder="Tracking # (optional)"
                    className={`px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent w-full sm:w-44
                             ${order.shipments.length > 0 ? "opacity-75 cursor-not-allowed" : ""}`}
                  />
                  <button
                    onClick={() => { setShowTrackingInput(false); setTrackingNumber(""); setTrackingUrl(""); }}
                    className="px-3 py-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 text-sm"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <button
                onClick={() => handleStatusChange(nextStatus)}
                disabled={updating}
                className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white
                         rounded-lg hover:bg-opacity-90 disabled:opacity-50"
              >
                {updating && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                {showTrackingInput ? "Confirm Ship" : `Mark as ${statusDisplayNames[nextStatus] || nextStatus}`}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid sm:grid-cols-2 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 dark:text-white">Fulfillment Status</h3>
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${statusColors[order.fulfillmentStatus]}`}>
              <StatusIcon className="w-5 h-5" />
            </div>
          </div>
          <span className={`px-3 py-1 text-sm font-medium rounded-full ${statusColors[order.fulfillmentStatus] || statusColors.pending}`}>
            {statusDisplayNames[order.fulfillmentStatus] || order.fulfillmentStatus}
          </span>
          {isShipStationManaged && order.fulfillmentStatus === "packed" && !order.shipStationPushedAt && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              Push to ShipStation below to begin shipping.
            </p>
          )}
          {isShipStationManaged && order.fulfillmentStatus === "packed" && order.shipStationPushedAt && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              Shipping &amp; tracking are managed by ShipStation.
            </p>
          )}

          {/* Status Timeline */}
          <div className="mt-4 flex items-center gap-2">
            {statusFlow.map((status, idx) => {
              const currentIdx = statusFlow.indexOf(order.fulfillmentStatus);
              const isComplete = idx <= currentIdx;
              const isCurrent = idx === currentIdx;
              return (
                <React.Fragment key={status}>
                  <div
                    className={`w-3 h-3 rounded-full ${
                      isComplete
                        ? isCurrent
                          ? "bg-brand-primary"
                          : "bg-green-500"
                        : "bg-gray-300 dark:bg-gray-600"
                    }`}
                  />
                  {idx < statusFlow.length - 1 && (
                    <div
                      className={`flex-1 h-0.5 ${
                        idx < currentIdx ? "bg-green-500" : "bg-gray-300 dark:bg-gray-600"
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between text-xs text-gray-500 dark:text-gray-400">
            {statusFlow.map((status) => (
              <span key={status}>{statusDisplayNames[status] || status}</span>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 dark:text-white">Payment</h3>
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${paymentStatusColors[order.paymentStatus]}`}>
              {order.paymentMethod === "card" ? (
                <CreditCard className="w-5 h-5" />
              ) : order.paymentMethod === "zelle" ? (
                <Smartphone className="w-5 h-5" />
              ) : order.paymentMethod === "cash_on_pickup" ? (
                <MapPin className="w-5 h-5" />
              ) : (
                <Banknote className="w-5 h-5" />
              )}
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-gray-400">Status</span>
              <span className={`px-3 py-1 text-sm font-medium rounded-full ${paymentStatusColors[order.paymentStatus]}`}>
                {order.paymentStatus.charAt(0).toUpperCase() + order.paymentStatus.slice(1)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-gray-400">Method</span>
              <span className="text-gray-900 dark:text-white capitalize">{order.paymentMethod === "zelle" ? "Zelle" : order.paymentMethod === "cash_on_pickup" ? "Pay at Pickup" : order.paymentMethod}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-gray-400">Total</span>
              <span className="text-2xl font-bold text-gray-900 dark:text-white">
                ${order.total.toFixed(2)}
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Partially Paid Warning Banner */}
      {order.paymentStatus === "partially_paid" && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl p-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="font-semibold text-orange-800 dark:text-orange-300">
                Outstanding Balance
              </h3>
              <p className="text-sm text-orange-700 dark:text-orange-400 mt-1">
                Customer has an outstanding balance of <strong>${(order.balanceDue ?? 0).toFixed(2)}</strong>
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-sm">
                <span className="text-orange-700 dark:text-orange-400">
                  Paid: <strong>${(order.amountPaid ?? 0).toFixed(2)}</strong>
                </span>
                <span className="text-orange-700 dark:text-orange-400">
                  Total: <strong>${order.total.toFixed(2)}</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                <button
                  onClick={handleResendPaymentLink}
                  disabled={resendingLink || resolvingBalance}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm bg-orange-600 text-white rounded-lg
                           hover:bg-orange-700 disabled:opacity-50 whitespace-nowrap"
                >
                  {resendingLink ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  Resend Payment Link
                </button>
                <button
                  onClick={() => handleResolveBalance("paid_cash")}
                  disabled={resolvingBalance || resendingLink}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg
                           hover:bg-green-700 disabled:opacity-50 whitespace-nowrap"
                >
                  {resolvingBalance ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <DollarSign className="w-3.5 h-3.5" />
                  )}
                  Mark Paid (Cash)
                </button>
                <button
                  onClick={() => setShowWaiveConfirm(true)}
                  disabled={resolvingBalance || resendingLink}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm border border-gray-300 dark:border-dark-border
                           text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary
                           disabled:opacity-50 whitespace-nowrap"
                >
                  <HandCoins className="w-3.5 h-3.5" />
                  Waive Balance
                </button>
              </div>
            </div>
          </div>

          {/* Waive Balance Confirmation */}
          {showWaiveConfirm && (
            <div className="mt-3 pt-3 border-t border-orange-200 dark:border-orange-800">
              <p className="text-sm text-orange-700 dark:text-orange-400 mb-2">
                Waive the remaining balance of <strong>${(order.balanceDue ?? 0).toFixed(2)}</strong>?
              </p>
              <input
                type="text"
                value={waiveNote}
                onChange={(e) => setWaiveNote(e.target.value)}
                placeholder="Reason for waiving (optional)"
                className="w-full px-3 py-2 text-sm border border-orange-300 dark:border-orange-700 rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white mb-2
                         focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => handleResolveBalance("waived", waiveNote.trim() || undefined)}
                  disabled={resolvingBalance}
                  className="px-3 py-1.5 text-sm bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50"
                >
                  {resolvingBalance ? "Waiving..." : "Confirm Waive"}
                </button>
                <button
                  onClick={() => { setShowWaiveConfirm(false); setWaiveNote(""); }}
                  className="px-3 py-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Order Items */}
        {isEditingItems ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2"
          >
            <OrderItemsEditor
              items={editedItems}
              originalItems={order.items}
              originalSubtotal={order.subtotal}
              originalTax={order.tax}
              originalTotal={order.total}
              couponCode={order.couponCode}
              saleLabel={order.saleLabel}
              saleRate={order.saleRate}
              discount={order.discount}
              shippingCost={order.shippingCost}
              onChange={setEditedItems}
              onSave={handleSaveEditedItems}
              onCancel={() => { setIsEditingItems(false); setEditedItems([]); }}
              isSaving={savingEdit}
            />
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2 bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden"
          >
            <div className="p-4 border-b border-gray-200 dark:border-dark-border">
              <h3 className="font-semibold text-gray-900 dark:text-white">Order Items</h3>
            </div>
            <div className="divide-y divide-gray-200 dark:divide-dark-border">
              {order.items.map((item, idx) => (
                <div key={idx} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg flex items-center justify-center">
                      <Package className="w-6 h-6 text-gray-400" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        ${item.price.toFixed(2)} x {item.quantity}
                      </p>
                    </div>
                  </div>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    ${(item.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bgTertiary">
              <div className="space-y-2">
                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                  <span>Subtotal</span>
                  <span>${order.subtotal.toFixed(2)}</span>
                </div>
                {!!order.discount && order.discount > 0 && (order.couponCode || order.saleLabel) && (
                  <div className="flex justify-between text-green-600 dark:text-green-400">
                    <span>{order.saleLabel ?? `Coupon (${order.couponCode})`}</span>
                    <span>-${order.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                  <span>Tax</span>
                  <span>${order.tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white pt-2 border-t border-gray-200 dark:border-dark-border">
                  <span>Total</span>
                  <span>${order.total.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Customer Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="space-y-4"
        >
          {/* Customer Details */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-gray-900 dark:text-white">Customer</h3>
              {!isEditingCustomer && (
                <button
                  onClick={startEditingCustomer}
                  className="flex items-center gap-1.5 text-sm text-brand-primary hover:underline"
                >
                  <Pencil className="w-4 h-4" /> Edit
                </button>
              )}
            </div>

            {!isEditingCustomer ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <User className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-700 dark:text-gray-300">
                    {order.customerName || "Walk-in Customer"}
                  </span>
                </div>
                {order.customerEmail && (
                  <div className="flex items-center gap-3">
                    <Mail className="w-5 h-5 text-gray-400" />
                    <span className="text-gray-700 dark:text-gray-300">{order.customerEmail}</span>
                  </div>
                )}
                {order.customerPhone && (
                  <div className="flex items-center gap-3">
                    <Phone className="w-5 h-5 text-gray-400" />
                    <span className="text-gray-700 dark:text-gray-300">{order.customerPhone}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Name</label>
                  <input
                    type="text"
                    value={custForm.customerName}
                    onChange={(e) => setCustForm({ ...custForm, customerName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Email</label>
                  <input
                    type="email"
                    value={custForm.customerEmail}
                    onChange={(e) => setCustForm({ ...custForm, customerEmail: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={custForm.customerPhone}
                    onChange={(e) => setCustForm({ ...custForm, customerPhone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Reason (optional)</label>
                  <input
                    type="text"
                    value={custForm.reason}
                    onChange={(e) => setCustForm({ ...custForm, reason: e.target.value })}
                    placeholder="e.g. fixed email typo"
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm"
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={handleSaveCustomer}
                    disabled={savingCustomer}
                    className="flex-1 px-3 py-2 rounded-lg bg-brand-primary text-white text-sm font-medium hover:opacity-90 disabled:opacity-60"
                  >
                    {savingCustomer ? "Saving…" : "Save"}
                  </button>
                  <button
                    onClick={() => setIsEditingCustomer(false)}
                    disabled={savingCustomer}
                    className="px-3 py-2 rounded-lg border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 text-sm hover:bg-gray-50 dark:hover:bg-dark-bgTertiary disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Shipping Address */}
          {order.shippingAddress && (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Shipping Address</h3>
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                <div className="text-gray-700 dark:text-gray-300">
                  <p>{order.shippingAddress.street}</p>
                  <p>
                    {order.shippingAddress.city}, {order.shippingAddress.state}{" "}
                    {order.shippingAddress.zipCode}
                  </p>
                  <p>{order.shippingAddress.country}</p>
                </div>
              </div>
              {(order.trackingNumber || order.trackingUrl) && (
                <div className="flex items-center gap-3 mt-3 pt-3 border-t border-gray-200 dark:border-dark-border">
                  <Truck className="w-5 h-5 text-brand-primary" />
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Tracking</p>
                    {order.trackingUrl ? (
                      <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer"
                         className="text-brand-primary font-medium hover:underline">
                        {order.trackingNumber || "Track Shipment"}
                      </a>
                    ) : (
                      <p className="text-gray-900 dark:text-white font-medium">{order.trackingNumber}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {isPickupOrder(order) && !order.shippingAddress && (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-4">
              <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Pickup Details</h3>
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-amber-500 mt-0.5" />
                <div className="text-gray-700 dark:text-gray-300">
                  <p className="font-medium">Local Pickup</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Customer will pick up this order in person
                  </p>
                  {order.paymentStatus === "pending" && (
                    <p className="text-sm text-amber-600 dark:text-amber-400 mt-2 font-medium">
                      Payment pending — ${order.total.toFixed(2)} due at pickup
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Order Info */}
          <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Order Info</h3>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">Type</span>
                <span className="text-gray-900 dark:text-white capitalize">
                  {order.orderType.replace("_", " ")}
                </span>
              </div>
              {order.staffName && (
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Staff</span>
                  <span className="text-gray-900 dark:text-white">{order.staffName}</span>
                </div>
              )}
              {order.notes && (
                <div className="pt-2 border-t border-gray-200 dark:border-dark-border">
                  <span className="text-gray-500 dark:text-gray-400 text-sm">Notes</span>
                  <p className="text-gray-900 dark:text-white mt-1">{order.notes}</p>
                </div>
              )}
              {order.internalUseReason && (
                <div className="pt-2 border-t border-gray-200 dark:border-dark-border">
                  <span className="text-gray-500 dark:text-gray-400 text-sm">Internal Use Reason</span>
                  <p className="text-gray-900 dark:text-white mt-1">{order.internalUseReason}</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Edit History */}
      {order.editHistory && order.editHistory.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden"
        >
          <button
            onClick={() => setShowEditHistory(!showEditHistory)}
            className="w-full p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
          >
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-gray-400" />
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Edit History ({order.editHistory.length})
              </h3>
            </div>
            {showEditHistory ? (
              <ChevronUp className="w-5 h-5 text-gray-400" />
            ) : (
              <ChevronDown className="w-5 h-5 text-gray-400" />
            )}
          </button>
          {showEditHistory && (
            <div className="border-t border-gray-200 dark:border-dark-border divide-y divide-gray-200 dark:divide-dark-border">
              {order.editHistory.map((edit, idx) => (
                <div key={edit.editId || idx} className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                      {edit.editedByName || "Admin"}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {edit.editedAt ? new Date(edit.editedAt).toLocaleString() : ""}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">{edit.reason}</p>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {edit.changes.map((change, ci) => (
                      <span
                        key={ci}
                        className={`text-xs px-2 py-1 rounded-full ${
                          change.type === "added"
                            ? "bg-green-100 dark:bg-green-900/30 text-green-600"
                            : change.type === "removed"
                            ? "bg-red-100 dark:bg-red-900/30 text-red-600"
                            : "bg-blue-100 dark:bg-blue-900/30 text-blue-600"
                        }`}
                      >
                        {change.type === "added" && `Added: ${change.productName}`}
                        {change.type === "removed" && `Removed: ${change.productName}`}
                        {change.type === "quantity_changed" &&
                          `${change.productName}: ${change.previousQuantity} → ${change.newQuantity}`}
                      </span>
                    ))}
                  </div>
                  <div className="text-sm">
                    <span className="text-gray-500 dark:text-gray-400 line-through">
                      ${edit.previousTotal.toFixed(2)}
                    </span>
                    <span className="mx-2 text-gray-400">&rarr;</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      ${edit.newTotal.toFixed(2)}
                    </span>
                    <span className={`ml-2 text-sm ${edit.priceDifference < 0 ? "text-green-600" : edit.priceDifference > 0 ? "text-red-600" : "text-gray-500"}`}>
                      ({edit.priceDifference > 0 ? "+" : ""}${edit.priceDifference.toFixed(2)})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* ShipStation Integration */}
      {order.shippingAddress && order.orderType === 'online' && (
        <ShipStationPanel order={order} onRefresh={fetchOrder} />
      )}

      {/* Cancel Confirmation Modal */}
      {showCancelConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => { setShowCancelConfirm(false); setCancelReason(""); }} />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl p-6 max-w-md w-full"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Cancel Order</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Are you sure you want to cancel order <strong>{order.orderNumber}</strong>? The customer will be notified by email.
            </p>
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Reason for cancellation <span className="text-red-500">*</span>
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Out of stock, Customer requested cancellation, Payment issue..."
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm
                         focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => { setShowCancelConfirm(false); setCancelReason(""); }}
                className="px-4 py-2 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300
                         rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
              >
                Keep Order
              </button>
              <button
                onClick={handleCancelOrder}
                disabled={cancelling || !cancelReason.trim()}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {cancelling && (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                Yes, Cancel Order
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
