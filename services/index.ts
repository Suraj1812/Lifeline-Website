/**
 * Unified services export
 * Re-exports all Firestore services for easy importing
 */

export { firestoreProductsApi, type Product } from './firestoreProducts';
export { firestoreUsersApi } from './firestoreUsers';
export {
  firestoreOrdersApi,
  type Order,
  type OrderItem,
  type CreateOrderData,
  type OrderListParams,
  type DashboardStats
} from './firestoreOrders';
export {
  firestoreInventoryApi,
  type InventoryTransaction,
  type LowStockAlert,
  type InventoryItem
} from './firestoreInventory';
