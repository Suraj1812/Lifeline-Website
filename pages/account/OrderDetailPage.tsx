import React, { useState, useEffect } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import {
    ArrowLeft,
    Package,
    Truck,
    CheckCircle,
    Clock,
    XCircle,
    CreditCard,
    Banknote,
    MapPin,
    Loader,
    RefreshCw,
    Calendar,
    Lock,
    AlertCircle,
    Smartphone,
} from 'lucide-react';
import { ordersApi, paymentsApi, Order } from '../../services/api';
import { isPickupOrder } from '../../services/firestoreOrders';
import { useToast } from '../../contexts/ToastContext';
import { CARRIER_DISPLAY_NAMES, buildTrackingUrl } from '@/types/shipstation';
import type { OrderShipment } from '@/types/shipstation';

const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

const statusColors: Record<string, string> = {
    pending: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
    processing: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400',
    packed: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400',
    shipped: 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400',
    delivered: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    handed_over: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    cancelled: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
};

const paymentStatusColors: Record<string, string> = {
    pending: 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
    paid: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400',
    failed: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400',
    refunded: 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400',
    partially_paid: 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400',
};

const statusDisplayNames: Record<string, string> = {
    pending: 'Pending',
    processing: 'Processing',
    packed: 'Packed',
    shipped: 'Shipped',
    delivered: 'Delivered',
    handed_over: 'Picked Up',
    cancelled: 'Cancelled',
};

// Payment Form Component
interface PaymentFormProps {
    order: Order;
    onSuccess: () => void;
    onCancel: () => void;
}

const PaymentForm: React.FC<PaymentFormProps> = ({ order, onSuccess, onCancel }) => {
    const stripe = useStripe();
    const elements = useElements();
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!stripe || !elements) return;

        setProcessing(true);
        setError(null);

        try {
            const { error: submitError } = await elements.submit();
            if (submitError) {
                setError(submitError.message || 'Payment failed');
                setProcessing(false);
                return;
            }

            const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
                elements,
                confirmParams: {
                    return_url: window.location.href,
                },
                redirect: 'if_required',
            });

            if (confirmError) {
                setError(confirmError.message || 'Payment failed');
            } else if (paymentIntent?.status === 'succeeded') {
                // Confirm payment on backend
                await paymentsApi.confirm(order.id, paymentIntent.id);
                onSuccess();
            }
        } catch (err: any) {
            setError(err.message || 'Payment failed');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <PaymentElement />
            {error && (
                <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    {error}
                </div>
            )}
            <div className="flex gap-3">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={processing}
                    className="flex-1 px-4 py-3 border border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bgTertiary disabled:opacity-50"
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    disabled={!stripe || processing}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-brand-primary text-white rounded-lg hover:bg-opacity-90 disabled:opacity-50"
                >
                    {processing ? (
                        <Loader className="w-5 h-5 animate-spin" />
                    ) : (
                        <>
                            <Lock className="w-4 h-4" />
                            Pay ${order.total.toFixed(2)}
                        </>
                    )}
                </button>
            </div>
        </form>
    );
};

