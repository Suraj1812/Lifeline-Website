import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CreditCard,
  Banknote,
  ChevronLeft,
  Check,
  AlertCircle,
  Receipt,
  Printer,
  AlertTriangle,
} from "lucide-react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { usePOS } from "../../contexts/POSContext";
import { useAuth } from "../../contexts/AuthContext";
import { firestoreOrdersApi, Order, CreateOrderData } from "../../services/firestoreOrders";
import { decryptName } from "../../services/encryption";
import { firestoreInventoryApi } from "../../services/firestoreInventory";

// Only initialize Stripe if key is provided
const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

export default function POSPaymentPage() {
  const navigate = useNavigate();
  const { items, subtotal, tax, total, clearCart, itemCount, taxEnabled, taxRatePercent, saleDiscount, saleLabel, saleRate } = usePOS();
  const { user, userProfile, hasAnyAdminRole, loading: authLoading } = useAuth();
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cash" | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [change, setChange] = useState<number>(0);

  // Redirect to admin login if not authenticated or not an admin
  React.useEffect(() => {
    if (!authLoading && (!user || !hasAnyAdminRole)) {
      navigate("/admin/login");
    }
  }, [user, hasAnyAdminRole, authLoading, navigate]);

  // Redirect if cart is empty
  React.useEffect(() => {
    if (itemCount === 0 && !success) {
      navigate("/pos/scan");
    }
  }, [itemCount, success, navigate]);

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

  // Create order in Firestore
  const createOrder = async (paymentMethod: "card" | "cash"): Promise<Order> => {
    const orderData: CreateOrderData = {
      items: items.map((item) => ({
        productId: item.productId,
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        barcode: item.barcode,
      })),
      customerName: "Walk-in Customer",
      customerEmail: "",
      subtotal,
      tax,
      total,
      paymentMethod,
      paymentStatus: "pending",
      orderType: "in_person",
      ...(saleLabel && saleDiscount > 0
        ? { discount: saleDiscount, saleId: "bf2026", saleLabel, saleRate, saleDiscount }
        : {}),
      staffId: user?.uid,
      staffName: decryptName(userProfile?.name) || user?.displayName || "Staff",
    };

    return firestoreOrdersApi.create(orderData);
  };

  // Handle cash payment - direct Firestore
  const handleCashPayment = () => {
    setPaymentMethod("cash");
  };

  // Handle card payment
  const handleCardPayment = () => {
    if (!stripePromise) {
      setError("Card payments are not configured. Please use cash payment.");
      return;
    }
    setPaymentMethod("card");
  };

  const handlePaymentSuccess = async (order: Order, changeAmount: number = 0) => {
    try {
      // Deduct inventory for all items
      await firestoreInventoryApi.bulkDeductForSale(
        items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        order.id,
        user?.uid
      );

      setOrder(order);
      setChange(changeAmount);
      clearCart();
      setSuccess(true);
    } catch (err: any) {
      console.error("Error processing sale:", err);
      setError(err.message || "Failed to complete sale");
    }
  };

  if (success && order) {
    return <ReceiptScreen order={order} change={change} onNewSale={() => navigate("/pos/scan")} />;
  }

  if (paymentMethod === "cash") {
    return (
      <CashPaymentForm
        total={total}
        staffId={user?.uid || ""}
        staffName={decryptName(userProfile?.name) || "Staff"}
        onCreateOrder={() => createOrder("cash")}
        onSuccess={handlePaymentSuccess}
        onBack={() => setPaymentMethod(null)}
      />
    );
  }

  if (paymentMethod === "card" && stripePromise) {
    return (
      <CardPaymentNotConfigured
        onBack={() => setPaymentMethod(null)}
        onUseCash={() => setPaymentMethod("cash")}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-dark-bg">
      {/* Header */}
      <div className="bg-white dark:bg-dark-bgSecondary shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/pos/scan")}
              className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-full transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Payment</h1>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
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

        {/* Order Summary */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4">
          <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Order Summary</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>Items ({itemCount})</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            {saleLabel && saleDiscount > 0 && (
              <div className="flex justify-between text-green-600 dark:text-green-400">
                <span>{saleLabel}</span>
                <span>-${saleDiscount.toFixed(2)}</span>
              </div>
            )}
            {taxEnabled && (
              <div className="flex justify-between text-gray-600 dark:text-gray-400">
                <span>Tax ({taxRatePercent}%)</span>
                <span>${tax.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-xl font-bold text-gray-900 dark:text-white pt-2 border-t border-gray-200 dark:border-dark-border">
              <span>Total</span>
              <span className="text-brand-primary">${total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Payment Method Selection */}
        <div className="space-y-4">
          <h2 className="font-semibold text-gray-900 dark:text-white">Select Payment Method</h2>

          {/* Cash Payment - Always Available */}
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={handleCashPayment}
            className="w-full flex items-center gap-4 p-4 bg-white dark:bg-dark-bgSecondary
                     rounded-xl shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
              <Banknote className="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
            <div className="flex-1 text-left">
              <p className="font-semibold text-gray-900 dark:text-white">Cash Payment</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">Pay with cash</p>
            </div>
          </motion.button>

          {/* Card Payment - Show warning if not configured */}
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={handleCardPayment}
            disabled={loading}
            className={`w-full flex items-center gap-4 p-4 bg-white dark:bg-dark-bgSecondary
                     rounded-xl shadow-sm transition-shadow ${
                       stripePromise
                         ? "hover:shadow-md"
                         : "opacity-60 cursor-not-allowed"
                     }`}
          >
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
              <CreditCard className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1 text-left">
              <p className="font-semibold text-gray-900 dark:text-white">Card Payment</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {stripePromise ? "Credit or debit card" : "Not configured"}
              </p>
            </div>
            {!stripePromise && (
              <AlertTriangle className="w-5 h-5 text-amber-500" />
            )}
          </motion.button>
        </div>
      </div>
    </div>
  );
}

// Card Payment Not Configured Screen
function CardPaymentNotConfigured({
  onBack,
  onUseCash,
}: {
  onBack: () => void;
  onUseCash: () => void;
}) {
  return (
    <div className="min-h-screen bg-gray-100 dark:bg-dark-bg">
      <div className="bg-white dark:bg-dark-bgSecondary shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-2 hover:bg-gray-100 rounded-full">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Card Payment</h1>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6">
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 text-center space-y-4">
          <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto">
            <AlertTriangle className="w-8 h-8 text-amber-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Card Payments Not Configured
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Stripe payment processing has not been set up yet. Please use cash payment for now.
          </p>
          <div className="pt-4 space-y-3">
            <button
              onClick={onUseCash}
              className="w-full py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700"
            >
              Use Cash Payment
            </button>
            <button
              onClick={onBack}
              className="w-full py-3 border border-gray-300 rounded-lg font-semibold text-gray-700 hover:bg-gray-50"
            >
              Go Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Cash Payment Form
function CashPaymentForm({
  total,
  staffId,
  staffName,
  onCreateOrder,
  onSuccess,
  onBack,
}: {
  total: number;
  staffId: string;
  staffName: string;
  onCreateOrder: () => Promise<Order>;
  onSuccess: (order: Order, change: number) => void;
  onBack: () => void;
}) {
  const [amountReceived, setAmountReceived] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const received = parseFloat(amountReceived) || 0;
  const change = Math.max(0, received - total);
  const isValid = received >= total;

  const quickAmounts = [
    Math.ceil(total),
    Math.ceil(total / 5) * 5,
    Math.ceil(total / 10) * 10,
    Math.ceil(total / 20) * 20,
  ].filter((v, i, a) => a.indexOf(v) === i && v >= total).slice(0, 4);

  const handleSubmit = async () => {
    if (!isValid) return;

    setLoading(true);
    setError(null);

    try {
      // Create order with paid status
      const order = await onCreateOrder();

      // Update order to paid status
      await firestoreOrdersApi.updatePaymentStatus(order.id, "paid");

      // Call success handler
      onSuccess({ ...order, paymentStatus: "paid" }, change);
    } catch (err: any) {
      console.error("Cash payment error:", err);
      setError(err.message || "Failed to process payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-dark-bg">
      <div className="bg-white dark:bg-dark-bgSecondary shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-full">
              <ChevronLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Cash Payment</h1>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {error && (
          <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
            <AlertCircle className="w-5 h-5 text-red-500" />
            <p className="text-red-600 dark:text-red-400">{error}</p>
          </div>
        )}

        {/* Total Due */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 text-center">
          <p className="text-gray-500 dark:text-gray-400 mb-2">Total Due</p>
          <p className="text-4xl font-bold text-brand-primary">${total.toFixed(2)}</p>
        </div>

        {/* Quick Amounts */}
        {quickAmounts.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {quickAmounts.map((amount) => (
              <button
                key={amount}
                onClick={() => setAmountReceived(amount.toString())}
                className="py-3 bg-white dark:bg-dark-bgSecondary rounded-lg font-semibold
                         text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-dark-bgTertiary
                         transition-colors"
              >
                ${amount}
              </button>
            ))}
          </div>
        )}

        {/* Amount Input */}
        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Amount Received
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-xl">$</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amountReceived}
              onChange={(e) => setAmountReceived(e.target.value)}
              className="w-full pl-8 pr-4 py-4 text-2xl font-bold text-center border border-gray-300
                       dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary
                       text-gray-900 dark:text-white focus:ring-2 focus:ring-brand-primary focus:outline-none"
              placeholder="0.00"
              autoFocus
            />
          </div>
        </div>

        {/* Change Display */}
        {received > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`rounded-xl p-6 text-center ${
              isValid
                ? "bg-green-50 dark:bg-green-900/20"
                : "bg-red-50 dark:bg-red-900/20"
            }`}
          >
            <p className={isValid ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}>
              {isValid ? "Change" : "Amount Short"}
            </p>
            <p
              className={`text-3xl font-bold ${
                isValid ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"
              }`}
            >
              ${isValid ? change.toFixed(2) : (total - received).toFixed(2)}
            </p>
          </motion.div>
        )}

        {/* Complete Button */}
        <button
          onClick={handleSubmit}
          disabled={!isValid || loading}
          className="w-full py-4 bg-green-600 text-white rounded-lg font-semibold
                   hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed
                   flex items-center justify-center gap-2 transition-colors"
        >
          {loading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Banknote className="w-5 h-5" />
              Complete Cash Payment
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// Receipt Screen
function ReceiptScreen({
  order,
  change,
  onNewSale,
}: {
  order: Order;
  change: number;
  onNewSale: () => void;
}) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-dark-bg py-8">
      <div className="max-w-md mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-lg overflow-hidden"
        >
          {/* Success Header */}
          <div className="bg-green-500 p-6 text-center text-white">
            <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Check className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold">Payment Complete!</h1>
            <p className="opacity-90">Order #{order.orderNumber}</p>
          </div>

          {/* Receipt Content */}
          <div className="p-6 space-y-4 print:text-black">
            {/* Items */}
            <div className="border-b border-gray-200 dark:border-dark-border pb-4">
              {order.items.map((item, index) => (
                <div key={index} className="flex justify-between py-2">
                  <div>
                    <p className="text-gray-900 dark:text-white">{item.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">x{item.quantity}</p>
                  </div>
                  <p className="font-medium text-gray-900 dark:text-white">
                    ${(item.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="space-y-2">
              <div className="flex justify-between text-gray-600 dark:text-gray-400">
                <span>Subtotal</span>
                <span>${order.subtotal.toFixed(2)}</span>
              </div>
              {order.saleLabel && (order.discount ?? 0) > 0 && (
                <div className="flex justify-between text-green-600 dark:text-green-400">
                  <span>{order.saleLabel}</span>
                  <span>-${(order.discount ?? 0).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-gray-600 dark:text-gray-400">
                <span>Tax</span>
                <span>${order.tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xl font-bold text-gray-900 dark:text-white pt-2 border-t border-gray-200 dark:border-dark-border">
                <span>Total</span>
                <span>${order.total.toFixed(2)}</span>
              </div>
              {order.paymentMethod === "cash" && change > 0 && (
                <div className="flex justify-between text-green-600 font-semibold">
                  <span>Change</span>
                  <span>${change.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Payment Method */}
            <div className="text-center text-gray-500 dark:text-gray-400 text-sm pt-4">
              Paid via {order.paymentMethod === "card" ? "Card" : "Cash"}
              {order.staffName && (
                <span className="block mt-1">Served by: {order.staffName}</span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="p-4 bg-gray-50 dark:bg-dark-bgTertiary space-y-3 print:hidden">
            <button
              onClick={handlePrint}
              className="w-full py-3 border border-gray-300 dark:border-dark-border rounded-lg
                       font-semibold text-gray-700 dark:text-gray-300 flex items-center
                       justify-center gap-2 hover:bg-gray-100 dark:hover:bg-dark-bgSecondary"
            >
              <Printer className="w-5 h-5" />
              Print Receipt
            </button>
            <button
              onClick={onNewSale}
              className="w-full py-3 bg-brand-primary text-white rounded-lg font-semibold
                       hover:bg-opacity-90 flex items-center justify-center gap-2"
            >
              <Receipt className="w-5 h-5" />
              New Sale
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
