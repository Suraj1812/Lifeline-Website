import type { Order } from '@/services/api';

interface Props {
  order: Order;
  /** Shown next to "Tax" when known (e.g. "8.25"). */
  taxRatePercent?: number;
}

/** The order's own subtotal, discount, tax, shipping and total, exactly as the server saved them. */
export default function ServerOrderFigures({ order, taxRatePercent }: Props) {
  const discount = order.discount ?? 0;
  const shipping = order.shippingCost ?? 0;
  return (
    <div className="space-y-2 text-gray-600 dark:text-gray-400">
      <div className="flex justify-between">
        <span>Subtotal</span>
        <span>${order.subtotal.toFixed(2)}</span>
      </div>
      {discount > 0 && (
        <div className="flex justify-between text-green-600 dark:text-green-400">
          <span>
            {order.saleLabel ?? 'Discount'}{!order.saleLabel && order.couponCode && <> (<span translate="no" className="notranslate">{order.couponCode}</span>)</>}
          </span>
          <span>-${discount.toFixed(2)}</span>
        </div>
      )}
      {order.tax > 0 && (
        <div className="flex justify-between">
          <span>Tax{taxRatePercent ? ` (${taxRatePercent}%)` : ''}</span>
          <span>${order.tax.toFixed(2)}</span>
        </div>
      )}
      <div className="flex justify-between">
        <span>Shipping</span>
        <span>
          {order.shippingMethod === 'pickup' ? 'Free (Pickup)' : shipping > 0 ? `$${shipping.toFixed(2)}` : 'Free'}
        </span>
      </div>
      <div className="flex justify-between border-t border-gray-200 pt-2 text-lg font-semibold text-gray-900 dark:border-dark-border dark:text-white">
        <span>Total</span>
        <span>${order.total.toFixed(2)}</span>
      </div>
    </div>
  );
}

/** "You saved $X with CODE" on every confirmation where the order got a discount. */
export function OrderSavedLine({ order }: { order: Order }) {
  const discount = order.discount ?? 0;
  if (!(discount > 0) || !(order.couponCode || order.saleLabel)) return null;
  if (order.saleLabel) {
    return (
      <p className="mb-4 font-medium text-green-700 dark:text-green-400">
        You saved ${discount.toFixed(2)} with {order.saleLabel}
      </p>
    );
  }
  return (
    <p className="mb-4 font-medium text-green-700 dark:text-green-400">
      You saved ${discount.toFixed(2)} with <span translate="no" className="notranslate">{order.couponCode}</span>
    </p>
  );
}
