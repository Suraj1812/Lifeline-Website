import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import {
  ShoppingBag,
  CreditCard,
  Truck,
  ChevronLeft,
  Lock,
  Check,
  AlertCircle,
  MapPin,
  ChevronDown,
  RefreshCw,
  Banknote,
  Smartphone,
} from "lucide-react";
import { useCart } from "../contexts/CartContext";
import { useAuth } from "../contexts/AuthContext";
import { ordersApi, paymentsApi, usersApi, subscriptionsApi, CreateOrderData, Order, getActiveRegion } from "../services/api";
import {
  trackBeginCheckout,
  trackAddShippingInfo,
  trackAddPaymentInfo,
  trackPurchase,
  trackCheckoutShippingMethodSelected,
  trackCheckoutErrorShown,
} from "@/services/analytics";
import { useCheckoutCoupon, COUPON_INPUT_ID } from "@/hooks/useCheckoutCoupon";
import { usePromoSale } from "@/hooks/usePromoTicker";
import { useAutoSale } from "@/hooks/useAutoSale";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import CouponBox from "@/components/checkout/CouponBox";
import CheckoutCodeNotice, { type CodeNotice } from "@/components/checkout/CheckoutCodeNotice";
import ServerOrderFigures, { OrderSavedLine } from "@/components/checkout/ServerOrderFigures";
import { getShopperZone } from "@/utils/localDateWindow";
import { couponDiscountFor, eligibleSubtotal } from "@/utils/couponMath";
import { isSaleExcluded, saleDiscountFor, saleLineDiscount } from "@/utils/autoSale";
import { calculateShipping, DEFAULT_SHIPPING_CONFIG, ShippingCalculationResult } from "../services/shippingCalculator";
import { useStoreSettings } from "../services/storeSettings";
import ShippingMethodSelector, { ShippingMethod } from "../components/checkout/ShippingMethodSelector";
import PaymentMethodSelector, { CheckoutPaymentMethod } from "../components/checkout/PaymentMethodSelector";
import { firestoreLeadsApi } from "../services/firestoreLeads";
import DyhPromoCard from "../components/promos/DyhPromoCard";
import { DYH_PROGRAM_PATH, DYH_LP_PATH, buildDyhUrl } from "../constants/dyhPromo";
import { decryptName, decryptEmail, decryptPhone } from "../services/encryption";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../services/firebase";
import PhoneInput from "../components/ui/PhoneInput";
import { lightPhoto } from "@/utils/lightPhoto";
import { useTheme } from "@/components/ThemeContext";
import { validatePhoneNumber, formatPhoneForStorage } from "@/services/phoneValidation";
import { bufferEvent } from "@/services/journeyEventBuffer";
import { getConsentState, getOrCreateSessionId, captureUTMParams } from "@/services/journeySession";
import { identifyLead } from "@/services/journeyIdentity";
import { checkoutModeFor, storeOrderIdentity } from "@/services/orderEntry";
import { getAttributionSnapshot, leadAttributionField } from "@/services/attributionSnapshot";
import { signInPathFor } from "@/utils/pointsCode";

// When a Wellness Points code is already on the customer's own unpaid order, the API's
// error carries that order's id (ApiError.data.pendingOrderId). Null for every other error.
function pendingOrderIdOf(err: unknown): string | null {
  const id = (err as { data?: { pendingOrderId?: unknown } } | null | undefined)?.data?.pendingOrderId;
  return typeof id === "string" && id !== "" ? id : null;
}

// The order route stopped because of the code (no order was created): it refused the code
// (400 couponRefused) or could not check it (503 couponCheckFailed). Null for every other error.
function codeProblemOf(err: unknown): CodeNotice | null {
  const data = (err as { data?: { couponRefused?: unknown; couponCheckFailed?: unknown } } | null | undefined)?.data;
  const message = err instanceof Error && err.message ? err.message : "We couldn't use that code.";
  if (data?.couponRefused === true) return { kind: "refused", message };
  if (data?.couponCheckFailed === true) return { kind: "check_failed", message };
  return null;
}

// After a refusal the submit button stays disabled this long, so a second tap cannot pay full price by accident.
const REFUSAL_COOLDOWN_MS = 1500;

// Parse a stored phone like "+1 1234567890" into { code: "+1", number: "1234567890" }
function parsePhoneCode(phone: string): { code: string; number: string } {
  if (!phone) return { code: "+1", number: "" };
  const match = phone.match(/^(\+\d{1,3})\s*(.*)$/);
  if (match) {
    return { code: match[1], number: match[2].replace(/[^\d]/g, "") };
  }
  return { code: "+1", number: phone.replace(/[^\d]/g, "") };
}

/**
 * Canonicalize the checkout phone into the "+<code> <digits>" shape that
 * formatPhoneForStorage produces and that existing orders already use.
 *
 * Single source of truth for both the submit gate and the value we persist, so
 * the two can never disagree. Previously the payload was built inline with a
 * `${phoneCode} ${phone}` fallback, which turned a blank field into the literal
 * string "+1 " — truthy, so it passed every downstream guard and reached
 * ShipStation as a phone with no digits.
 */
function canonicalizeCheckoutPhone(
  rawPhone: string,
  fallbackCode: string,
): { phone: string | null; error: string | null } {
  const raw = (rawPhone || "").trim();
  if (!raw) return { phone: null, error: "Phone number is required" };

  const match = raw.match(/^(\+\d{1,3})\s*(.*)$/);
  const code = match ? match[1] : fallbackCode;
  const digits = (match ? match[2] : raw).replace(/[^\d]/g, "");

  let result = validatePhoneNumber(digits, code);

  // Tolerate a duplicated country code. People routinely type "1-555-123-4567"
  // with the leading country digit already selected in the dropdown, which
  // would otherwise fail the exact-length rule and block a legitimate order.
  if (!result.isValid) {
    const codeDigits = code.replace(/[^\d]/g, "");
    if (codeDigits && digits.length > codeDigits.length && digits.startsWith(codeDigits)) {
      const retry = validatePhoneNumber(digits.slice(codeDigits.length), code);
      if (retry.isValid) result = retry;
    }
  }

  if (!result.isValid) {
    return { phone: null, error: result.error || "Please enter a valid phone number" };
  }
  return { phone: formatPhoneForStorage(code, result.cleanedNumber), error: null };
}

// Initialize Stripe only if key is configured
const stripeKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripeKey ? loadStripe(stripeKey) : null;

interface CheckoutFormData {
  email: string;
  name: string;
  phone: string;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
}

