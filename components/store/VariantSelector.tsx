import React, { useMemo } from "react";
import { ProductVariant, VariationAxis, getVariantOptionValue } from "../../services/firestoreProducts";

interface VariantSelectorProps {
  variants: ProductVariant[];
  variationAxes: VariationAxis[];
  selectedVariantId: string | null;
  onSelect: (variant: ProductVariant) => void;
  basePrice: number;
}

export default function VariantSelector({
  variants,
  variationAxes,
  selectedVariantId,
  onSelect,
  basePrice,
}: VariantSelectorProps) {
  const selectedVariant = variants.find((v) => v.id === selectedVariantId);

  // Current selections: map of axisName -> selected value
  const currentSelections = useMemo(() => {
    const sel: Record<string, string> = {};
    if (!selectedVariant) return sel;
    for (const axis of variationAxes) {
      const val = getVariantOptionValue(selectedVariant, axis.name);
      if (val) sel[axis.name] = val;
    }
    return sel;
  }, [selectedVariant, variationAxes]);

  const handleSelect = (axisName: string, value: string) => {
    // Build desired options: keep all current selections but change the clicked axis
    const desired: Record<string, string> = { ...currentSelections, [axisName]: value };

    // Try exact match first
    const exactMatch = variants.find(
      (v) => v.isActive && variationAxes.every((axis) => getVariantOptionValue(v, axis.name) === desired[axis.name])
    );
    if (exactMatch) {
      onSelect(exactMatch);
      return;
    }

    // Fallback: find any active variant matching just the clicked axis value
    const partialMatch = variants.find(
      (v) => v.isActive && getVariantOptionValue(v, axisName) === value
    );
    if (partialMatch) {
      onSelect(partialMatch);
    }
  };

  // For each axis, determine which values are available given all other current selections
  const getAvailableValues = (axisName: string): Set<string> => {
    const available = new Set<string>();
    for (const v of variants) {
      if (!v.isActive) continue;
      // Check if this variant matches all other currently-selected axes
      const matchesOtherAxes = variationAxes.every((otherAxis) => {
        if (otherAxis.name === axisName) return true;
        const sel = currentSelections[otherAxis.name];
        if (!sel) return true;
        return getVariantOptionValue(v, otherAxis.name) === sel;
      });
      if (matchesOtherAxes) {
        const val = getVariantOptionValue(v, axisName);
        if (val) available.add(val);
      }
    }
    return available;
  };

  const isValueInStock = (axisName: string, value: string): boolean => {
    return variants.some((v) => {
      if (!v.isActive || v.stockQuantity <= 0) return false;
      if (getVariantOptionValue(v, axisName) !== value) return false;
      // Check other axes match current selections
      return variationAxes.every((otherAxis) => {
        if (otherAxis.name === axisName) return true;
        const sel = currentSelections[otherAxis.name];
        if (!sel) return true;
        return getVariantOptionValue(v, otherAxis.name) === sel;
      });
    });
  };

  return (
    <div className="space-y-4">
      {variationAxes.map((axis) => {
        const available = getAvailableValues(axis.name);
        const selectedValue = currentSelections[axis.name] || null;
        const isColorAxis = axis.name.toLowerCase() === "color";

        return (
          <div key={axis.name}>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {axis.name}
            </label>
            <div className="flex flex-wrap gap-2">
              {axis.values.map((value) => {
                const isAvailable = available.has(value);
                const inStock = isValueInStock(axis.name, value);
                const isSelected = selectedValue === value;

                // For Color axis, try to find a variant image for preview
                let previewImage: string | undefined;
                if (isColorAxis) {
                  const colorVariant = variants.find(
                    (v) => getVariantOptionValue(v, axis.name) === value && v.images && v.images.length > 0
                  );
                  previewImage = colorVariant?.images?.[0];
                }

                return (
                  <button
                    key={value}
                    onClick={() => handleSelect(axis.name, value)}
                    disabled={!isAvailable}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-all ${
                      isSelected
                        ? "border-brand-primary bg-brand-primary text-white"
                        : isAvailable && inStock
                        ? "border-gray-300 dark:border-dark-border text-gray-700 dark:text-gray-300 hover:border-brand-primary"
                        : isAvailable && !inStock
                        ? "border-gray-300 dark:border-dark-border text-gray-500 dark:text-gray-400 hover:border-brand-primary opacity-70"
                        : "border-gray-200 dark:border-dark-border text-gray-400 dark:text-gray-600 line-through cursor-not-allowed opacity-50"
                    }`}
                  >
                    {previewImage && (
                      <img
                        src={previewImage}
                        alt={value}
                        className="w-5 h-5 rounded-full object-cover border border-white/50"
                      />
                    )}
                    {value}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Selected variant info */}
      {selectedVariant && (
        <div className="flex items-center justify-between pt-2 border-t border-gray-200 dark:border-dark-border">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            {selectedVariant.stockQuantity > 0 ? (
              selectedVariant.stockQuantity <= 5 ? (
                <span className="text-amber-600 dark:text-amber-400">
                  Only {selectedVariant.stockQuantity} left
                </span>
              ) : (
                <span className="text-green-600 dark:text-green-400">In Stock</span>
              )
            ) : (
              <span className="text-red-600 dark:text-red-400">Out of Stock</span>
            )}
          </div>
          {selectedVariant.price && selectedVariant.price !== basePrice && (
            <span className="text-sm font-medium text-brand-primary">
              ${selectedVariant.price.toFixed(2)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
