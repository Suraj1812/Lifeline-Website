import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Package, ChevronRight, Eye, RefreshCw, ShoppingBag, Loader, Calendar, Truck, CheckCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usersApi, Order } from '../../services/api';

const OrdersPage: React.FC = () => {
    const { user } = useAuth();
    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (user?.uid) {
            fetchOrders();
        }
    }, [user?.uid]);

    const fetchOrders = async () => {
        try {
            setLoading(true);
            setError(null);
            const data = await usersApi.getOrders(user!.uid);
            setOrders(data?.orders || []);
        } catch (err: any) {
            console.error('Failed to fetch orders:', err);
            setError('Unable to load your orders. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'delivered':
            case 'handed_over':
                return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
            case 'shipped': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
            case 'packed': return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
            case 'processing': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400';
            case 'pending': return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400';
            case 'cancelled': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
            default: return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400';
        }
    };

    const getStatusDisplayName = (status: string) => {
        const names: Record<string, string> = {
            pending: 'Pending',
            processing: 'Processing',
            packed: 'Packed',
            shipped: 'Shipped',
            delivered: 'Delivered',
            handed_over: 'Picked Up',
            cancelled: 'Cancelled',
        };
        return names[status] || status;
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    if (loading) {
        return (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-8 flex items-center justify-center">
                <Loader className="w-8 h-8 text-brand-primary animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-8 text-center">
                <Package className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                <p className="text-red-500 dark:text-red-400 mb-4">{error}</p>
                <button
                    onClick={fetchOrders}
                    className="flex items-center gap-2 mx-auto px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90"
                >
                    <RefreshCw className="w-4 h-4" />
                    Try Again
                </button>
            </div>
        );
    }

    if (orders.length === 0) {
        return (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-8 text-center">
                <ShoppingBag className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No orders yet</h2>
                <p className="text-gray-500 dark:text-gray-400 mb-6">
                    Start shopping to see your orders here
                </p>
                <Link
                    to="/store"
                    className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-lg font-semibold hover:bg-opacity-90"
                >
                    Browse Products
                    <ChevronRight className="w-5 h-5" />
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Order History</h2>
                <span className="text-sm text-gray-500 dark:text-gray-400">
                    {orders.length} order{orders.length !== 1 ? 's' : ''}
                </span>
            </div>

            {orders.map((order, index) => (
                <motion.div
                    key={order.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm overflow-hidden"
                >
                    {/* Order Header */}
                    <div className="p-4 border-b border-gray-200 dark:border-dark-border">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                                <div>
                                    <p className="font-semibold text-gray-900 dark:text-white">
                                        Order #{order.orderNumber}
                                    </p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1">
                                        <Calendar className="w-3 h-3" />
                                        {formatDate(order.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(order.fulfillmentStatus)}`}>
                                    {getStatusDisplayName(order.fulfillmentStatus)}
                                </span>
                                <span className="font-bold text-gray-900 dark:text-white">
                                    ${order.total.toFixed(2)}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Order Items */}
                    <div className="p-4">
                        <div className="flex flex-wrap gap-4">
                            {order.items.slice(0, 3).map((item, idx) => (
                                <div key={idx} className="flex items-center gap-3">
                                    <div className="w-12 h-12 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg flex items-center justify-center">
                                        <Package className="w-6 h-6 text-gray-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-900 dark:text-white line-clamp-1">
                                            {item.name}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Qty: {item.quantity} × ${item.price.toFixed(2)}
                                        </p>
                                    </div>
                                </div>
                            ))}
                            {order.items.length > 3 && (
                                <div className="flex items-center">
                                    <span className="text-sm text-gray-500 dark:text-gray-400">
                                        +{order.items.length - 3} more items
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Order Footer */}
                    <div className="px-4 pb-4 flex items-center justify-between">
                        {order.fulfillmentStatus === 'shipped' && (
                            <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                                <Truck className="w-4 h-4" />
                                In Transit
                            </div>
                        )}
                        {order.fulfillmentStatus === 'handed_over' && (
                            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                                <CheckCircle className="w-4 h-4" />
                                Picked Up
                            </div>
                        )}
                        <Link
                            to={`/account/orders/${order.id}`}
                            className="flex items-center gap-1 text-brand-primary font-medium text-sm hover:underline ml-auto"
                        >
                            View Details
                            <ChevronRight className="w-4 h-4" />
                        </Link>
                    </div>
                </motion.div>
            ))}
        </div>
    );
};

export default OrdersPage;