interface SavedAddress {
  id: string;
  label: string;
  type: "home" | "work" | "other";
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

// The checkout form with nothing in it: where a staff member starts when placing an order for
// a customer (One Record B1).
const EMPTY_CHECKOUT_FORM: CheckoutFormData = {
  email: "",
  name: "",
  phone: "",
  address: { street: "", city: "", state: "", zipCode: "", country: "United States" },
};

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { items, subtotal, tax, total, clearCart, totalWeight, taxEnabled, taxRatePercent, refreshPrices } = useCart();
  const { user, userProfile, hasAnyAdminRole, signOut } = useAuth();
  // Staff entry (One Record B1): "Placing this order for a customer". Only an admin sees the
  // switch, and the server re-checks the role. While it is on, nothing from the staff member's
  // own account is used (services/orderEntry.ts).
  const [isStaffEntry, setIsStaffEntry] = useState(false);
  const staffEntryActive = isStaffEntry && hasAnyAdminRole;
  const checkoutMode = checkoutModeFor(staffEntryActive);
  const [step, setStep] = useState<"info" | "payment" | "confirmation">("info");
  const [order, setOrder] = useState<Order | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  // The customer's own unpaid order that already has the coupon code, when `error` says so.
  const [errorPendingOrderId, setErrorPendingOrderId] = useState<string | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const { shipping: storeShipping } = useStoreSettings();
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>("standard");
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<CheckoutPaymentMethod>("card");
  const [shippingResult, setShippingResult] = useState<ShippingCalculationResult | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);

  const [subscriptionMeta, setSubscriptionMeta] = useState<Array<{ clientSecret: string; stripeCustomerId: string; stripePriceId: string; stripeSubscriptionId: string; item: typeof items[0] }>>([]);
  const [isSubscriptionCheckout, setIsSubscriptionCheckout] = useState(false);
  const [phoneCode, setPhoneCode] = useState("+1");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  // Bumped only when the customer explicitly picks a saved address, to remount
  // PhoneInput so its one-shot value parse re-runs. Deliberately not keyed on
  // selectedAddressId: that also changes during the async default-address load,
  // which would remount (and steal focus) while someone is typing.
  const [addressFillSeq, setAddressFillSeq] = useState(0);

  // Discount code (Thanksgiving sale, plan F10): one-time items only; subscriptions never take codes.
  const couponItems = useMemo(
    () => items
      .filter((item) => !item.isSubscription)
      .map((item) => ({
        productId: item.productId,
        price: item.price,
        quantity: item.quantity,
        name: item.name,
        bundleComponents: item.bundleComponents?.map((component) => ({ productId: component.productId })),
      })),
    [items],
  );
  const hasSubscriptionItems = items.some((item) => item.isSubscription);
  const coupon = useCheckoutCoupon({ items: couponItems, staffEntry: staffEntryActive, disabled: hasSubscriptionItems, signedIn: !!user });
  const appliedCoupon = coupon.applied;
  const cpCodeInfo = coupon.cpCodeInfo;
  // The order route turned the code down or could not check it; shown under the submit button.
  const [codeNotice, setCodeNotice] = useState<CodeNotice | null>(null);
  const [isRefusalCooldown, setIsRefusalCooldown] = useState(false);
  // Phones and tablets: the code box sits right above the submit button instead of in the summary.
  const isWideLayout = useMediaQuery("(min-width: 1024px)");
  const focusCodeAfterBack = useRef(false);

  // The automatic sale (Black Friday), as the order route applies it: the same zone (staff entry:
  // Chicago), one-time lines it does not exclude, never the India store.
  const autoSale = useAutoSale({ staffEntry: staffEntryActive });
  const autoSaleRate = getActiveRegion() === "india" ? 0 : autoSale.rateFor("store");
  const autoSaleDiscount = autoSaleRate > 0 ? saleDiscountFor(items, autoSale.cfg, autoSaleRate) : 0;

  // The store sale code reminder, in the shopper's calendar (staff entry: Chicago). Not while the
  // automatic sale runs.
  const sale = usePromoSale({ staffEntry: staffEntryActive });
  const saleSavings = sale.inWindow && !autoSale.phase
    ? couponDiscountFor("percentage", sale.percentOff, eligibleSubtotal(couponItems, sale.excludedProductIds)) ?? 0
    : 0;

  const shippingCost = shippingMethod === "pickup" ? 0 : (shippingResult?.rate ?? 0);

  // Recalculate totals with the discount: the larger of the automatic sale and the code, never both.
  // A tie goes to the sale (the order route's rule).
  const couponDiscount = coupon.discount;
  const saleWins = autoSaleDiscount > 0 && autoSaleDiscount >= couponDiscount;
  const orderDiscount = saleWins ? autoSaleDiscount : couponDiscount;
  const discountedSubtotal = Math.round((subtotal - orderDiscount) * 100) / 100;
  const adjustedTax = taxEnabled ? Math.round(discountedSubtotal * (taxRatePercent / 100) * 100) / 100 : 0;
  const orderTotal = Math.round((discountedSubtotal + adjustedTax + shippingCost) * 100) / 100;

  // Free-shipping progress. The threshold comes from the SAME config the quote uses, so the
  // number promised to the customer can never disagree with the rule actually applied.
  const freeShippingThreshold =
    storeShipping.zoneBased?.freeShippingThreshold ??
    DEFAULT_SHIPPING_CONFIG.freeShippingThreshold ??
    0;
  // Compared against the subtotal BEFORE any code, because that is what calculateShipping tests
  // (the quote below is given `subtotal`). Free shipping is counted before the code.
  const amountToFreeShipping =
    freeShippingThreshold > 0
      ? Math.round((freeShippingThreshold - subtotal) * 100) / 100
      : 0;
  const qualifiesForFreeShipping = freeShippingThreshold > 0 && amountToFreeShipping <= 0;
  // Pickup is already free, so the nudge would only be noise there.
  const showFreeShippingNudge = shippingMethod !== "pickup" && freeShippingThreshold > 0;

  const oneTimeItems = items.filter(item => !item.isSubscription);
  const subscriptionItems = items.filter(item => item.isSubscription);
  const isMixedCart = oneTimeItems.length > 0 && subscriptionItems.length > 0;

  const { isDark } = useTheme();
  // Memoize Stripe Elements options to prevent PaymentElement remount on parent re-renders
  const stripeElementsOptions = useMemo(() => clientSecret ? {
    clientSecret,
    // Stripe draws the card fields in its own frame, so it is told the page's colours (styles/site.css).
    appearance: isDark
      ? {
          theme: "night" as const,
          variables: { colorPrimary: "#9AD6C4", colorBackground: "#232A29", colorText: "#F1F4F2", colorTextSecondary: "#BDC8C3" },
        }
      : { theme: "stripe" as const, variables: { colorPrimary: "#2D8B6F" } },
  } : undefined, [clientSecret, isDark]);

  const intervalLabels: Record<string, string> = {
    weekly: "Weekly",
    biweekly: "Every 2 weeks",
    monthly: "Monthly",
  };

  // The form filled from the signed-in person's own profile: the first-load prefill, unchanged.
  // Also used to put a staff member's own details back when they switch staff entry off.
  const ownCheckoutPrefill = (): CheckoutFormData => ({
    email: decryptEmail(userProfile?.email) || user?.email || "",
    name: decryptName(userProfile?.name) || user?.displayName || "",
    phone: decryptPhone(userProfile?.phone) || "",
    address: {
      street: "",
      city: "",
      state: "",
      zipCode: "",
      country: "United States",
    },
  });
  const [formData, setFormData] = useState<CheckoutFormData>(ownCheckoutPrefill);

  // Memoized handlers to prevent lag
  const handleFieldChange = useCallback((field: keyof CheckoutFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleAddressChange = useCallback((field: keyof CheckoutFormData["address"], value: string) => {
    setFormData(prev => ({ ...prev, address: { ...prev.address, [field]: value } }));
  }, []);

  const handlePhoneChange = useCallback((phone: string) => {
    setFormData(prev => ({ ...prev, phone }));
    setPhoneError(null);
  }, []);

  // Keep phoneCode in sync with the country dropdown. Without this the dropdown
  // selection never propagated, so a non-US number could be stamped "+1" on any
  // path where formData.phone lacks its own prefix.
  const handlePhoneCodeChange = useCallback((code: string) => {
    setPhoneCode(code);
  }, []);

  // Calculate shipping when ZIP code changes (debounced), skip for pickup
  useEffect(() => {
    if (shippingMethod === "pickup") {
      setShippingResult(null);
      return;
    }
    const zip = formData.address.zipCode.replace(/\D/g, "");
    if (zip.length >= 5) {
      setShippingLoading(true);
      // Small delay for debounce
      const timeout = setTimeout(() => {
        // Use the zone config saved in admin Settings. It was already being written there
        // but never read, so editing zone rates or the free-shipping threshold changed
        // nothing a customer saw. Falls back to the built-in default when the saved config
        // is absent or incomplete, so a malformed settings doc cannot break pricing.
        const savedZones = storeShipping.zoneBased;
        const zoneConfig =
          savedZones && Array.isArray(savedZones.zones) && savedZones.zones.length > 0
            ? savedZones
            : undefined;
        const result = calculateShipping(zip, totalWeight, subtotal, zoneConfig);
        setShippingResult(result);
        setShippingLoading(false);
      }, 300);
      return () => clearTimeout(timeout);
    } else {
      setShippingResult(null);
    }
  }, [formData.address.zipCode, totalWeight, subtotal, shippingMethod, storeShipping]);

  // Reset payment method to card when shipping changes away from pickup
  useEffect(() => {
    if (shippingMethod !== "pickup") {
      setCheckoutPaymentMethod("card");
    }
  }, [shippingMethod]);

  // Redirect if cart is empty
  useEffect(() => {
    if (items.length === 0 && step !== "confirmation") {
      navigate("/store");
    }
  }, [items, step, navigate]);

  // Track begin_checkout when page loads
  useEffect(() => {
    if (items.length > 0 && step === "info") {
      trackBeginCheckout(items, total);
      if (getConsentState()) {
        bufferEvent('checkout_started', {
          metadata: { itemCount: items.length, total }
        });
      }
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Pre-fill form when user data loads (never while a staff member enters an order for a customer)
  useEffect(() => {
    if (userProfile && checkoutMode.prefillOwnDetails) {
      setFormData((prev) => ({
        ...prev,
        email: decryptEmail(userProfile.email) || prev.email,
        name: decryptName(userProfile.name) || prev.name,
        phone: decryptPhone(userProfile.phone) || prev.phone,
      }));
    }
  }, [userProfile, checkoutMode.prefillOwnDetails]);

  // Load saved addresses
  useEffect(() => {
    // Cancelled when the effect re-runs or the page closes, so a late answer can never fill the
    // form after staff entry was switched on (One Record B1).
    let cancelled = false;
    const loadSavedAddresses = async () => {
      if (!user || !checkoutMode.useSavedAddresses) return;
      try {
        const addressDoc = await getDoc(doc(db, "user_addresses", user.uid));
        if (cancelled) return;
        if (addressDoc.exists()) {
          const addresses = addressDoc.data().addresses || [];
          setSavedAddresses(addresses);

          // Auto-select default address
          const defaultAddr = addresses.find((a: SavedAddress) => a.isDefault);
          if (defaultAddr) {
            setSelectedAddressId(defaultAddr.id);
            const parsed = parsePhoneCode(defaultAddr.phone || "");
            setPhoneCode(parsed.code);
            // Auto-fill the address
            setFormData((prev) => ({
              ...prev,
              name: defaultAddr.fullName || prev.name,
              // This effect resolves asynchronously, so it can land after the
              // customer has started typing. Never clobber what they entered —
              // they did not ask for this address to load.
              phone: prev.phone || (parsed.number ? formatPhoneForStorage(parsed.code, parsed.number) : ""),
              address: {
                street: defaultAddr.addressLine1 + (defaultAddr.addressLine2 ? `, ${defaultAddr.addressLine2}` : ""),
                city: defaultAddr.city,
                state: defaultAddr.state,
                zipCode: defaultAddr.zipCode,
                country: defaultAddr.country,
              },
            }));
          }
        }
      } catch (err) {
        console.error("Failed to load saved addresses:", err);
      }
    };
    loadSavedAddresses();
    return () => {
      cancelled = true;
    };
  }, [user, checkoutMode.useSavedAddresses]);

  // Handle saved address selection
  const handleAddressSelect = (addressId: string) => {
    setSelectedAddressId(addressId);
    if (addressId === "") {
      // Manual entry - clear address fields
      setFormData((prev) => ({
        ...prev,
        address: {
          street: "",
          city: "",
          state: "",
          zipCode: "",
          country: "United States",
        },
      }));
      return;
    }
    const address = savedAddresses.find((a) => a.id === addressId);
    if (address) {
      const parsed = parsePhoneCode(address.phone || "");
      setPhoneCode(parsed.code);
      setPhoneError(null);
      if (parsed.number) setAddressFillSeq((n) => n + 1);
      setFormData((prev) => ({
        ...prev,
        name: address.fullName || prev.name,
        // Explicit user action: picking an address should apply its phone.
        phone: parsed.number ? formatPhoneForStorage(parsed.code, parsed.number) : prev.phone,
        address: {
          street: address.addressLine1 + (address.addressLine2 ? `, ${address.addressLine2}` : ""),
          city: address.city,
          state: address.state,
          zipCode: address.zipCode,
          country: address.country,
        },
      }));
    }
  };

  // Staff entry switch (One Record B1). On: clear everything that came from the staff member's
  // own account. Off: put their own details back; their saved addresses reload by themselves.
  const handleStaffEntryChange = (checked: boolean) => {
    setIsStaffEntry(checked);
    setSavedAddresses([]);
    setSelectedAddressId("");
    setPhoneCode("+1");
    setPhoneError(null);
    // PhoneInput reads its value once when it mounts, so remount it to show the new value.
    setAddressFillSeq((n) => n + 1);
    setFormData(
      checked
        ? { ...EMPTY_CHECKOUT_FORM, address: { ...EMPTY_CHECKOUT_FORM.address } }
        : ownCheckoutPrefill(),
    );
    // Staff entry judges dated codes in Chicago time, the shopper's own zone otherwise: check again.
    if (coupon.applied) void coupon.recheck(checked && hasAnyAdminRole);
  };

  // A newly applied code replaces any earlier refusal message.
  useEffect(() => {
    if (appliedCoupon) setCodeNotice(null);
  }, [appliedCoupon]);

  // After a refusal the button is disabled for a moment (never resubmitted automatically).
  useEffect(() => {
    if (!isRefusalCooldown) return;
    const timer = window.setTimeout(() => setIsRefusalCooldown(false), REFUSAL_COOLDOWN_MS);
    return () => window.clearTimeout(timer);
  }, [isRefusalCooldown]);

  // "Add a code" on the payment step comes back here: put the cursor in the code box.
  useEffect(() => {
    if (step !== "info" || !focusCodeAfterBack.current) return;
    focusCodeAfterBack.current = false;
    const frame = window.requestAnimationFrame(() => document.getElementById(COUPON_INPUT_ID)?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [step]);

  // Back from the payment step (also "Add a code"): the order made for step 2 is left behind, so the
  // code box unlocks and a new order is made with whatever is applied next.
  const backToInfo = (focusCode = false) => {
    focusCodeAfterBack.current = focusCode;
    setOrder(null);
    setClientSecret(null);
    setIsSubscriptionCheckout(false);
    setSubscriptionMeta([]);
    setStep("info");
  };

  const handleInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // A subscription bills the payer's saved card every cycle, so staff never set one up for a
    // customer (One Record B1). The submit button is disabled too; this is the guard behind it.
    if (!checkoutMode.allowSubscriptions && subscriptionItems.length > 0) return;

    // A code typed but not applied would be lost and the order placed at full price: stop and say so.
    if (coupon.hasUnappliedCode) {
      coupon.flagUnapplied();
      document.getElementById(COUPON_INPUT_ID)?.focus();
      return;
    }
    if (isRefusalCooldown) return;

    // A phone number is required for every order, shipped and pickup alike:
    // ShipStation refuses to create a shipment without one.
    //
    // This gate MUST stay above setLoading(true) — the only setLoading(false)
    // lives in the try/finally below, so an early return placed after it would
    // permanently disable the Continue button.
    const { phone: customerPhone, error: phoneProblem } =
      canonicalizeCheckoutPhone(formData.phone, phoneCode);
    if (phoneProblem || !customerPhone) {
      const message = phoneProblem || "Please enter a valid phone number";
      setPhoneError(message);
      trackCheckoutErrorShown(message, "info", "phone_invalid");
      return;
    }
    setPhoneError(null);

    setLoading(true);
    setError(null);
    setErrorPendingOrderId(null);
    setCodeNotice(null);

    // Track add_shipping_info event
    trackAddShippingInfo(items, total, shippingMethod);

    try {
      // Track checkout lead in CRM (for abandoned checkout tracking)
      const nameParts = formData.name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';

      // Staff entry: the staff browser's campaign tags are not the customer's (G design C5).
      const utmParams = checkoutMode.creditThisVisit ? captureUTMParams() : {};
      await firestoreLeadsApi.createOrUpdate({
        ...(checkoutMode.creditThisVisit ? leadAttributionField() : {}), // G1b-1: never the staff device's visit
        firstName,
        lastName,
        email: formData.email,
        phone: customerPhone,
        source: 'checkout',
        sourceDetail: `Cart value: $${total.toFixed(2)}`,
        pageUrl: window.location.href,
        stage: 'new',
        stageChangedAt: new Date().toISOString(),
        temperature: 'hot',
        score: 85,
        tags: ['source:checkout', 'payment:pending'],
        followUpCount: 0,
        ...utmParams,
      }).catch(console.error);

      // Link journey session to lead (not for staff entry: the session is the staff member's)
      if (checkoutMode.linkJourneySession) identifyLead(formData.email).catch(() => {});

      // Subscription-only checkout
      if (subscriptionItems.length > 0 && oneTimeItems.length === 0) {
        setIsSubscriptionCheckout(true);

        // Create subscription setup for each subscription item
        const metas: typeof subscriptionMeta = [];
        for (const item of subscriptionItems) {
          const result = await subscriptionsApi.create({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.name,
            interval: item.subscriptionInterval!,
            quantity: item.quantity,
            pricePerUnit: item.price,
            customerEmail: formData.email,
            customerId: user?.uid,
            shippingAddress: shippingMethod === "pickup" ? undefined : formData.address,
          });
          metas.push({ ...result, item });
        }

        setSubscriptionMeta(metas);
        // Use the first subscription's SetupIntent clientSecret
        setClientSecret(metas[0].clientSecret);
        setStep("payment");
        return;
      }

      // Standard one-time order checkout
      const isPickup = shippingMethod === "pickup";
      const orderData: CreateOrderData = {
        items: oneTimeItems.map((item) => ({
          productId: item.productId,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          barcode: item.barcode,
          isBundle: item.isBundle,
          bundleComponents: item.bundleComponents?.map(bc => ({
            productId: bc.productId,
            name: bc.name,
            quantity: bc.quantity,
          })),
        })),
        customerEmail: formData.email,
        customerName: formData.name,
        customerPhone,
        ...storeOrderIdentity(staffEntryActive, user?.uid),
        paymentMethod: checkoutPaymentMethod,
        orderType: "online",
        shippingAddress: isPickup ? undefined : formData.address,
        shippingMethod,
        shippingCost,
        couponCode: appliedCoupon?.code,
        sessionId: checkoutMode.linkJourneySession ? getOrCreateSessionId() : undefined,
        attribution: checkoutMode.creditThisVisit ? getAttributionSnapshot() : undefined,
        // Referral / CP code metadata
        codeUsed: appliedCoupon?.code,
        codeType: cpCodeInfo?.codeType,
        cpAssociateId: cpCodeInfo?.cpAssociateId,
        referrerUserId: cpCodeInfo?.referrerUserId,
        // Dated sale codes are judged in this zone (staff entry: Chicago; the server forces it too).
        timeZone: getShopperZone({ staffEntry: staffEntryActive }),
      };

      const newOrder = await ordersApi.create(orderData);
      setOrder(newOrder);

      if (checkoutPaymentMethod === "cash_on_pickup" || checkoutPaymentMethod === "zelle") {
        // Cash on pickup / Zelle — skip Stripe, finalize directly
        // The order's own total, as the server saved it.
        if (checkoutMode.creditThisVisit) trackPurchase(newOrder.id, items, typeof newOrder.total === "number" ? newOrder.total : orderTotal, adjustedTax, shippingCost, newOrder.couponCode);
        trackAddPaymentInfo(oneTimeItems, orderTotal, checkoutPaymentMethod);

        // Update lead in CRM - mark as converted
        const crmTag = checkoutPaymentMethod === "zelle" ? "payment:zelle" : "payment:cash_on_pickup";
        try {
          const existingLead = await firestoreLeadsApi.getByEmail(formData.email);
          if (existingLead) {
            await firestoreLeadsApi.update(existingLead.id, {
              tags: [...(existingLead.tags || []).filter(t => t !== 'payment:pending'), crmTag],
            });
          }
        } catch (err) {
          console.error("Failed to update lead in CRM:", err);
        }

        // Sync to FGFunnels
        if (user?.uid && checkoutMode.syncOwnCrmProfile) {
          try {
            await usersApi.syncToFGFunnels(user.uid, newOrder.id);
          } catch (err) {
            console.error("Failed to sync to FGFunnels:", err);
          }
        }

        clearCart();
        setStep("confirmation");
      } else {
        // Create payment intent — use server-computed total to avoid rounding mismatches
        const { clientSecret: secret } = await paymentsApi.createIntent(
          newOrder.id,
          newOrder.total,
          formData.email,
          getOrCreateSessionId()
        );
        setClientSecret(secret);

        // Track add_payment_info event
        trackAddPaymentInfo(oneTimeItems, orderTotal, 'card');

        setStep("payment");
      }
    } catch (err: any) {
      const codeProblem = codeProblemOf(err);
      if (codeProblem) {
        // No order was made. A refused code is dropped and the button shows the new total; a code the
        // server could not check is kept so the shopper can simply try again.
        trackCheckoutErrorShown(
          codeProblem.message,
          "info",
          codeProblem.kind === "refused" ? `coupon_refused_${String(err?.data?.reason ?? "order")}` : "coupon_check_failed",
        );
        if (codeProblem.kind === "refused") {
          coupon.dropRefused();
          setIsRefusalCooldown(true);
        }
        setCodeNotice(codeProblem);
      } else if (err?.status === 409 && err?.data?.priceChanged === true) {
        // A cart price is out of date. No order was made: the cart takes the current prices and the
        // shopper stays here to see the new total before placing the order again.
        const currentPrices = err.data.currentPrices;
        if (currentPrices && typeof currentPrices === "object") refreshPrices(currentPrices as Record<string, number>);
        const msg = "Prices changed – please refresh";
        trackCheckoutErrorShown(msg, "info", "prices_changed");
        setIsRefusalCooldown(true);
        setError(msg);
        setErrorPendingOrderId(null);
      } else {
        const msg = err.message || "Failed to create order. Please try again.";
        trackCheckoutErrorShown(msg, step === "info" ? "info" : "payment", "order_create_failed");
        setError(msg);
        setErrorPendingOrderId(pendingOrderIdOf(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = async () => {
    // Track purchase event (not from a staff device entering an order for a customer)
    if (order && checkoutMode.creditThisVisit) {
      trackPurchase(
        order.id,
        items,
        // The order's own total, as the server saved it.
        typeof order.total === "number" ? order.total : orderTotal,
        tax,
        shippingCost,
        order.couponCode
      );
    }

    // Update lead in CRM - mark as converted
    try {
      const existingLead = await firestoreLeadsApi.getByEmail(formData.email);
      if (existingLead) {
        await firestoreLeadsApi.update(existingLead.id, {
          // Don't set stage/pipeline here — webhook is the authoritative source
          // to avoid race conditions with isRepeat detection
          tags: [...(existingLead.tags || []).filter(t => t !== 'payment:pending'), 'payment:completed'],
        });
      }
    } catch (err) {
      console.error("Failed to update lead in CRM:", err);
    }

    // Sync to FGFunnels
    if (user?.uid && order && checkoutMode.syncOwnCrmProfile) {
      try {
        await usersApi.syncToFGFunnels(user.uid, order.id);
      } catch (err) {
        console.error("Failed to sync to FGFunnels:", err);
      }
    }

    // Auto-save checkout address to user's address book (skip for pickup)
    if (user?.uid && formData.address.street && shippingMethod !== "pickup" && checkoutMode.saveAddressToBook) {
      try {
        const addressDocRef = doc(db, "user_addresses", user.uid);
        const addressDoc = await getDoc(addressDocRef);
        const existingAddresses: SavedAddress[] = addressDoc.exists()
          ? addressDoc.data().addresses || []
          : [];

        const isDuplicate = existingAddresses.some(
          (a) =>
            a.addressLine1.toLowerCase() === formData.address.street.toLowerCase() &&
            a.city.toLowerCase() === formData.address.city.toLowerCase() &&
            a.zipCode === formData.address.zipCode
        );

        if (!isDuplicate) {
          const newAddress: SavedAddress = {
            id: Date.now().toString(),
            label: "",
            type: "home",
            fullName: formData.name,
            // Store the canonical "+<code> <digits>" shape. Saving the raw field
            // here is what seeded bare-digit phones into the address book, which
            // then fed the country-code fallback back on the next checkout.
            phone: canonicalizeCheckoutPhone(formData.phone, phoneCode).phone || formData.phone,
            addressLine1: formData.address.street,
            city: formData.address.city,
            state: formData.address.state,
            zipCode: formData.address.zipCode,
            country: formData.address.country,
            isDefault: existingAddresses.length === 0,
          };

          await setDoc(addressDocRef, {
            addresses: [...existingAddresses, newAddress],
            updatedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error("Failed to auto-save address:", err);
      }
    }

    clearCart();
    setStep("confirmation");
  };

  if (step === "confirmation" && (order || isSubscriptionCheckout)) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-dark-bg pt-24 pb-12">
        <div className="max-w-2xl mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-lg p-8 text-center"
          >
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
              <Check className="w-8 h-8 text-green-600 dark:text-green-400" />
            </div>

            <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
              {isSubscriptionCheckout
                ? "Subscription Activated!"
                : order?.paymentMethod === "cash_on_pickup" || order?.paymentMethod === "zelle"
                ? "Your Order Has Been Placed!"
                : "Order Confirmed!"}
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              {isSubscriptionCheckout
                ? "Your subscription has been set up successfully. You'll be billed on each cycle."
                : order?.paymentMethod === "cash_on_pickup" || order?.paymentMethod === "zelle"
                ? `Your order #${order!.orderNumber} has been placed successfully.`
                : `Thank you for your purchase. Your order #${order!.orderNumber} has been placed.`}
            </p>

            {!isSubscriptionCheckout && order && <OrderSavedLine order={order} />}

            {order?.paymentMethod === "cash_on_pickup" && (
              <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-4">
                <div className="flex items-start gap-3">
                  <Banknote className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                  <div className="text-left">
                    <p className="font-medium text-amber-800 dark:text-amber-300">
                      Please pay ${order.total.toFixed(2)} in cash when you pick up your order.
                    </p>
                    <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
                      Your order will be ready for pickup in 1-2 business days. We will notify you when it is ready.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {order?.paymentMethod === "zelle" && (
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mb-4">
                <div className="flex items-start gap-3">
                  <Smartphone className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                  <div className="text-left">
                    <p className="font-medium text-blue-800 dark:text-blue-300">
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
                    <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">
                      Your order will be ready for pickup once payment is confirmed. We will notify you when it is ready.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Cash and Zelle are paid later, so show the exact figures the order was saved with. */}
            {!isSubscriptionCheckout && order && (order.paymentMethod === "cash_on_pickup" || order.paymentMethod === "zelle") && (
              <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-4 mb-4 text-left text-sm">
                <ServerOrderFigures order={order} taxRatePercent={taxEnabled ? taxRatePercent : undefined} />
              </div>
            )}

            <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                A confirmation email has been sent to:
              </p>
              <p className="font-medium text-gray-900 dark:text-white">{formData.email}</p>
            </div>

            {!isSubscriptionCheckout && order && (
              <div className="mb-6">
                <DyhPromoCard
                  placement="checkout_confirmation"
                  email={formData.email}
                  headline="Ready to go deeper?"
                  subcopy="You just invested in your health. The 7-day Detox Your Health reset pairs perfectly with what you ordered."
                  primaryCta={{
                    label: "See if it's right for you",
                    to: buildDyhUrl(DYH_PROGRAM_PATH, "checkout_confirmation"),
                  }}
                  secondaryCta={{
                    label: "Learn more",
                    to: buildDyhUrl(DYH_LP_PATH, "checkout_confirmation"),
                  }}
                />
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => navigate("/store")}
                className="px-6 py-3 bg-brand-primary text-white rounded-lg font-semibold
                         hover:bg-opacity-90 transition-colors"
              >
                Continue Shopping
              </button>
              <button
                onClick={() => navigate(isSubscriptionCheckout ? "/account" : "/account/orders")}
                className="px-6 py-3 border border-gray-300 dark:border-dark-border text-gray-700
                         dark:text-gray-300 rounded-lg font-semibold hover:bg-gray-50
                         dark:hover:bg-dark-bgTertiary transition-colors"
              >
                {isSubscriptionCheckout ? "View Account" : "View Order"}
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  // A points code needs its owner's sign-in. The cart stays (CartContext keeps it), and the code
  // applies itself on return (useCheckoutCoupon). Someone signed in as another account signs out first,
  // because the sign-in page sends signed-in people straight back.
  const signInForPointsCode = async () => {
    if (user) {
      try { await signOut(); } catch { /* the sign-in page still opens */ }
    }
    navigate(signInPathFor("/checkout"));
  };

  // One code box on the page: in the summary on wide screens, right above the submit button on
  // phones and tablets (where the summary is below the form), and in the summary on step 2.
  const isCodeBoxAboveSubmit = step === "info" && !isWideLayout;
  // Step 2 shows the order's own figures, as saved by the server.
  const serverOrder = step === "payment" && order && !isSubscriptionCheckout ? order : null;
  // Whether the automatic sale is the discount used: the server's answer once the order exists
  // (it may have used the sale instead of the code, `couponIgnored`), the same best-of rule before.
  const saleIsUsed = serverOrder ? !!serverOrder.saleLabel : saleWins;
  const saleLabelShown = serverOrder ? (serverOrder.saleLabel ?? null) : saleWins ? (autoSale.phase?.label ?? null) : null;
  const couponBox = (
    <CouponBox
      input={coupon.input}
      onInputChange={coupon.setInput}
      onApply={() => { void coupon.apply(); }}
      onRemove={coupon.remove}
      appliedCode={appliedCoupon?.code ?? null}
      discount={couponDiscount}
      loading={coupon.loading}
      error={coupon.error}
      pendingOrderId={coupon.pendingOrderId}
      isLocked={step === "payment" && !hasSubscriptionItems}
      onAddCode={() => backToInfo(true)}
      disabledReason={hasSubscriptionItems ? "Codes don't apply to subscriptions" : undefined}
      saleCode={sale.inWindow && !autoSale.phase ? sale.code : undefined}
      saleSavings={saleSavings}
      saleName={sale.name}
      excludedNames={coupon.excludedNames}
      onSignIn={coupon.needsSignIn ? () => { void signInForPointsCode(); } : undefined}
      signInLabel={user ? "Switch account" : "Sign in"}
      hideSaleHint={codeNotice !== null}
      saleAppliedLabel={saleLabelShown}
    />
  );
  // After a refusal the button names the new price, so nobody pays it without seeing it.
  const refusedButtonLabel =
    codeNotice?.kind === "refused"
      ? `${checkoutPaymentMethod === "card" ? "Continue" : "Place order"} at $${orderTotal.toFixed(2)}`
      : null;

  return (
    // pt-28 clears the fixed navbar (88px tall); <main> already adds the sale strip's height.
    <div className="checkout min-h-screen bg-gray-50 dark:bg-dark-bg pt-28 pb-8">
      <div className="max-w-6xl mx-auto px-4">
        <div className="checkout-top">
        <div>
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-brand-primary transition-colors mb-4"
          >
            <ChevronLeft className="w-5 h-5" />
            Back
          </button>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Checkout</h1>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center ${
                step === "info"
                  ? "bg-brand-primary text-white"
                  : "bg-green-500 text-white"
              }`}
            >
              {step === "info" ? "1" : <Check className="w-5 h-5" />}
            </div>
            <span className="ml-2 font-medium text-gray-900 dark:text-white">Information</span>
          </div>
          <div className="w-16 h-0.5 bg-gray-300 dark:bg-gray-600 mx-4" />
          <div className="flex items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center ${
                step === "payment"
                  ? "bg-brand-primary text-white"
                  : step === "confirmation"
                  ? "bg-green-500 text-white"
                  : "bg-gray-300 dark:bg-gray-600 text-gray-500"
              }`}
            >
              {step === "confirmation" ? <Check className="w-5 h-5" /> : "2"}
            </div>
            <span
              className={`ml-2 font-medium ${
                step === "payment" || step === "confirmation"
                  ? "text-gray-900 dark:text-white"
                  : "text-gray-400"
              }`}
            >
              Payment
            </span>
          </div>
        </div>

        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form Section */}
          <div className="lg:col-span-2 min-w-0">
            {error && (
              <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-500" />
                <p className="text-red-600 dark:text-red-400">
                  {error}
                  {errorPendingOrderId && (
                    <>
                      {" "}
                      <Link to={`/account/orders/${encodeURIComponent(errorPendingOrderId)}`} className="underline font-medium">
                        Open that order
                      </Link>
                    </>
                  )}
                </p>
              </div>
            )}

            {step === "info" && (
              <motion.form
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                onSubmit={handleInfoSubmit}
                className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-sm p-6 space-y-6 overflow-hidden"
              >
                {/* Staff only (One Record B1): an order placed FOR a customer. The server re-checks the role. */}
                {hasAnyAdminRole && (
                  <div className="rounded-lg border border-gray-300 dark:border-dark-border bg-gray-50 dark:bg-dark-bgTertiary p-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isStaffEntry}
                        onChange={(e) => handleStaffEntryChange(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                      />
                      <span>
                        <span className="block font-medium text-gray-900 dark:text-white">
                          Placing this order for a customer
                        </span>
                        <span className="block text-sm text-gray-600 dark:text-gray-400">
                          Staff only. Your own details and saved addresses are not used. Enter the customer's details. The order is recorded as entered by you.
                        </span>
                      </span>
                    </label>
                  </div>
                )}

                {/* Contact Information */}
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2 min-w-0">
                    <CreditCard className="w-5 h-5 text-brand-primary flex-shrink-0" />
                    Contact Information
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2 min-w-0">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        value={formData.email}
                        onChange={(e) => handleFieldChange("email", e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.name}
                        onChange={(e) => handleFieldChange("name", e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                      />
                    </div>
                    <PhoneInput
                      key={addressFillSeq}
                      value={formData.phone}
                      onChange={handlePhoneChange}
                      onRawChange={handlePhoneCodeChange}
                      required
                      error={phoneError ?? undefined}
                      label="Phone"
                    />
                  </div>
                </div>

                {/* Shipping Method */}
                <div>
                  <ShippingMethodSelector
                    shippingResult={shippingResult}
                    selectedMethod={shippingMethod}
                    onSelect={(method) => {
                      setShippingMethod(method);
                      // GA4: shipping method changed (taxonomy §3.5)
                      trackCheckoutShippingMethodSelected(method);
                    }}
                    loading={shippingLoading}
                  />
                </div>

                {/* Payment Method (only for pickup) */}
                {shippingMethod === "pickup" && (
                  <div>
                    <PaymentMethodSelector
                      selectedMethod={checkoutPaymentMethod}
                      onSelect={setCheckoutPaymentMethod}
                    />
                  </div>
                )}

                {/* Shipping Address (hidden for pickup) */}
                {shippingMethod !== "pickup" && (
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2 min-w-0">
                    <Truck className="w-5 h-5 text-brand-primary flex-shrink-0" />
                    Shipping Address
                  </h2>
                  <div className="space-y-4">
                    {/* Saved Address Selector */}
                    {checkoutMode.useSavedAddresses && savedAddresses.length > 0 && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Select Address
                        </label>
                        <div className="relative">
                          <select
                            value={selectedAddressId}
                            onChange={(e) => handleAddressSelect(e.target.value)}
                            className="w-full px-4 py-2 pr-10 border border-gray-300 dark:border-dark-border rounded-lg
                                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                     focus:ring-2 focus:ring-brand-primary focus:border-transparent appearance-none"
                          >
                            <option value="">Enter new address</option>
                            {savedAddresses.map((addr) => (
                              <option key={addr.id} value={addr.id}>
                                {addr.label || addr.type.charAt(0).toUpperCase() + addr.type.slice(1)}
                                {addr.isDefault ? " (Default)" : ""} - {addr.addressLine1}, {addr.city}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                        </div>
                        {selectedAddressId && (
                          <p className="mt-2 text-sm text-green-600 dark:text-green-400 flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            Using saved address
                          </p>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Street Address
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.address.street}
                        onChange={(e) => handleAddressChange("street", e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          City
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.address.city}
                          onChange={(e) => handleAddressChange("city", e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          State
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.address.state}
                          onChange={(e) => handleAddressChange("state", e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        />
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          ZIP Code
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.address.zipCode}
                          onChange={(e) => handleAddressChange("zipCode", e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          Country
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.address.country}
                          onChange={(e) => handleAddressChange("country", e.target.value)}
                          className="w-full px-4 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                )}

                {/* Mixed cart warning */}
                {isMixedCart && (
                  <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-amber-700 dark:text-amber-400 font-medium">Mixed cart not supported</p>
                      <p className="text-sm text-amber-600 dark:text-amber-500 mt-1">
                        You have both one-time and subscription items in your cart. Please remove one type to proceed.
                      </p>
                    </div>
                  </div>
                )}

                {/* Login required for subscriptions */}
                {subscriptionItems.length > 0 && !user && (
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg flex items-start gap-3">
                    <Lock className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-blue-700 dark:text-blue-400 font-medium">Account required for subscriptions</p>
                      <p className="text-sm text-blue-600 dark:text-blue-500 mt-1">
                        Please{" "}
                        <button type="button" onClick={() => navigate("/login?redirect=/checkout")} className="underline font-medium">
                          log in
                        </button>
                        {" "}or{" "}
                        <button type="button" onClick={() => navigate("/signup?redirect=/checkout")} className="underline font-medium">
                          sign up
                        </button>
                        {" "}to subscribe.
                      </p>
                    </div>
                  </div>
                )}

                {/* Staff entry cannot set up a subscription (One Record B1) */}
                {!checkoutMode.allowSubscriptions && subscriptionItems.length > 0 && (
                  <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-amber-700 dark:text-amber-400 font-medium">Subscriptions cannot be placed for a customer</p>
                      <p className="text-sm text-amber-600 dark:text-amber-500 mt-1">
                        Remove the subscription items, or turn off "Placing this order for a customer".
                      </p>
                    </div>
                  </div>
                )}

                {isCodeBoxAboveSubmit && couponBox}

                <button
                  type="submit"
                  disabled={loading || isRefusalCooldown || isMixedCart || (subscriptionItems.length > 0 && !user) || (!checkoutMode.allowSubscriptions && subscriptionItems.length > 0)}
                  className="w-full py-3 bg-brand-primary text-white rounded-lg font-semibold
                           hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                           transition-colors flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Processing...
                    </>
                  ) : refusedButtonLabel ? (
                    <>{refusedButtonLabel}</>
                  ) : checkoutPaymentMethod === "zelle" ? (
                    <>
                      Place Order
                      <Smartphone className="w-5 h-5" />
                    </>
                  ) : checkoutPaymentMethod === "cash_on_pickup" ? (
                    <>
                      Place Order
                      <Banknote className="w-5 h-5" />
                    </>
                  ) : (
                    <>
                      {subscriptionItems.length > 0 ? "Continue to Setup Payment" : "Continue to Payment"}
                      <CreditCard className="w-5 h-5" />
                    </>
                  )}
                </button>

                {/* Under the button on purpose: the button never moves when the message appears. */}
                <CheckoutCodeNotice notice={codeNotice} totalNow={orderTotal} />
              </motion.form>
            )}

            {step === "payment" && clientSecret && stripeElementsOptions && stripePromise && (
              <Elements
                key={clientSecret}
                stripe={stripePromise}
                options={stripeElementsOptions}
              >
                <PaymentForm
                  onSuccess={handlePaymentSuccess}
                  onBack={() => backToInfo()}
                  orderId={order?.id || ""}
                  payAmount={serverOrder?.total}
                  isSetupIntent={isSubscriptionCheckout}
                  subscriptionMeta={subscriptionMeta}
                  formData={formData}
                  userId={user?.uid}
                />
              </Elements>
            )}
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1 min-w-0">
            {/* Sticks below the scrolled navbar (72px) and the sale strip, if shown. */}
            <div
              className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-sm p-6 sticky top-8"
              style={{ top: 'calc(6rem + var(--promo-ticker-h, 0px))' }}
            >
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-brand-primary" />
                Order Summary
              </h2>

              <div className="space-y-4 mb-6">
                {items.map((item) => {
                  const itemKey = item.isSubscription && item.subscriptionInterval
                    ? `${item.productId}:${item.variantId || ""}:sub:${item.subscriptionInterval}`
                    : `${item.productId}:${item.variantId || ""}`;
                  return (
                  <div key={itemKey} className="flex gap-3">
                    <div className="cart-photo">
                      {item.image ? <img src={lightPhoto(item.image)} alt={item.name} /> : <ShoppingBag aria-hidden="true" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2">
                        <p className="font-medium text-gray-900 dark:text-white">{item.name}</p>
                        {item.isBundle && (
                          <span className="flex-shrink-0 px-1.5 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 text-xs font-semibold rounded">
                            Bundle
                          </span>
                        )}
                      </div>
                      {item.isBundle && item.bundleComponents && item.bundleComponents.length > 0 && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          Includes: {item.bundleComponents.map(bc => bc.name).join(', ')}
                        </p>
                      )}
                      {item.isSubscription && item.subscriptionInterval && (
                        <span className="inline-flex items-center gap-1 text-xs text-brand-primary font-medium">
                          <RefreshCw className="w-3 h-3" />
                          {intervalLabels[item.subscriptionInterval] || item.subscriptionInterval}
                          {item.subscriptionDiscount ? ` (${item.subscriptionDiscount}% off)` : ""}
                        </span>
                      )}
                      <p className="text-sm text-gray-500 dark:text-gray-400">Qty: {item.quantity}</p>
                    </div>
                    {saleIsUsed && autoSaleRate > 0 && !isSaleExcluded(item, autoSale.cfg) ? (
                      <p className="text-right font-medium text-gray-900 dark:text-white">
                        <span className="block text-xs font-normal text-gray-500 line-through dark:text-gray-400">
                          ${(item.price * item.quantity).toFixed(2)}
                        </span>
                        ${(Math.round((item.price * item.quantity - saleLineDiscount(item.price, item.quantity, autoSaleRate)) * 100) / 100).toFixed(2)}
                      </p>
                    ) : (
                      <p className="font-medium text-gray-900 dark:text-white">
                        ${(item.price * item.quantity).toFixed(2)}
                      </p>
                    )}
                  </div>
                  );
                })}
              </div>

              {/* The code box, when it is not above the submit button (phones and tablets on step 1). */}
              {!isCodeBoxAboveSubmit && (
                <div className="border-t border-gray-200 dark:border-dark-border pt-4 pb-4">
                  {couponBox}
                </div>
              )}

              {cpCodeInfo && (
                <div className="flex items-center gap-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2 text-sm text-green-800 dark:text-green-300">
                  <svg className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>You'll be connected with <strong>{cpCodeInfo.cpAssociateName}</strong> as your Care Partner</span>
                </div>
              )}

              {serverOrder ? (
                <div className="border-t border-gray-200 dark:border-dark-border pt-4">
                  <ServerOrderFigures order={serverOrder} taxRatePercent={taxEnabled ? taxRatePercent : undefined} />
                </div>
              ) : (
              <div className="border-t border-gray-200 dark:border-dark-border pt-4 space-y-2">
                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                {saleWins ? (
                  <div className="flex justify-between text-green-600 dark:text-green-400">
                    <span>{autoSale.phase?.label}</span>
                    <span>-${autoSaleDiscount.toFixed(2)}</span>
                  </div>
                ) : appliedCoupon && (
                  <div className="flex justify-between text-green-600 dark:text-green-400">
                    <span>Discount ({appliedCoupon.code})</span>
                    <span>-${couponDiscount.toFixed(2)}</span>
                  </div>
                )}
                {taxEnabled && (
                  <div className="flex justify-between text-gray-600 dark:text-gray-400">
                    <span>Tax ({taxRatePercent}%)</span>
                    <span>${adjustedTax.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                  <span>Shipping</span>
                  <span>
                    {shippingMethod === "pickup"
                      ? "Free (Pickup)"
                      : shippingResult
                      ? shippingResult.isFreeShipping
                        ? <span className="text-green-600">Free</span>
                        : `$${shippingCost.toFixed(2)}`
                      : "Calculated at checkout"}
                  </span>
                </div>
                <div className="flex justify-between text-lg font-semibold text-gray-900 dark:text-white pt-2 border-t border-gray-200 dark:border-dark-border">
                  <span>Total</span>
                  <span>${orderTotal.toFixed(2)}</span>
                </div>

                {/* Free-shipping progress. Tells the customer the rule exists and exactly how
                    far away they are — the threshold has been live for a long time without
                    ever being stated on the page. */}
                {showFreeShippingNudge && (
                  qualifiesForFreeShipping ? (
                    <div className="mt-3 flex items-center gap-2 rounded-lg bg-green-50 dark:bg-green-900/20 px-3 py-2 text-sm text-green-700 dark:text-green-400">
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        Your order qualifies for <strong>free shipping</strong>.
                      </span>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 px-3 py-2.5">
                      <div className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-300">
                        <Truck className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>
                          Add <strong>${amountToFreeShipping.toFixed(2)}</strong> more to get{" "}
                          <strong>free shipping</strong> on orders over $
                          {freeShippingThreshold.toFixed(2)}.
                        </span>
                      </div>
                      <div
                        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/60 dark:bg-amber-900/40"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={freeShippingThreshold}
                        aria-valuenow={Math.min(subtotal, freeShippingThreshold)}
                        aria-label="Progress towards free shipping"
                      >
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(0, (subtotal / freeShippingThreshold) * 100))}%`,
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate("/store")}
                        className="mt-2 text-xs font-medium text-amber-800 dark:text-amber-300 underline hover:no-underline"
                      >
                        Keep shopping
                      </button>
                    </div>
                  )
                )}
              </div>
              )}

              {checkoutPaymentMethod !== "cash_on_pickup" && checkoutPaymentMethod !== "zelle" && (
                <div className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                  <Lock className="w-4 h-4" />
                  <span>Secure checkout powered by Stripe</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Payment Form Component
function PaymentForm({
  onSuccess,
  onBack,
  orderId,
  payAmount,
  isSetupIntent,
  subscriptionMeta,
  formData,
  userId,
}: {
  onSuccess: () => void;
  onBack: () => void;
  orderId: string;
  /** The order's own total from the server; the pay button names it. */
  payAmount?: number;
  isSetupIntent?: boolean;
  subscriptionMeta?: Array<{ clientSecret: string; stripeCustomerId: string; stripePriceId: string; stripeSubscriptionId: string; item: any }>;
  formData?: CheckoutFormData;
  userId?: string;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Validate the PaymentElement before confirming (required by Stripe.js)
      const { error: elementsError } = await elements.submit();
      if (elementsError) {
        const msg = elementsError.message || "Please check your payment details.";
        trackCheckoutErrorShown(msg, "payment", elementsError.code || "stripe_elements_invalid");
        setError(msg);
        setLoading(false);
        return;
      }

      const { error: submitError, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: window.location.origin + "/checkout/confirmation",
        },
        redirect: "if_required",
      });

      if (submitError) {
        const msg = submitError.message || "Payment failed. Please try again.";
        trackCheckoutErrorShown(msg, "payment", submitError.code || "stripe_payment_failed");
        setError(msg);
        return;
      }

      if (paymentIntent?.status === "succeeded") {
        if (isSetupIntent && subscriptionMeta && formData) {
          // Subscription flow: save subscription data to Firestore
          for (const meta of subscriptionMeta) {
            await subscriptionsApi.activate({
              stripeCustomerId: meta.stripeCustomerId,
              stripePriceId: meta.stripePriceId,
              stripeSubscriptionId: meta.stripeSubscriptionId,
              productId: meta.item.productId,
              variantId: meta.item.variantId,
              productName: meta.item.name,
              interval: meta.item.subscriptionInterval,
              quantity: meta.item.quantity,
              pricePerUnit: meta.item.price,
              customerId: userId,
              customerEmail: formData.email,
              customerName: formData.name,
              shippingAddress: formData.address,
            });
          }
          onSuccess();
        } else {
          // One-time payment flow
          await paymentsApi.confirm(orderId, paymentIntent.id);
          onSuccess();
        }
      }
    } catch (err: any) {
      const msg = err.message || "Payment failed. Please try again.";
      trackCheckoutErrorShown(msg, "payment", "payment_exception");
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-sm p-6 space-y-6"
    >
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
        <CreditCard className="w-5 h-5 text-brand-primary" />
        {isSetupIntent ? "Setup Payment Method" : "Payment Details"}
      </h2>

      {isSetupIntent && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Your card will be saved and charged on each billing cycle. You can cancel anytime from your account.
        </p>
      )}

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-500" />
          <p className="text-red-600 dark:text-red-400">{error}</p>
        </div>
      )}

      <PaymentElement onLoadError={(e) => {
        trackCheckoutErrorShown(e.error.message || "Failed to load payment element", "payment", "stripe_element_load_error");
        setError(e.error.message);
      }} />

      <div className="flex gap-4">
        <button
          type="button"
          onClick={onBack}
          className="flex-1 py-3 border border-gray-300 dark:border-dark-border text-gray-700
                   dark:text-gray-300 rounded-lg font-semibold hover:bg-gray-50
                   dark:hover:bg-dark-bgTertiary transition-colors"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={!stripe || loading}
          className="flex-1 py-3 bg-brand-primary text-white rounded-lg font-semibold
                   hover:bg-opacity-90 disabled:opacity-50 disabled:cursor-not-allowed
                   transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" />
              {isSetupIntent ? "Subscribe Now" : typeof payAmount === "number" ? `Pay $${payAmount.toFixed(2)}` : "Pay Now"}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
