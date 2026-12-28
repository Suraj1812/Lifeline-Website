import React, { useState, useEffect, useRef } from "react";
import { Plus, Trash2, Package, RefreshCw, ChevronDown, ChevronUp, Image as ImageIcon, X, AlertTriangle } from "lucide-react";
import {
  ProductVariant,
  VariationAxis,
  MAX_VARIATION_AXES,
  MAX_TOTAL_VARIANTS,
  getVariantLabel,
} from "../../services/firestoreProducts";
import ImageUpload from "./ImageUpload";

interface VariantEditorProps {
  variants: ProductVariant[];
  variationAxes: VariationAxis[];
  basePrice: number;
  onChange: (variants: ProductVariant[], axes: VariationAxis[]) => void;
  legacySizes?: string[];
  legacyColors?: string[];
}

const AXIS_SUGGESTIONS = ["Size", "Color", "Material", "Language", "Flavor", "Style", "Length", "Scent"];

const generateBarcode = (): string => {
  let code = "";
  for (let i = 0; i < 13; i++) {
    code += Math.floor(Math.random() * 10).toString();
  }
  return code;
};

const generateSKU = (options: Record<string, string>): string => {
  const values = Object.values(options);
  const prefix = values.map((v) => v.slice(0, 3).toUpperCase()).join("-") || "VAR";
  const suffix = Math.floor(Math.random() * 10000).toString().padStart(4, "0");
  return `${prefix}-${suffix}`;
};

