import React, { useState, useEffect } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { RefreshCw, Lock, Check, ArrowLeft } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";

const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

interface SubscriptionCheckoutProps {
  productId: string;
  variantId?: string;
  productName: string;
  productImage?: string;
  interval: "weekly" | "biweekly" | "monthly";
  quantity: number;
  pricePerUnit: number;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  customerEmail: string;
  onSuccess: (subscriptionId: string) => void;
  onBack: () => void;
}

const intervalLabels: Record<string, string> = {
  weekly: "Every week",
  biweekly: "Every 2 weeks",
  monthly: "Every month",
};

export default function SubscriptionCheckout({
  productId,
  variantId,
  productName,
  productImage,
  interval,
  quantity,
  pricePerUnit,
  shippingAddress,
  customerEmail,
  onSuccess,
  onBack,
}: SubscriptionCheckoutProps) {
  const { user } = useAuth();
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [stripeCustomerId, setStripeCustomerId] = useState<string>("");
  const [stripePriceId, setStripePriceId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    createSetupIntent();
  }, []);

  const createSetupIntent = async () => {
    try {
      setLoading(true);
      const token = await user?.getIdToken();
      const apiUrl = import.meta.env.VITE_API_URL || "/api";

      const response = await fetch(`${apiUrl}/subscriptions/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId,
          variantId,
          productName,
          productImage,
          interval,
          quantity,
          pricePerUnit,
          customerEmail,
          customerId: user?.uid,
          shippingAddress,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to setup subscription");
      }

      const data = await response.json();
      setClientSecret(data.clientSecret);
      setStripeCustomerId(data.stripeCustomerId);
      setStripePriceId(data.stripePriceId);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-4">
        <div className="w-8 h-8 border-2 border-brand-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Setting up subscription...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
        <button
          onClick={onBack}
          className="px-4 py-2 text-brand-primary hover:underline"
        >
          Go back
        </button>
      </div>
    );
  }

  if (!clientSecret || !stripePromise) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Payment system unavailable</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Subscription Summary */}
      <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-xl p-4">
        <div className="flex items-center gap-3 mb-3">
          <RefreshCw className="w-5 h-5 text-brand-primary" />
          <h3 className="font-semibold text-gray-900 dark:text-white">Subscription Summary</h3>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">{productName} x{quantity}</span>
            <span className="text-gray-900 dark:text-white">${(pricePerUnit * quantity).toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600 dark:text-gray-400">Delivery</span>
            <span className="text-gray-900 dark:text-white">{intervalLabels[interval]}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-dark-border font-medium">
            <span className="text-gray-900 dark:text-white">Per delivery</span>
            <span className="text-brand-primary">${(pricePerUnit * quantity).toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Payment Form */}
      <Elements
        stripe={stripePromise}
        options={{
          clientSecret,
          appearance: {
            theme: "stripe",
            variables: { colorPrimary: "#2D8B6F" },
          },
        }}
      >
        <SetupForm
          stripeCustomerId={stripeCustomerId}
          stripePriceId={stripePriceId}
          productId={productId}
          variantId={variantId}
          productName={productName}
          productImage={productImage}
          interval={interval}
          quantity={quantity}
          pricePerUnit={pricePerUnit}
          customerId={user?.uid || ""}
          customerEmail={customerEmail}
          shippingAddress={shippingAddress}
          onSuccess={onSuccess}
          onBack={onBack}
        />
      </Elements>
    </div>
  );
}

function SetupForm({
  stripeCustomerId,
  stripePriceId,
  productId,
  variantId,
  productName,
  productImage,
  interval,
  quantity,
  pricePerUnit,
  customerId,
  customerEmail,
  shippingAddress,
  onSuccess,
  onBack,
}: {
  stripeCustomerId: string;
  stripePriceId: string;
  productId: string;
  variantId?: string;
  productName: string;
  productImage?: string;
  interval: string;
  quantity: number;
  pricePerUnit: number;
  customerId: string;
  customerEmail: string;
  shippingAddress: any;
  onSuccess: (id: string) => void;
  onBack: () => void;
}) {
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
      const { error: setupError } = await stripe.confirmSetup({
        elements,
        redirect: "if_required",
      });

      if (setupError) {
        setError(setupError.message || "Setup failed");
        setProcessing(false);
        return;
      }

      // Activate the subscription
      const token = await (window as any).firebase?.auth?.()?.currentUser?.getIdToken?.();
      const apiUrl = import.meta.env.VITE_API_URL || "/api";

      const response = await fetch(`${apiUrl}/subscriptions/activate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          stripeCustomerId,
          stripePriceId,
          productId,
          variantId,
          productName,
          productImage,
          interval,
          quantity,
          pricePerUnit,
          customerId,
          customerEmail,
          shippingAddress,
        }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to activate subscription");
      }

      const result = await response.json();
      onSuccess(result.id);
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />

      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg text-sm">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={!stripe || processing}
        className="w-full py-3 bg-brand-primary text-white rounded-lg font-semibold
                 hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                 transition-colors flex items-center justify-center gap-2"
      >
        {processing ? (
          <>
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Processing...
          </>
        ) : (
          <>
            <Lock className="w-4 h-4" />
            Start Subscription
          </>
        )}
      </button>

      <button
        type="button"
        onClick={onBack}
        className="w-full py-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white text-sm flex items-center justify-center gap-1"
      >
        <ArrowLeft className="w-4 h-4" />
        Go back
      </button>

      <div className="flex items-center justify-center gap-2 text-xs text-gray-400">
        <Lock className="w-3 h-3" />
        <span>Secure payment powered by Stripe. Cancel anytime.</span>
      </div>
    </form>
  );
}
