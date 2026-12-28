import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Percent,
  Plus,
  Trash2,
  Loader,
  CheckCircle,
  AlertCircle,
  Tag,
  X,
  Copy,
  Globe,
  MapPin,
  ShoppingBag,
  BookOpen,
} from "lucide-react";
import { couponsApi } from "@/services/api";
import { doc, getDoc, setDoc, collection as firestoreCollection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "@/services/firebase";
import { useRegion } from "@/contexts/RegionContext";
import type { Coupon } from "@/types/coupon";
import { COLLECTIONS, isStagingMode } from "@/services/collectionNames";
import type { Program } from "@/types/program";

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

type CouponTab = "store" | "programs";

function isStoreCoupon(c: Coupon): boolean {
  return c.scope === "store" || ((!c.scope || c.scope === "all") && !c.regionLock && !c.programId);
}

function isProgramCoupon(c: Coupon): boolean {
  return c.scope === "programs" || c.regionLock === "IN" || !!c.programId;
}

export default function CouponManager() {
  const { activeRegion, isReadOnly } = useRegion();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CouponTab>("store");

  // Program list for targeting
  const [programs, setPrograms] = useState<Program[]>([]);

  // Form state
  const [formCode, setFormCode] = useState("");
  const [formType, setFormType] = useState<"percentage" | "fixed">("percentage");
  const [formValue, setFormValue] = useState("");
  const [formMinOrder, setFormMinOrder] = useState("");
  const [formMaxUses, setFormMaxUses] = useState("");
  const [formExpiry, setFormExpiry] = useState("");
  const [formRegionLock, setFormRegionLock] = useState<string>("");
  const [formProgramId, setFormProgramId] = useState<string>("");
  const [formRemovePartnerOffer, setFormRemovePartnerOffer] = useState(false);
  const [formRemoveShipping, setFormRemoveShipping] = useState(false);

  // Exchange rate state
  const [exchangeRate, setExchangeRate] = useState<number>(84);
  const [exchangeRateInput, setExchangeRateInput] = useState("84");
  const [exchangeRateLoading, setExchangeRateLoading] = useState(false);
  const [exchangeRateLastUpdated, setExchangeRateLastUpdated] = useState<string | null>(null);
  const [exchangeRateUpdatedBy, setExchangeRateUpdatedBy] = useState<string | null>(null);

  // Filtered coupons per tab, with region scoping
  const storeCoupons = useMemo(() => coupons.filter(isStoreCoupon), [coupons]);
  const programCoupons = useMemo(() => coupons.filter(isProgramCoupon), [coupons]);
  const regionFilter = useCallback((items: Coupon[]) => {
    if (activeRegion === 'all') return items;
    if (activeRegion === 'india') return items.filter(c => c.regionLock === 'IN');
    return items.filter(c => !c.regionLock || c.regionLock !== 'IN');
  }, [activeRegion]);
  const regionStoreCoupons = useMemo(() => regionFilter(storeCoupons), [storeCoupons, regionFilter]);
  const regionProgramCoupons = useMemo(() => regionFilter(programCoupons), [programCoupons, regionFilter]);
  const filteredCoupons = activeTab === "store" ? regionStoreCoupons : regionProgramCoupons;

  useEffect(() => {
    loadCoupons();
    loadExchangeRate();
    loadPrograms();
  }, []);

  const loadPrograms = async () => {
    try {
      // Coupons are global, so load programs from ALL region collections
      const collections = ['lifeline_programs', 'india_lifeline_programs'];
      const allPrograms: Program[] = [];
      const seenIds = new Set<string>();

      for (const collName of collections) {
        try {
          const ref = firestoreCollection(db, collName);
          const q = query(ref, orderBy('createdAt', 'desc'));
          const snapshot = await getDocs(q);
          for (const docSnap of snapshot.docs) {
            if (seenIds.has(docSnap.id)) continue;
            seenIds.add(docSnap.id);
            const data = docSnap.data();
            if (data.isPublished !== true) continue;
            allPrograms.push({
              id: docSnap.id,
              slug: data.slug || '',
              name: data.name || '',
              shortName: data.shortName || undefined,
              tagline: data.tagline || '',
              type: data.type || 'digital',
              location: data.location || undefined,
              duration: data.duration || '',
              price: data.price || undefined,
              originalPrice: data.originalPrice || undefined,
              forWhom: data.forWhom || '',
              heroImage: data.heroImage || undefined,
              galleryImages: data.galleryImages || [],
              description: data.description || undefined,
              extendedDescription: data.extendedDescription || undefined,
              schedule: data.schedule || undefined,
              alumni: data.alumni || false,
              includesNote: data.includesNote || undefined,
              color: data.color || undefined,
              cta: data.cta || undefined,
              sections: (data.sections || []),
              isPublished: true,
              isFeatured: data.isFeatured === true,
              showInNavigation: data.showInNavigation === true,
              metaTitle: data.metaTitle || undefined,
              metaDescription: data.metaDescription || undefined,
              createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
              updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString(),
              matchCriteria: data.matchCriteria || undefined,
              enrollmentConfig: data.enrollmentConfig || undefined,
              offers: (data.offers || []),
            } as Program);
          }
        } catch (err) {
          console.warn(`Failed to load programs from ${collName}:`, err);
        }
      }

      setPrograms(allPrograms);
    } catch (err) {
      console.error("Failed to load programs:", err);
    }
  };

  const loadExchangeRate = async () => {
    try {
      const configColl = isStagingMode ? "staging_lifeline_config" : "lifeline_config";
      const docRef = doc(db, configColl, "currency");
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setExchangeRate(data.usdInrRate || 84);
        setExchangeRateInput(String(data.usdInrRate || 84));
        setExchangeRateLastUpdated(data.effectiveAt || null);
        setExchangeRateUpdatedBy(data.updatedBy || null);
      }
    } catch (err) {
      console.error("Failed to load exchange rate:", err);
    }
  };

  const handleSaveExchangeRate = async () => {
    const rate = parseFloat(exchangeRateInput);
    if (!rate || rate <= 0) return;
    setExchangeRateLoading(true);
    try {
      const configColl = isStagingMode ? "staging_lifeline_config" : "lifeline_config";
      const docRef = doc(db, configColl, "currency");
      await setDoc(docRef, {
        usdInrRate: rate,
        effectiveAt: new Date().toISOString(),
        updatedBy: "admin",
      }, { merge: true });
      setExchangeRate(rate);
      setExchangeRateLastUpdated(new Date().toISOString());
      setSuccess("Exchange rate updated");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update exchange rate");
    } finally {
      setExchangeRateLoading(false);
    }
  };

  const loadCoupons = async () => {
    try {
      setLoading(true);
      const result = await couponsApi.list();
      setCoupons(result.coupons);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load coupons");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormCode("");
    setFormType("percentage");
    setFormValue("");
    setFormMinOrder("");
    setFormMaxUses("");
    setFormExpiry("");
    setFormRegionLock("");
    setFormProgramId("");
    setFormRemovePartnerOffer(false);
    setFormRemoveShipping(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const data: Record<string, unknown> = {
        code: formCode,
        type: formType,
        value: parseFloat(formValue),
        scope: activeTab === "store" ? "store" : "programs",
      };

      // Store-specific fields
      if (activeTab === "store" && formMinOrder) {
        data.minOrderAmount = parseFloat(formMinOrder);
      }

      if (formMaxUses) data.maxUses = parseInt(formMaxUses as string);
      if (formExpiry) data.expiresAt = new Date(formExpiry).toISOString();

      // Program-specific fields
      if (activeTab === "programs") {
        if (formProgramId) {
          data.programId = formProgramId;
          const prog = programs.find(p => p.id === formProgramId);
          if (prog) data.programName = prog.name;
        }
        // Razorpay switched off 2026-12-03 (not used). Kept for reference only.
        // New codes are never India-locked (the server ignores regionLock/gateway on create too).
        // // Auto-set regionLock for India admins
        // const effectiveRegionLock = formRegionLock || (activeRegion === 'india' ? 'IN' : '');
        // if (effectiveRegionLock) {
        //   data.regionLock = effectiveRegionLock;
        //   data.gateway = "razorpay";
        //   data.currencyMode = "INR_CONVERTED";
        // }
        // if (formRegionLock === "IN") {
        //   if (formRemovePartnerOffer) data.removePartnerOffer = true;
        //   if (formRemoveShipping) data.removeShipping = true;
        // }
      }

      const newCoupon = await couponsApi.create(data);
      setCoupons((prev) => [newCoupon, ...prev]);
      setSuccess("Coupon created successfully");
      setTimeout(() => setSuccess(null), 3000);
      setShowForm(false);
      resetForm();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to create coupon");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon: Coupon) => {
    setTogglingId(coupon.id);
    try {
      await couponsApi.update(coupon.id, { isActive: !coupon.isActive });
      setCoupons((prev) =>
        prev.map((c) => (c.id === coupon.id ? { ...c, isActive: !c.isActive } : c))
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update coupon");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this coupon?")) return;
    setDeletingId(id);
    try {
      await couponsApi.remove(id);
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      setSuccess("Coupon deleted");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete coupon");
    } finally {
      setDeletingId(null);
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setSuccess(`Copied "${code}" to clipboard`);
    setTimeout(() => setSuccess(null), 2000);
  };

  const getCouponStatus = (coupon: Coupon): { label: string; color: string } => {
    if (!coupon.isActive) return { label: "Inactive", color: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400" };
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return { label: "Expired", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" };
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) return { label: "Depleted", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" };
    return { label: "Active", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" };
  };

  const handleTabChange = (tab: CouponTab) => {
    setActiveTab(tab);
    setShowForm(false);
    resetForm();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="w-6 h-6 animate-spin text-brand-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Tag className="w-5 h-5 text-brand-primary" />
          Coupon Codes
        </h2>
        <button
          type="button"
          onClick={() => { setShowForm(!showForm); if (!showForm) resetForm(); }}
          disabled={isReadOnly && !showForm}
          title={isReadOnly ? 'Switch to a specific region to create coupons' : undefined}
          className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg
                   hover:bg-opacity-90 transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {showForm ? "Cancel" : "Create Coupon"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-dark-border">
        <button
          type="button"
          onClick={() => handleTabChange("store")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px
            ${activeTab === "store"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
        >
          <ShoppingBag className="w-4 h-4" />
          Store Coupons
          <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs font-medium
            ${activeTab === "store"
              ? "bg-brand-primary/10 text-brand-primary"
              : "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
            }`}>
            {regionStoreCoupons.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => handleTabChange("programs")}
          className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px
            ${activeTab === "programs"
              ? "border-brand-primary text-brand-primary"
              : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            }`}
        >
          <BookOpen className="w-4 h-4" />
          Program Coupons
          <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs font-medium
            ${activeTab === "programs"
              ? "bg-brand-primary/10 text-brand-primary"
              : "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
            }`}>
            {regionProgramCoupons.length}
          </span>
        </button>
      </div>

      {success && (
        <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-green-600 dark:text-green-400 text-sm">
          <CheckCircle className="w-4 h-4 flex-shrink-0" />
          {success}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-600 dark:text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
          <button type="button" onClick={() => setError(null)} className="ml-auto">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Create Form */}
      {showForm && (
        <form onSubmit={handleCreate} className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Coupon Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                  placeholder="e.g. WELCOME20"
                  className="flex-1 px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                           bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                           focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
                <button
                  type="button"
                  onClick={() => setFormCode(generateCode())}
                  className="px-3 py-2 text-sm text-brand-primary border border-brand-primary rounded-lg
                           hover:bg-brand-primary hover:text-white transition-colors"
                >
                  Generate
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Discount Type
              </label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as "percentage" | "fixed")}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount ($)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {formType === "percentage" ? "Discount (%)" : "Discount Amount ($)"}
              </label>
              <input
                type="number"
                required
                min="0.01"
                max={formType === "percentage" ? 100 : undefined}
                step="0.01"
                value={formValue}
                onChange={(e) => setFormValue(e.target.value)}
                placeholder={formType === "percentage" ? "e.g. 20" : "e.g. 10.00"}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>

            {/* Min Order - Store tab only */}
            {activeTab === "store" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Minimum Order Amount ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formMinOrder}
                  onChange={(e) => setFormMinOrder(e.target.value)}
                  placeholder="No minimum"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                           bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                           focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Max Uses
              </label>
              <input
                type="number"
                min="1"
                value={formMaxUses}
                onChange={(e) => setFormMaxUses(e.target.value)}
                placeholder="Unlimited"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Expiry Date
              </label>
              <input
                type="date"
                value={formExpiry}
                onChange={(e) => setFormExpiry(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>

            {/* Region Lock - Programs tab only */}
            {activeTab === "programs" && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Region Lock
                </label>
                <select
                  value={formRegionLock}
                  onChange={(e) => setFormRegionLock(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                           bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                           focus:outline-none focus:ring-2 focus:ring-brand-primary"
                >
                  <option value="">Global (Default)</option>
                  {/* Razorpay switched off 2026-12-03: India codes can no longer be made. <option value="IN">India (IN)</option> */}
                </select>
                {formRegionLock === "IN" && (
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    Auto-sets: Razorpay gateway, INR pricing
                  </p>
                )}
              </div>
            )}

            {/* Coupon Amendments — India program coupons only */}
            {activeTab === "programs" && formRegionLock === "IN" && (
              <div className="md:col-span-2 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                <p className="text-sm font-medium text-amber-800 dark:text-amber-300 mb-2">
                  Override Program Offers
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formRemovePartnerOffer}
                      onChange={(e) => setFormRemovePartnerOffer(e.target.checked)}
                      className="w-4 h-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
                    />
                    <span className="text-sm text-amber-800 dark:text-amber-300">
                      Remove Partner Offer (no 1+1 enrollment)
                    </span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formRemoveShipping}
                      onChange={(e) => setFormRemoveShipping(e.target.checked)}
                      className="w-4 h-4 text-amber-600 border-gray-300 rounded focus:ring-amber-500"
                    />
                    <span className="text-sm text-amber-800 dark:text-amber-300">
                      Remove Shipping (no kit/shipping required)
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Program targeting - Programs tab only */}
            {activeTab === "programs" && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Restrict to Program (Optional)
                </label>
                <select
                  value={formProgramId}
                  onChange={(e) => setFormProgramId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                           bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                           focus:outline-none focus:ring-2 focus:ring-brand-primary"
                >
                  <option value="">All Programs</option>
                  {programs.map((prog) => (
                    <option key={prog.id} value={prog.id}>
                      {prog.name}
                    </option>
                  ))}
                </select>
                {formProgramId && (
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    This coupon will only work for the selected program.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg
                       hover:bg-opacity-90 disabled:opacity-50 transition-all text-sm font-medium"
            >
              {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {saving ? "Creating..." : "Create Coupon"}
            </button>
          </div>
        </form>
      )}

      {/* Coupons Table */}
      {filteredCoupons.length === 0 ? (
        <div className="text-center py-12 text-gray-500 dark:text-gray-400">
          <Tag className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium">No {activeTab === "store" ? "store" : "program"} coupons yet</p>
          <p className="text-sm mt-1">Create your first {activeTab === "store" ? "store" : "program"} coupon to get started</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 dark:border-dark-border">
                <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Code</th>
                <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Discount</th>
                {activeTab === "store" && (
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Min Order</th>
                )}
                {activeTab === "programs" && (
                  <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Program</th>
                )}
                {activeTab === "programs" && (
                  <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Region</th>
                )}
                <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Uses</th>
                <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Status</th>
                <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Expires</th>
                <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCoupons.map((coupon) => {
                const status = getCouponStatus(coupon);
                return (
                  <tr key={coupon.id} className="border-b border-gray-100 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bgTertiary">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-gray-900 dark:text-white">{coupon.code}</span>
                        <button
                          type="button"
                          onClick={() => copyCode(coupon.code)}
                          className="text-gray-400 hover:text-brand-primary transition-colors"
                          title="Copy code"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-700 dark:text-gray-300">
                      {coupon.type === "percentage" ? (
                        <span className="flex items-center gap-1">
                          {coupon.value}% <Percent className="w-3 h-3" />
                        </span>
                      ) : (
                        `$${coupon.value.toFixed(2)}`
                      )}
                    </td>
                    {activeTab === "store" && (
                      <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                        {coupon.minOrderAmount ? `$${coupon.minOrderAmount.toFixed(2)}` : "--"}
                      </td>
                    )}
                    {activeTab === "programs" && (
                      <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                        {coupon.programName || "All Programs"}
                      </td>
                    )}
                    {activeTab === "programs" && (
                      <td className="py-3 px-4 text-center">
                        {coupon.regionLock === "IN" ? (
                          <div className="flex items-center gap-1 justify-center flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400">
                              <MapPin className="w-3 h-3" /> India
                            </span>
                            {coupon.removePartnerOffer && (
                              <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" title="Removes partner offer">-P</span>
                            )}
                            {coupon.removeShipping && (
                              <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" title="Removes shipping">-S</span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400">
                            <Globe className="w-3 h-3" /> Global
                          </span>
                        )}
                      </td>
                    )}
                    <td className="py-3 px-4 text-center text-gray-600 dark:text-gray-400">
                      {coupon.usedCount}{coupon.maxUses ? ` / ${coupon.maxUses}` : ""}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                        {status.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                      {coupon.expiresAt
                        ? new Date(coupon.expiresAt).toLocaleDateString()
                        : "Never"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggle(coupon)}
                          disabled={togglingId === coupon.id}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors
                                     ${coupon.isActive ? "bg-brand-primary" : "bg-gray-300 dark:bg-gray-600"}
                                     ${togglingId === coupon.id ? "opacity-50" : ""}`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform
                                       ${coupon.isActive ? "translate-x-4" : "translate-x-0.5"}`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(coupon.id)}
                          disabled={deletingId === coupon.id}
                          className="p-1 text-gray-400 hover:text-red-500 transition-colors disabled:opacity-50"
                          title="Delete coupon"
                        >
                          {deletingId === coupon.id ? (
                            <Loader className="w-4 h-4 animate-spin" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Exchange Rate Section - Programs tab only */}
      {activeTab === "programs" && (
        <div className="mt-8 pt-6 border-t border-gray-200 dark:border-dark-border">
          <h3 className="text-md font-semibold text-gray-900 dark:text-white mb-4">
            USD to INR Exchange Rate
          </h3>
          <div className="flex items-end gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                1 USD = ₹
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={exchangeRateInput}
                onChange={(e) => setExchangeRateInput(e.target.value)}
                className="w-32 px-3 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white text-sm
                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveExchangeRate}
              disabled={exchangeRateLoading || parseFloat(exchangeRateInput) === exchangeRate}
              className="px-4 py-2 bg-brand-primary text-white rounded-lg hover:bg-opacity-90
                       disabled:opacity-50 transition-all text-sm font-medium"
            >
              {exchangeRateLoading ? "Saving..." : "Update Rate"}
            </button>
            {exchangeRateLastUpdated && (
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Last updated: {new Date(exchangeRateLastUpdated).toLocaleString()}
                {exchangeRateUpdatedBy && ` by ${exchangeRateUpdatedBy}`}
              </p>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
            Used for India coupon pricing. Rate is snapshotted at order creation time.
          </p>
        </div>
      )}
    </div>
  );
}
