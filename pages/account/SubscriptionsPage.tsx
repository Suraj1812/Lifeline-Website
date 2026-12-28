import React, { useState, useEffect } from "react";
import { RefreshCw, Pause, Play, X, Calendar, SkipForward, ChevronDown, Clock, CreditCard, Package } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { Subscription, firestoreSubscriptionsApi } from "../../services/firestoreSubscriptions";

const intervalLabels: Record<string, string> = {
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
};

const statusColors: Record<string, string> = {
  active: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  paused: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  cancelled: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  past_due: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

interface SubscriptionOrder {
  id: string;
  orderNumber: string;
  total: number;
  fulfillmentStatus: string;
  createdAt: any;
}

export default function SubscriptionsPage() {
  const { user } = useAuth();
  const { error: showError } = useToast();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [orderHistory, setOrderHistory] = useState<Record<string, SubscriptionOrder[]>>({});
  const [ordersLoading, setOrdersLoading] = useState<string | null>(null);
  const [showSkipConfirm, setShowSkipConfirm] = useState<string | null>(null);

  // Check for skip action from URL (e.g., from email link)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    const id = params.get("id");
    if (action === "skip" && id) {
      setExpandedId(id);
      setShowSkipConfirm(id);
      // Clean URL
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (user) loadSubscriptions();
  }, [user]);

  const loadSubscriptions = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const subs = await firestoreSubscriptionsApi.getByCustomer(user.uid);
      setSubscriptions(subs);
    } catch (err) {
      console.error("Error loading subscriptions:", err);
    } finally {
      setLoading(false);
    }
  };

  const callApi = async (subId: string, action: string, body?: any) => {
    setActionLoading(subId);
    try {
      const token = await user?.getIdToken();
      const apiUrl = import.meta.env.VITE_API_URL || "/api";
      const url = `${apiUrl}/subscriptions/${subId}/${action}`;

      const response = await fetch(url, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || `Failed to ${action}`);
      }

      await loadSubscriptions();
    } catch (err: any) {
      console.error(`Error ${action}:`, err);
      showError("Subscription Error", err.message || `Failed to ${action} subscription`);
    } finally {
      setActionLoading(null);
      setShowSkipConfirm(null);
    }
  };

  const loadOrderHistory = async (subId: string) => {
    if (orderHistory[subId]) return; // Already loaded
    setOrdersLoading(subId);
    try {
      const token = await user?.getIdToken();
      const apiUrl = import.meta.env.VITE_API_URL || "/api";
      const response = await fetch(`${apiUrl}/subscriptions/${subId}/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setOrderHistory((prev) => ({ ...prev, [subId]: data.orders }));
      }
    } catch (err) {
      console.error("Error loading order history:", err);
    } finally {
      setOrdersLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <div className="text-center py-16">
        <RefreshCw className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">No Subscriptions</h2>
        <p className="text-gray-500 dark:text-gray-400">
          Browse our store to find products available for subscription.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-gray-900 dark:text-white flex items-center gap-2">
        <RefreshCw className="w-5 h-5 text-brand-primary" />
        My Subscriptions
      </h2>

      {subscriptions.map((sub) => (
        <div
          key={sub.id}
          className="bg-white dark:bg-dark-bgSecondary border border-gray-200 dark:border-dark-border rounded-xl overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 flex items-center gap-4">
            {sub.productImage && (
              <img
                src={sub.productImage}
                alt={sub.productName}
                className="w-14 h-14 rounded-lg object-cover"
              />
            )}
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-gray-900 dark:text-white truncate">{sub.productName}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {intervalLabels[sub.interval]} - Qty: {sub.quantity}
              </p>
            </div>
            <div className="text-right">
              <p className="font-semibold text-gray-900 dark:text-white">
                ${(sub.pricePerUnit * sub.quantity).toFixed(2)}
              </p>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[sub.status]}`}>
                {sub.status === "past_due" ? "past due" : sub.status}
              </span>
            </div>
            <button
              onClick={() => {
                const newId = expandedId === sub.id ? null : sub.id;
                setExpandedId(newId);
                if (newId) loadOrderHistory(sub.id);
              }}
              className="p-1 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded"
            >
              <ChevronDown className={`w-5 h-5 transition-transform ${expandedId === sub.id ? "rotate-180" : ""}`} />
            </button>
          </div>

          {/* Expanded Details */}
          {expandedId === sub.id && (
            <div className="border-t border-gray-200 dark:border-dark-border p-4 space-y-4">
              {/* Next delivery + charge info */}
              {sub.status === "active" && (
                <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-3 space-y-2">
                  {sub.nextDeliveryDate && (
                    <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                      <Calendar className="w-4 h-4 text-brand-primary" />
                      <span>Next delivery: <strong>{new Date(sub.nextDeliveryDate).toLocaleDateString()}</strong></span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <CreditCard className="w-4 h-4 text-brand-primary" />
                    <span>Next charge: <strong>${(sub.pricePerUnit * sub.quantity).toFixed(2)}</strong></span>
                  </div>
                </div>
              )}

              {/* Past due warning */}
              {sub.status === "past_due" && (
                <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-3 text-sm text-red-700 dark:text-red-400">
                  <p className="font-medium">Payment failed</p>
                  <p>Please update your payment method to keep your subscription active. We'll retry the charge automatically.</p>
                </div>
              )}

              <div className="text-sm text-gray-600 dark:text-gray-400">
                <p>Ship to: {sub.shippingAddress.street}, {sub.shippingAddress.city}, {sub.shippingAddress.state} {sub.shippingAddress.zipCode}</p>
              </div>

              {/* Interval Changer */}
              {sub.status === "active" && (
                <div>
                  <p className="text-xs text-gray-500 mb-2">Change frequency:</p>
                  <div className="flex gap-2">
                    {(["weekly", "biweekly", "monthly"] as const).map((interval) => (
                      <button
                        key={interval}
                        disabled={sub.interval === interval || actionLoading === sub.id}
                        onClick={() => callApi(sub.id, "interval", { interval })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          sub.interval === interval
                            ? "bg-brand-primary text-white"
                            : "bg-gray-100 dark:bg-dark-bgTertiary text-gray-700 dark:text-gray-300 hover:bg-gray-200 disabled:opacity-50"
                        }`}
                      >
                        {intervalLabels[interval]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Skip Confirmation */}
              {showSkipConfirm === sub.id && sub.status === "active" && (
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 space-y-2">
                  <p className="text-sm text-blue-800 dark:text-blue-300 font-medium">Skip next delivery?</p>
                  <p className="text-xs text-blue-600 dark:text-blue-400">
                    Your subscription will pause for one cycle and resume automatically.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => callApi(sub.id, "skip")}
                      disabled={actionLoading === sub.id}
                      className="px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      {actionLoading === sub.id ? "Skipping..." : "Yes, skip it"}
                    </button>
                    <button
                      onClick={() => setShowSkipConfirm(null)}
                      className="px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline"
                    >
                      Never mind
                    </button>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2 pt-2">
                {sub.status === "active" && (
                  <>
                    <button
                      onClick={() => setShowSkipConfirm(sub.id)}
                      disabled={actionLoading === sub.id || showSkipConfirm === sub.id}
                      className="flex items-center gap-1.5 px-4 py-2 text-sm bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 rounded-lg hover:bg-blue-100 disabled:opacity-50"
                    >
                      <SkipForward className="w-4 h-4" />
                      Skip Next Delivery
                    </button>
                    <button
                      onClick={() => callApi(sub.id, "pause")}
                      disabled={actionLoading === sub.id}
                      className="flex items-center gap-1.5 px-4 py-2 text-sm bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 rounded-lg hover:bg-yellow-100 disabled:opacity-50"
                    >
                      <Pause className="w-4 h-4" />
                      Pause
                    </button>
                  </>
                )}
                {sub.status === "paused" && (
                  <button
                    onClick={() => callApi(sub.id, "resume")}
                    disabled={actionLoading === sub.id}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded-lg hover:bg-green-100 disabled:opacity-50"
                  >
                    <Play className="w-4 h-4" />
                    Resume
                  </button>
                )}
                {(sub.status === "active" || sub.status === "paused") && (
                  <button
                    onClick={() => {
                      if (confirm("Are you sure you want to cancel this subscription?")) {
                        callApi(sub.id, "cancel");
                      }
                    }}
                    disabled={actionLoading === sub.id}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg hover:bg-red-100 disabled:opacity-50"
                  >
                    <X className="w-4 h-4" />
                    Cancel
                  </button>
                )}
              </div>

              {/* Order History */}
              <div className="pt-2">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Order History
                </p>
                {ordersLoading === sub.id ? (
                  <div className="text-xs text-gray-400">Loading orders...</div>
                ) : orderHistory[sub.id]?.length ? (
                  <div className="space-y-1">
                    {orderHistory[sub.id].slice(0, 5).map((order) => (
                      <div
                        key={order.id}
                        className="flex items-center justify-between text-xs py-1.5 px-2 bg-gray-50 dark:bg-dark-bgTertiary rounded"
                      >
                        <span className="text-gray-700 dark:text-gray-300 font-mono">{order.orderNumber}</span>
                        <div className="flex items-center gap-3">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            order.fulfillmentStatus === "backordered"
                              ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                              : order.fulfillmentStatus === "shipped"
                              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                          }`}>
                            {order.fulfillmentStatus}
                          </span>
                          <span className="text-gray-500">${order.total?.toFixed(2)}</span>
                          <span className="text-gray-400">
                            {order.createdAt?.toDate
                              ? order.createdAt.toDate().toLocaleDateString()
                              : order.createdAt
                              ? new Date(order.createdAt).toLocaleDateString()
                              : ""}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">No orders yet</p>
                )}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