const OrderDetailPage: React.FC = () => {
    const { orderId } = useParams<{ orderId: string }>();
    const [searchParams] = useSearchParams();
    const toast = useToast();
    const [order, setOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showPayment, setShowPayment] = useState(false);
    const [clientSecret, setClientSecret] = useState<string | null>(null);
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [payingBalance, setPayingBalance] = useState(false);
    const paymentSuccess = searchParams.get('payment') === 'success';

    useEffect(() => {
        if (orderId) {
            fetchOrder();
        }
    }, [orderId]);

    const fetchOrder = async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await ordersApi.get(orderId!);
            setOrder(data);
        } catch (err: any) {
            console.error('Failed to fetch order:', err);
            setError('Unable to load order details. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleCompletePayment = async () => {
        if (!order) return;

        setPaymentLoading(true);
        try {
            const { clientSecret: secret } = await paymentsApi.createIntent(
                order.id,
                order.total,
                order.customerEmail
            );
            setClientSecret(secret);
            setShowPayment(true);
        } catch (err: any) {
            console.error('Failed to create payment intent:', err);
            // Show the server's reason (e.g. an expired Thanksgiving sale order) and keep the order on screen.
            const message = err instanceof Error && err.message ? err.message : 'Failed to initialize payment. Please try again.';
            toast.error('Payment Error', message);
        } finally {
            setPaymentLoading(false);
        }
    };

    const handlePaymentSuccess = () => {
        setShowPayment(false);
        setClientSecret(null);
        fetchOrder(); // Refresh order to show updated payment status
    };

    const handlePayBalance = async () => {
        if (!order) return;
        try {
            setPayingBalance(true);
            const { url } = await ordersApi.getPaymentLink(order.id);
            window.location.href = url;
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : 'Failed to get payment link';
            toast.error('Payment Error', message);
            setPayingBalance(false);
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'pending':
                return Clock;
            case 'processing':
            case 'packed':
                return Package;
            case 'shipped':
                return Truck;
            case 'delivered':
            case 'handed_over':
                return CheckCircle;
            case 'cancelled':
                return XCircle;
            default:
                return Clock;
        }
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    if (loading) {
        return (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-8 flex items-center justify-center">
                <Loader className="w-8 h-8 text-brand-primary animate-spin" />
            </div>
        );
    }

    if (error || !order) {
        return (
            <div className="space-y-4">
                <Link
                    to="/account/orders"
                    className="inline-flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back to Orders
                </Link>
                <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-8 text-center">
                    <Package className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <p className="text-red-500 dark:text-red-400 mb-4">{error || 'Order not found'}</p>
                    <button
                        onClick={fetchOrder}
                        className="flex items-center gap-2 mx-auto px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    const StatusIcon = getStatusIcon(order.fulfillmentStatus);
    const statusFlow = isPickupOrder(order)
        ? ['pending', 'processing', 'packed', 'handed_over']
        : ['pending', 'processing', 'packed', 'shipped', 'delivered'];
    const currentStatusIndex = statusFlow.indexOf(order.fulfillmentStatus);
    // A declined card sets paymentStatus to "failed", and Stripe's webhook can write that over
    // an order that was ALREADY paid (an older payment's failed attempt that arrives late).
    // A successful payment writes stripePaymentId and paidAt on the order. Never offer payment
    // for a failed order that has either one: the customer would pay twice.
    // (paidAt is not on the shared Order type; only whether it is there is read.)
    // A cancelled order whose card was declined is not offered payment either.
    const hasPaymentOnRecord = Boolean(order.stripePaymentId) || Boolean((order as Order & { paidAt?: unknown }).paidAt);
    const canCompletePayment = (order.paymentStatus === 'pending' || (order.paymentStatus === 'failed' && !hasPaymentOnRecord && order.fulfillmentStatus !== 'cancelled')) && order.paymentMethod !== 'cash_on_pickup' && order.paymentMethod !== 'zelle' && stripePromise;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Link
                    to="/account/orders"
                    className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg"
                >
                    <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                </Link>
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                        Order #{order.orderNumber}
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        {formatDate(order.createdAt)}
                    </p>
                </div>
            </div>

            {/* Payment Success Banner */}
            {paymentSuccess && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4"
                >
                    <div className="flex items-start gap-3">
                        <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <div>
                            <h3 className="font-semibold text-green-800 dark:text-green-300">
                                Payment Successful
                            </h3>
                            <p className="text-sm text-green-700 dark:text-green-400">
                                Your payment has been received. Your order will continue processing shortly.
                            </p>
                        </div>
                    </div>
                </motion.div>
            )}

            {/* Balance Due Banner (partially_paid) */}
            {order.paymentStatus === 'partially_paid' && (order.balanceDue ?? 0) > 0 && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl p-4"
                >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
                            <div>
                                <h3 className="font-semibold text-orange-800 dark:text-orange-300">
                                    Balance Due
                                </h3>
                                <p className="text-sm text-orange-700 dark:text-orange-400">
                                    Your order was updated and requires an additional payment of <strong>${(order.balanceDue ?? 0).toFixed(2)}</strong> before it can ship.
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={handlePayBalance}
                            disabled={payingBalance}
                            className="flex items-center justify-center gap-2 px-6 py-2 bg-orange-600 hover:bg-orange-700
                                     text-white rounded-lg font-medium disabled:opacity-50 whitespace-nowrap"
                        >
                            {payingBalance ? (
                                <Loader className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    <CreditCard className="w-4 h-4" />
                                    Pay ${(order.balanceDue ?? 0).toFixed(2)}
                                </>
                            )}
                        </button>
                    </div>
                </motion.div>
            )}

            {/* Payment Pending Alert */}
            {canCompletePayment && !showPayment && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4"
                >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5" />
                            <div>
                                <h3 className="font-semibold text-amber-800 dark:text-amber-300">
                                    Payment Pending
                                </h3>
                                <p className="text-sm text-amber-700 dark:text-amber-400">
                                    Complete your payment to process this order.
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={handleCompletePayment}
                            disabled={paymentLoading}
                            className="flex items-center justify-center gap-2 px-6 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-medium disabled:opacity-50"
                        >
                            {paymentLoading ? (
                                <Loader className="w-5 h-5 animate-spin" />
                            ) : (
                                <>
                                    <CreditCard className="w-4 h-4" />
                                    Complete Payment
                                </>
                            )}
                        </button>
                    </div>
                </motion.div>
            )}

            {/* Payment Form */}
            {showPayment && clientSecret && stripePromise && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
                >
                    <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
                        Complete Your Payment
                    </h3>
                    <Elements
                        stripe={stripePromise}
                        options={{
                            clientSecret,
                            appearance: {
                                theme: 'stripe',
                                variables: {
                                    colorPrimary: '#3E7D60',
                                },
                            },
                        }}
                    >
                        <PaymentForm
                            order={order}
                            onSuccess={handlePaymentSuccess}
                            onCancel={() => {
                                setShowPayment(false);
                                setClientSecret(null);
                            }}
                        />
                    </Elements>
                </motion.div>
            )}

            {/* Cash on Pickup Info */}
            {order.paymentMethod === 'cash_on_pickup' && order.paymentStatus === 'pending' && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4"
                >
                    <div className="flex items-start gap-3">
                        <Banknote className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                        <div>
                            <h3 className="font-semibold text-amber-800 dark:text-amber-300">
                                Pay at Pickup
                            </h3>
                            <p className="text-sm text-amber-700 dark:text-amber-400">
                                This is a pickup order. Please pay ${order.total.toFixed(2)} in cash when you arrive.
                            </p>
                        </div>
                    </div>
                </motion.div>
            )}

            {/* Zelle Payment Info */}
            {order.paymentMethod === 'zelle' && order.paymentStatus === 'pending' && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4"
                >
                    <div className="flex items-start gap-3">
                        <Smartphone className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                        <div>
                            <h3 className="font-semibold text-blue-800 dark:text-blue-300">
                                Pay with Zelle
                            </h3>
                            <p className="text-sm text-blue-700 dark:text-blue-400">
                                Please send ${order.total.toFixed(2)} via Zelle before pickup.
                            </p>
                            {(import.meta.env.VITE_ZELLE_EMAIL || import.meta.env.VITE_ZELLE_PHONE) && (
                                <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">
                                    Send to:{" "}
                                    {import.meta.env.VITE_ZELLE_EMAIL && (
                                        <span className="font-semibold">{import.meta.env.VITE_ZELLE_EMAIL}</span>
                                    )}
                                    {import.meta.env.VITE_ZELLE_EMAIL && import.meta.env.VITE_ZELLE_PHONE && " or "}
                                    {import.meta.env.VITE_ZELLE_PHONE && (
                                        <span className="font-semibold">{import.meta.env.VITE_ZELLE_PHONE}</span>
                                    )}
                                </p>
                            )}
                        </div>
                    </div>
                </motion.div>
            )}

            {/* Status Cards */}
            <div className="grid md:grid-cols-2 gap-4">
                {/* Fulfillment Status */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
                >
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-gray-900 dark:text-white">Order Status</h3>
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${statusColors[order.fulfillmentStatus] || statusColors.pending}`}>
                            <StatusIcon className="w-5 h-5" />
                        </div>
                    </div>
                    <span className={`px-3 py-1 text-sm font-medium rounded-full ${statusColors[order.fulfillmentStatus] || statusColors.pending}`}>
                        {statusDisplayNames[order.fulfillmentStatus] || order.fulfillmentStatus}
                    </span>

                    {/* Status Timeline */}
                    {order.fulfillmentStatus !== 'cancelled' && (
                        <>
                            <div className="mt-4 flex items-center gap-2">
                                {statusFlow.map((status, idx) => {
                                    const isComplete = idx <= currentStatusIndex;
                                    const isCurrent = idx === currentStatusIndex;
                                    return (
                                        <React.Fragment key={status}>
                                            <div
                                                className={`w-3 h-3 rounded-full ${
                                                    isComplete
                                                        ? isCurrent
                                                            ? 'bg-brand-primary'
                                                            : 'bg-green-500'
                                                        : 'bg-gray-300 dark:bg-gray-600'
                                                }`}
                                            />
                                            {idx < statusFlow.length - 1 && (
                                                <div
                                                    className={`flex-1 h-0.5 ${
                                                        idx < currentStatusIndex ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'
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
                        </>
                    )}
                </motion.div>

                {/* Payment Status */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6"
                >
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-gray-900 dark:text-white">Payment</h3>
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${paymentStatusColors[order.paymentStatus] || paymentStatusColors.pending}`}>
                            {order.paymentMethod === 'card' ? (
                                <CreditCard className="w-5 h-5" />
                            ) : order.paymentMethod === 'cash_on_pickup' ? (
                                <MapPin className="w-5 h-5" />
                            ) : (
                                <Banknote className="w-5 h-5" />
                            )}
                        </div>
                    </div>
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <span className="text-gray-500 dark:text-gray-400">Status</span>
                            <span className={`px-3 py-1 text-sm font-medium rounded-full ${paymentStatusColors[order.paymentStatus] || paymentStatusColors.pending}`}>
                                {order.paymentStatus.charAt(0).toUpperCase() + order.paymentStatus.slice(1)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-gray-500 dark:text-gray-400">Method</span>
                            <span className="text-gray-900 dark:text-white capitalize">
                                {order.paymentMethod === 'cash_on_pickup' ? 'Pay at Pickup' : order.paymentMethod}
                            </span>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-dark-border">
                            <span className="text-gray-500 dark:text-gray-400">Total</span>
                            <span className="text-2xl font-bold text-gray-900 dark:text-white">
                                ${order.total.toFixed(2)}
                            </span>
                        </div>
                    </div>
                </motion.div>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
                {/* Order Items */}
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

                {/* Shipping Address */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="space-y-4"
                >
                    {order.shippingAddress && (
                        <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-4">
                            <h3 className="font-semibold text-gray-900 dark:text-white mb-4">Shipping Address</h3>
                            <div className="flex items-start gap-3">
                                <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
                                <div className="text-gray-700 dark:text-gray-300">
                                    <p>{order.shippingAddress.street}</p>
                                    <p>
                                        {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                                        {order.shippingAddress.zipCode}
                                    </p>
                                    <p>{order.shippingAddress.country}</p>
                                </div>
                            </div>

                            {/* ShipStation shipments - carrier-branded tracking */}
                            {order.shipments && order.shipments.length > 0 ? (
                                <div className="mt-3 pt-3 border-t border-gray-200 dark:border-dark-border space-y-3">
                                    {order.shipments.map((shipment: OrderShipment, idx: number) => {
                                        const carrierDisplay = CARRIER_DISPLAY_NAMES[shipment.carrierCode?.toLowerCase()] || shipment.carrierName || shipment.carrierCode || 'Carrier';
                                        const trackingHref = shipment.trackingUrl || buildTrackingUrl(shipment.carrierCode, shipment.trackingNumber);

                                        return (
                                            <div key={shipment.shipStationShipmentId || idx}>
                                                {order.shipments!.length > 1 && (
                                                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">
                                                        Shipment {idx + 1} of {order.shipments!.length}
                                                    </p>
                                                )}
                                                <div className="flex items-center gap-3">
                                                    <Truck className="w-5 h-5 text-brand-primary flex-shrink-0" />
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs font-medium px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400">
                                                                {carrierDisplay}
                                                            </span>
                                                            {shipment.shipDate && (
                                                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                                                    {new Date(shipment.shipDate).toLocaleDateString()}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-sm font-mono text-gray-900 dark:text-white mt-1 truncate">
                                                            {shipment.trackingNumber}
                                                        </p>
                                                    </div>
                                                </div>
                                                <a
                                                    href={trackingHref}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="mt-2 flex items-center justify-center gap-2 w-full py-2.5 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors text-sm"
                                                >
                                                    <Truck className="w-4 h-4" />
                                                    Track with {carrierDisplay}
                                                </a>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (order.trackingNumber || order.trackingUrl) ? (
                                /* Legacy fallback for orders without shipments[] */
                                <div className="mt-3 pt-3 border-t border-gray-200 dark:border-dark-border">
                                    <div className="flex items-center gap-3">
                                        <Truck className="w-5 h-5 text-brand-primary" />
                                        <div>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">Tracking</p>
                                            {order.trackingUrl ? (
                                                <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer"
                                                   className="text-brand-primary font-medium hover:underline">
                                                    {order.trackingNumber || "Track Your Package"}
                                                </a>
                                            ) : (
                                                <p className="text-gray-900 dark:text-white font-medium">{order.trackingNumber}</p>
                                            )}
                                        </div>
                                    </div>
                                    {order.trackingUrl && (
                                        <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer"
                                           className="mt-3 flex items-center justify-center gap-2 w-full py-2.5 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 transition-colors text-sm">
                                            <Truck className="w-4 h-4" />
                                            Track Package
                                        </a>
                                    )}
                                </div>
                            ) : null}
                        </div>
                    )}

                    {/* Need Help */}
                    <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-4">
                        <h3 className="font-semibold text-gray-900 dark:text-white mb-2">Need Help?</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
                            If you have any questions about your order, please contact us.
                        </p>
                        <Link
                            to="/contact"
                            className="text-brand-primary font-medium text-sm hover:underline"
                        >
                            Contact Support
                        </Link>
                    </div>
                </motion.div>
            </div>
        </div>
    );
};

export default OrderDetailPage;
