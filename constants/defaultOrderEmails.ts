export interface OrderEmailTemplate {
  subject: string;
  htmlBody: string;
  isActive: boolean;
}

export type OrderEmailType =
  | "order_confirmation"
  | "shipping_notification"
  | "order_cancelled"
  | "undo_cancel_apology"
  | "order_delivered"
  | "order_handed_over"
  | "kit_shipped"
  | "partial_shipment_notification"
  | "order_modified"
  | "additional_payment_required"
  | "additional_payment_received";

export const ORDER_EMAIL_LABELS: Record<OrderEmailType, string> = {
  order_confirmation: "Order Confirmation",
  shipping_notification: "Shipping Notification",
  order_cancelled: "Order Cancelled",
  undo_cancel_apology: "Undo Cancellation Apology",
  order_delivered: "Order Delivered",
  order_handed_over: "Order Handed Over (Pickup)",
  kit_shipped: "Kit Shipped",
  partial_shipment_notification: "Partial Shipment Notification",
  order_modified: "Order Modified",
  additional_payment_required: "Additional Payment Required",
  additional_payment_received: "Additional Payment Received",
};

export const ORDER_EMAIL_VARIABLES = [
  { key: "{{customerName}}", description: "Customer's name" },
  { key: "{{orderNumber}}", description: "Order number" },
  { key: "{{orderItems}}", description: "HTML table of order items" },
  { key: "{{subtotal}}", description: "Subtotal amount" },
  { key: "{{discountLine}}", description: "Coupon discount line, e.g. \"Discount (THANKS10): -$7.50\" (empty when no code was used)" },
  { key: "{{tax}}", description: "Tax amount" },
  { key: "{{shippingCost}}", description: "Shipping cost" },
  { key: "{{orderTotal}}", description: "Order total" },
  { key: "{{trackingNumber}}", description: "Tracking number" },
  { key: "{{trackingUrl}}", description: "Tracking URL" },
  { key: "{{cancellationReason}}", description: "Cancellation reason" },
  { key: "{{shippingAddress}}", description: "Shipping address" },
  { key: "{{siteUrl}}", description: "Website URL" },
  { key: "{{accountUrl}}", description: "Account orders URL" },
  { key: "{{confirmationMessage}}", description: "Contextual confirmation message (payment vs pickup)" },
  { key: "{{carrierName}}", description: "Shipping carrier (e.g., USPS, FedEx)" },
  { key: "{{shipDate}}", description: "Date the order was shipped" },
  { key: "{{programName}}", description: "Program name (for kit emails)" },
  { key: "{{editReason}}", description: "Reason the order was edited" },
  { key: "{{changeSummary}}", description: "HTML summary of item changes" },
  { key: "{{previousTotal}}", description: "Total before edit" },
  { key: "{{newTotal}}", description: "Total after edit" },
  { key: "{{amountPaid}}", description: "Amount already paid" },
  { key: "{{balanceDue}}", description: "Remaining balance due" },
  { key: "{{paymentUrl}}", description: "URL for customer to pay balance" },
];