const generateVariantId = (): string => {
  return `var_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
};

function cartesianProduct(axes: VariationAxis[]): Record<string, string>[] {
  if (axes.length === 0) return [];
  return axes.reduce<Record<string, string>[]>((combos, axis) => {
    if (combos.length === 0) {
      return axis.values.map((v) => ({ [axis.name]: v }));
    }
    const result: Record<string, string>[] = [];
    for (const combo of combos) {
      for (const value of axis.values) {
        result.push({ ...combo, [axis.name]: value });
      }
    }
    return result;
  }, []);
}

function optionsKey(options: Record<string, string>): string {
  return Object.entries(options).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("|");
}

export default function VariantEditor({
  variants,
  variationAxes,
  basePrice,
  onChange,
  legacySizes,
  legacyColors,
}: VariantEditorProps) {
  const [expandedImages, setExpandedImages] = useState<Set<string>>(new Set());
  const [newAxisName, setNewAxisName] = useState("");
  const [showAxisInput, setShowAxisInput] = useState(false);
  const [newValues, setNewValues] = useState<Record<string, string>>({});
  const hasAutoConverted = useRef(false);

  // Auto-convert legacy sizes/colors to variationAxes on mount
  useEffect(() => {
    if (hasAutoConverted.current) return;
    if (variationAxes.length > 0) return;
    if ((!legacySizes || legacySizes.length === 0) && (!legacyColors || legacyColors.length === 0)) return;

    hasAutoConverted.current = true;
    const axes: VariationAxis[] = [];
    if (legacySizes && legacySizes.length > 0) {
      axes.push({ name: "Size", values: [...legacySizes] });
    }
    if (legacyColors && legacyColors.length > 0) {
      axes.push({ name: "Color", values: [...legacyColors] });
    }

    // Also backfill options on existing variants
    const updatedVariants = variants.map((v) => {
      if (v.options && Object.keys(v.options).length > 0) return v;
      const options: Record<string, string> = {};
      if (v.size) options["Size"] = v.size;
      if (v.color) options["Color"] = v.color;
      return { ...v, options };
    });

    onChange(updatedVariants, axes);
  }, []);

  const toggleImageSection = (variantId: string) => {
    setExpandedImages((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) {
        next.delete(variantId);
      } else {
        next.add(variantId);
      }
      return next;
    });
  };

  const totalPossibleVariants = variationAxes.reduce((acc, axis) => acc * Math.max(axis.values.length, 1), variationAxes.length > 0 ? 1 : 0);

  const addAxis = () => {
    const name = newAxisName.trim();
    if (!name) return;
    if (variationAxes.some((a) => a.name.toLowerCase() === name.toLowerCase())) return;
    if (variationAxes.length >= MAX_VARIATION_AXES) return;

    const updatedAxes = [...variationAxes, { name, values: [] }];
    setNewAxisName("");
    setShowAxisInput(false);
    onChange(variants, updatedAxes);
  };

  const removeAxis = (axisName: string) => {
    const updatedAxes = variationAxes.filter((a) => a.name !== axisName);
    regenerateVariants(updatedAxes);
  };

  const addValue = (axisName: string) => {
    const value = (newValues[axisName] || "").trim();
    if (!value) return;

    const axis = variationAxes.find((a) => a.name === axisName);
    if (!axis || axis.values.includes(value)) return;

    const updatedAxes = variationAxes.map((a) =>
      a.name === axisName ? { ...a, values: [...a.values, value] } : a
    );

    // Check variant limit before regenerating
    const newTotal = updatedAxes.reduce((acc, a) => acc * Math.max(a.values.length, 1), updatedAxes.some(a => a.values.length > 0) ? 1 : 0);
    if (newTotal > MAX_TOTAL_VARIANTS) return;

    setNewValues((prev) => ({ ...prev, [axisName]: "" }));
    regenerateVariants(updatedAxes);
  };

  const removeValue = (axisName: string, value: string) => {
    const updatedAxes = variationAxes.map((a) =>
      a.name === axisName ? { ...a, values: a.values.filter((v) => v !== value) } : a
    );
    // Remove axes with no values
    const filteredAxes = updatedAxes.filter((a) => a.values.length > 0);
    regenerateVariants(filteredAxes);
  };

  const regenerateVariants = (axes: VariationAxis[]) => {
    const activeAxes = axes.filter((a) => a.values.length > 0);
    const combos = cartesianProduct(activeAxes);

    if (combos.length === 0) {
      onChange([], axes);
      return;
    }

    // Build lookup of existing variants by options key
    const existingByKey = new Map<string, ProductVariant>();
    for (const v of variants) {
      const opts = v.options || {};
      // Also try legacy fields
      const normalizedOpts: Record<string, string> = { ...opts };
      if (!normalizedOpts["Size"] && v.size) normalizedOpts["Size"] = v.size;
      if (!normalizedOpts["Color"] && v.color) normalizedOpts["Color"] = v.color;
      existingByKey.set(optionsKey(normalizedOpts), v);
    }

    const newVariants: ProductVariant[] = combos.map((combo) => {
      const key = optionsKey(combo);
      const existing = existingByKey.get(key);
      if (existing) {
        return { ...existing, options: combo, size: combo["Size"], color: combo["Color"] };
      }
      return {
        id: generateVariantId(),
        sku: generateSKU(combo),
        barcode: generateBarcode(),
        options: combo,
        size: combo["Size"],
        color: combo["Color"],
        price: undefined,
        stockQuantity: 0,
        lowStockThreshold: 5,
        images: undefined,
        weight: undefined,
        isActive: true,
      };
    });

    onChange(newVariants, axes);
  };

  const updateVariant = (index: number, updates: Partial<ProductVariant>) => {
    const updated = variants.map((v, i) => (i === index ? { ...v, ...updates } : v));
    onChange(updated, variationAxes);
  };

  const regenerateVariantBarcode = (index: number) => {
    updateVariant(index, { barcode: generateBarcode() });
  };

  const regenerateVariantSKU = (index: number) => {
    const v = variants[index];
    updateVariant(index, { sku: generateSKU(v.options || {}) });
  };

  const unusedSuggestions = AXIS_SUGGESTIONS.filter(
    (s) => !variationAxes.some((a) => a.name.toLowerCase() === s.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Variation Axes */}
      {variationAxes.map((axis) => (
        <div key={axis.name}>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              {axis.name}
            </label>
            <button
              type="button"
              onClick={() => removeAxis(axis.name)}
              className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1"
            >
              <X className="w-3 h-3" />
              Remove
            </button>
          </div>
          <div className="flex flex-wrap gap-2 mb-2">
            {axis.values.map((value) => (
              <span
                key={value}
                className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-sm"
              >
                {value}
                <button
                  type="button"
                  onClick={() => removeValue(axis.name, value)}
                  className="hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newValues[axis.name] || ""}
              onChange={(e) => setNewValues((prev) => ({ ...prev, [axis.name]: e.target.value }))}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addValue(axis.name))}
              placeholder={`Add ${axis.name.toLowerCase()} option...`}
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
            <button
              type="button"
              onClick={() => addValue(axis.name)}
              disabled={!(newValues[axis.name] || "").trim()}
              className="px-3 py-2 bg-brand-primary text-white rounded-lg text-sm hover:bg-opacity-90 disabled:opacity-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}

      {/* Add Variation Axis */}
      {variationAxes.length < MAX_VARIATION_AXES && (
        <div>
          {showAxisInput ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAxisName}
                  onChange={(e) => setNewAxisName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addAxis())}
                  placeholder="Variation name (e.g., Material)"
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={addAxis}
                  disabled={!newAxisName.trim() || variationAxes.some((a) => a.name.toLowerCase() === newAxisName.trim().toLowerCase())}
                  className="px-4 py-2 bg-brand-primary text-white rounded-lg text-sm hover:bg-opacity-90 disabled:opacity-50 transition-colors"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => { setShowAxisInput(false); setNewAxisName(""); }}
                  className="px-3 py-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                  Cancel
                </button>
              </div>
              {unusedSuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {unusedSuggestions.map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => { setNewAxisName(s); }}
                      className="px-2 py-1 text-xs border border-gray-300 dark:border-dark-border rounded-full text-gray-600 dark:text-gray-400 hover:border-brand-primary hover:text-brand-primary transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowAxisInput(true)}
              className="flex items-center gap-2 px-4 py-2 border border-dashed border-gray-300 dark:border-dark-border rounded-lg text-sm text-gray-600 dark:text-gray-400 hover:border-brand-primary hover:text-brand-primary transition-colors w-full justify-center"
            >
              <Plus className="w-4 h-4" />
              Add Variation (e.g., Size, Color, Material)
            </button>
          )}
        </div>
      )}

      {/* Variant count warning */}
      {totalPossibleVariants > MAX_TOTAL_VARIANTS && (
        <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg text-sm text-amber-700 dark:text-amber-400">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          Too many variants ({totalPossibleVariants}). Maximum is {MAX_TOTAL_VARIANTS}. Remove some options to continue.
        </div>
      )}

      {/* Variant Matrix */}
      {variants.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
            <Package className="w-4 h-4" />
            Variants ({variants.length})
          </h4>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {variants.map((variant, index) => (
              <div
                key={variant.id}
                className="border border-gray-200 dark:border-dark-border rounded-lg p-4 space-y-3"
              >
                {/* Variant Label */}
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900 dark:text-white text-sm">
                    {getVariantLabel(variant)}
                  </span>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={variant.isActive}
                      onChange={(e) => updateVariant(index, { isActive: e.target.checked })}
                      className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                    />
                    <span className="text-xs text-gray-500">Active</span>
                  </label>
                </div>

                {/* Identifiers Row */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Barcode</label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={variant.barcode}
                        onChange={(e) => updateVariant(index, { barcode: e.target.value })}
                        className="flex-1 px-2 py-1.5 border border-gray-300 dark:border-dark-border rounded bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-xs focus:ring-1 focus:ring-brand-primary"
                      />
                      <button
                        type="button"
                        onClick={() => regenerateVariantBarcode(index)}
                        className="p-1.5 text-gray-400 hover:text-brand-primary"
                        title="Generate barcode"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">SKU</label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={variant.sku}
                        onChange={(e) => updateVariant(index, { sku: e.target.value })}
                        className="flex-1 px-2 py-1.5 border border-gray-300 dark:border-dark-border rounded bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-xs focus:ring-1 focus:ring-brand-primary"
                      />
                      <button
                        type="button"
                        onClick={() => regenerateVariantSKU(index)}
                        className="p-1.5 text-gray-400 hover:text-brand-primary"
                        title="Generate SKU"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Price, Stock, Weight Row */}
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                      Price Override
                    </label>
                    <input
                      type="number"
                      value={variant.price ?? ""}
                      onChange={(e) =>
                        updateVariant(index, {
                          price: e.target.value ? parseFloat(e.target.value) : undefined,
                        })
                      }
                      placeholder={basePrice.toFixed(2)}
                      step="0.01"
                      min="0"
                      className="w-full px-2 py-1.5 border border-gray-300 dark:border-dark-border rounded bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-xs focus:ring-1 focus:ring-brand-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">Stock</label>
                    <input
                      type="number"
                      value={variant.stockQuantity}
                      onChange={(e) =>
                        updateVariant(index, { stockQuantity: parseInt(e.target.value) || 0 })
                      }
                      min="0"
                      className="w-full px-2 py-1.5 border border-gray-300 dark:border-dark-border rounded bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-xs focus:ring-1 focus:ring-brand-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                      Weight (lbs)
                    </label>
                    <input
                      type="number"
                      value={variant.weight ?? ""}
                      onChange={(e) =>
                        updateVariant(index, {
                          weight: e.target.value ? parseFloat(e.target.value) : undefined,
                        })
                      }
                      step="0.1"
                      min="0"
                      className="w-full px-2 py-1.5 border border-gray-300 dark:border-dark-border rounded bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white text-xs focus:ring-1 focus:ring-brand-primary"
                    />
                  </div>
                </div>

                {/* Variant Images */}
                <div className="border-t border-gray-100 dark:border-dark-border pt-2">
                  <button
                    type="button"
                    onClick={() => toggleImageSection(variant.id)}
                    className="flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-400 hover:text-brand-primary transition-colors w-full"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    Images ({variant.images?.length || 0})
                    {expandedImages.has(variant.id) ? (
                      <ChevronUp className="w-3.5 h-3.5 ml-auto" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 ml-auto" />
                    )}
                  </button>
                  {expandedImages.has(variant.id) && (
                    <div className="mt-3">
                      <ImageUpload
                        images={variant.images || []}
                        onImagesChange={(urls) => updateVariant(index, { images: urls })}
                        folder={`products/variants/${variant.id}`}
                        maxImages={5}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