export const DEFAULT_ORDER_EMAILS: Record<OrderEmailType, OrderEmailTemplate> = {
  order_confirmation: {
    subject: "Order #{{orderNumber}} confirmed",
    htmlBody: `<!DOCTYPE html>
<html><head><meta charset="utf-8"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333;">
  <div style="text-align:center;margin-bottom:24px;">
    <h1 style="color:#16a34a;margin:0;">Order Confirmed!</h1>
  </div>
  <p>Hi {{customerName}},</p>
  <p>{{confirmationMessage}}</p>
  <div style="background:#f9fafb;border-radius:8px;padding:16px;margin:20px 0;">
    <p style="margin:0 0 8px;"><strong>Order #{{orderNumber}}</strong></p>
    <table style="width:100%;border-collapse:collapse;">
      <thead><tr>
        <th style="padding:8px;text-align:left;border-bottom:2px solid #e5e7eb;">Item</th>
        <th style="padding:8px;text-align:center;border-bottom:2px solid #e5e7eb;">Qty</th>
        <th style="padding:8px;text-align:right;border-bottom:2px solid #e5e7eb;">Amount</th>
      </tr></thead>
      <tbody>{{orderItems}}</tbody>
    </table>
    <div style="margin-top:12px;text-align:right;">
      <p style="margin:4px 0;">Subtotal: \${{subtotal}}</p>
      {{discountLine}}
      <p style="margin:4px 0;">Tax: \${{tax}}</p>
      {{shippingCost}}
      <p style="margin:4px 0;font-size:18px;"><strong>Total: \${{orderTotal}}</strong></p>
    </div>
  </div>
  {{shippingAddress}}
  <div style="text-align:center;margin:24px 0;">
    <a href="{{accountUrl}}" style="background:#16a34a;color:white;padding:12px 24px;text-decoration:none;border-radius:6px;display:inline-block;">View Order</a>
  </div>
  <p style="color:#6b7280;font-size:12px;margin-top:32px;">If you have any questions, reply to this email or contact us at cs@atlifeline.org</p>
</body></html>`,
    isActive: true,
  },

  shipping_notification: {
    subject: "Your Order #{{orderNumber}} Has Shipped via {{carrierName}}!",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#16a34a;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Your Order Has Shipped!</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>Great news! Your order <strong>#{{orderNumber}}</strong> has been shipped via <strong>{{carrierName}}</strong> and is on its way to you.</p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 4px;font-weight:600;color:#166534;">Tracking Information</p>
      {{trackingNumber}}
      <p style="margin:4px 0;color:#4b5563;font-size:14px;">Shipped on: {{shipDate}}</p>
    </div>
    {{shippingAddress}}
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
    </table>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
        View Order Details
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">Thank you for shopping with Lifeline Wellness!</p>
  </div>
</div>`,
    isActive: true,
  },

  order_cancelled: {
    subject: "Order #{{orderNumber}} Has Been Cancelled",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#dc2626;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Order Cancelled</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>We're writing to let you know that your order <strong>#{{orderNumber}}</strong> has been cancelled.</p>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 4px;font-weight:600;color:#991b1b;">Reason for Cancellation</p>
      <p style="margin:0;color:#4b5563;">{{cancellationReason}}</p>
    </div>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
      <tr style="font-weight:bold;">
        <td style="padding:8px;" colspan="2">Order Total</td>
        <td style="padding:8px;text-align:right;">\${{orderTotal}}</td>
      </tr>
    </table>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#4b5563;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
        View Your Orders
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">If you have any questions, please don't hesitate to contact us at <a href="mailto:cs@atlifeline.org" style="color:#16a34a;">cs@atlifeline.org</a></p>
  </div>
</div>`,
    isActive: true,
  },

  undo_cancel_apology: {
    subject: "Update: Order #{{orderNumber}} Is Back On!",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#16a34a;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Good News — Your Order Is Back On!</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>We sincerely apologize for the confusion. The cancellation of your order <strong>#{{orderNumber}}</strong> was made in error.</p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0;font-weight:600;color:#166534;">Your order is being processed and will be on its way to you shortly.</p>
    </div>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
      <tr style="font-weight:bold;">
        <td style="padding:8px;" colspan="2">Order Total</td>
        <td style="padding:8px;text-align:right;">\${{orderTotal}}</td>
      </tr>
    </table>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
        View Order Details
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">We're sorry for any inconvenience caused. If you have any questions, please contact us at <a href="mailto:cs@atlifeline.org" style="color:#16a34a;">cs@atlifeline.org</a></p>
  </div>
</div>`,
    isActive: true,
  },

  order_delivered: {
    subject: "Your Order #{{orderNumber}} Has Been Delivered!",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#16a34a;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Your Order Has Been Delivered!</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>Great news! Your order <strong>#{{orderNumber}}</strong> has been delivered.</p>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
      <tr style="font-weight:bold;">
        <td style="padding:8px;" colspan="2">Order Total</td>
        <td style="padding:8px;text-align:right;">\${{orderTotal}}</td>
      </tr>
    </table>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
        View Order Details
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">Thank you for shopping with Lifeline Wellness! We hope you enjoy your purchase.</p>
  </div>
</div>`,
    isActive: true,
  },

  order_handed_over: {
    subject: "Order #{{orderNumber}} — Picked Up!",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#16a34a;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Order Picked Up!</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>Your order <strong>#{{orderNumber}}</strong> has been handed over. Thank you for picking it up!</p>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
      <tr style="font-weight:bold;">
        <td style="padding:8px;" colspan="2">Order Total</td>
        <td style="padding:8px;text-align:right;">\${{orderTotal}}</td>
      </tr>
    </table>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
        View Order Details
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">Thank you for shopping with Lifeline Wellness! We hope you enjoy your purchase.</p>
  </div>
</div>`,
    isActive: true,
  },

  kit_shipped: {
    subject: "Your {{programName}} Kit Has Shipped!",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#16a34a;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Your Kit Has Shipped!</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>Your <strong>{{programName}}</strong> kit has been shipped via <strong>{{carrierName}}</strong> and is on its way to you!</p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 4px;font-weight:600;color:#166534;">Tracking Information</p>
      {{trackingNumber}}
      <p style="margin:4px 0;color:#4b5563;font-size:14px;">Shipped on: {{shipDate}}</p>
    </div>
    {{shippingAddress}}
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
        View Your Enrollment
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">Thank you for enrolling with Lifeline Wellness! We hope you enjoy your program.</p>
  </div>
</div>`,
    isActive: true,
  },

  order_modified: {
    subject: "Order #{{orderNumber}} Has Been Updated",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#d97706;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Your Order Has Been Updated</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>Your order <strong>#{{orderNumber}}</strong> has been modified.</p>
    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 4px;font-weight:600;color:#92400e;">Reason for Change</p>
      <p style="margin:0;color:#4b5563;">{{editReason}}</p>
    </div>
    <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 8px;font-weight:600;color:#0c4a6e;">What Changed</p>
      {{changeSummary}}
    </div>
    <p style="font-weight:600;margin:16px 0 8px;">Updated Items:</p>
    <table style="width:100%;border-collapse:collapse;margin:0 0 20px;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
    </table>
    <div style="background:#f9fafb;border-radius:8px;padding:16px;margin:20px 0;">
      <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
        <span style="color:#6b7280;">Previous Total:</span>
        <span style="text-decoration:line-through;color:#6b7280;">\${{previousTotal}}</span>
      </div>
      <div style="display:flex;justify-content:space-between;">
        <span style="font-weight:600;">New Total:</span>
        <span style="font-weight:600;font-size:18px;">\${{newTotal}}</span>
      </div>
    </div>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#d97706;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">View Order</a>
    </p>
    <p style="color:#6b7280;font-size:14px;">If you have any questions, please contact us at <a href="mailto:cs@atlifeline.org" style="color:#d97706;">cs@atlifeline.org</a></p>
  </div>
</div>`,
    isActive: true,
  },

  partial_shipment_notification: {
    subject: "Another shipment for your order #{{orderNumber}}",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#16a34a;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Another Shipment Is On Its Way!</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>Part of your order <strong>#{{orderNumber}}</strong> has shipped via <strong>{{carrierName}}</strong>.</p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 4px;font-weight:600;color:#166534;">Tracking Information</p>
      {{trackingNumber}}
      <p style="margin:4px 0;color:#4b5563;font-size:14px;">Shipped on: {{shipDate}}</p>
    </div>
    {{shippingAddress}}
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
    </table>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
        View Order Details
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">Thank you for shopping with Lifeline Wellness!</p>
  </div>
</div>`,
    isActive: true,
  },

  additional_payment_required: {
    subject: "Additional Payment Required for Order #{{orderNumber}}",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#d97706;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Additional Payment Required</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>Your order <strong>#{{orderNumber}}</strong> has been updated and requires an additional payment to continue processing.</p>
    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 8px;font-weight:600;color:#92400e;">Payment Summary</p>
      <p style="margin:4px 0;color:#4b5563;">Amount Paid: \${{amountPaid}}</p>
      <p style="margin:4px 0;color:#4b5563;">New Order Total: \${{newTotal}}</p>
      <p style="margin:4px 0;font-weight:600;color:#92400e;font-size:18px;">Balance Due: \${{balanceDue}}</p>
    </div>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{paymentUrl}}" style="display:inline-block;background:#d97706;color:white;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;">
        Pay \${{balanceDue}} Now
      </a>
    </p>
    <p style="color:#6b7280;font-size:13px;text-align:center;">Your order will not be shipped until the balance is paid.</p>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
    </table>
    <p style="text-align:center;margin:16px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;color:#d97706;text-decoration:underline;font-weight:600;font-size:14px;">
        View Order Details
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">If you have any questions, please contact us at <a href="mailto:cs@atlifeline.org" style="color:#d97706;">cs@atlifeline.org</a></p>
  </div>
</div>`,
    isActive: true,
  },

  additional_payment_received: {
    subject: "Payment Received for Order #{{orderNumber}} - Thank You!",
    htmlBody: `<div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;">
  <div style="background:#16a34a;padding:24px;text-align:center;border-radius:12px 12px 0 0;">
    <h1 style="color:white;margin:0;font-size:24px;">Payment Received!</h1>
  </div>
  <div style="padding:24px;background:white;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 12px 12px;">
    <p>Hi {{customerName}},</p>
    <p>We've received your additional payment for order <strong>#{{orderNumber}}</strong>. Your order is now fully paid and will continue processing.</p>
    <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:20px 0;">
      <p style="margin:0 0 8px;font-weight:600;color:#166534;">Payment Confirmed</p>
      <p style="margin:4px 0;color:#4b5563;">Additional Payment: \${{balanceDue}}</p>
      <p style="margin:4px 0;font-weight:600;color:#166534;font-size:18px;">Total Paid: \${{orderTotal}}</p>
    </div>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#f9fafb;">
        <th style="padding:8px;text-align:left;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
      {{orderItems}}
    </table>
    <p style="text-align:center;margin:24px 0;">
      <a href="{{accountUrl}}" style="display:inline-block;background:#16a34a;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
        View Order Details
      </a>
    </p>
    <p style="color:#6b7280;font-size:14px;">Thank you for shopping with Lifeline Wellness!</p>
  </div>
</div>`,
    isActive: true,
  },
};
