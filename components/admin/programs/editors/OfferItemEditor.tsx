import React from "react";
import { X, Users, Gift, Percent, Eye, EyeOff } from "lucide-react";
import { ProgramOffer, OfferType } from "../../../../types/programOffer";
import KitItemEditor from "./KitItemEditor";

interface OfferItemEditorProps {
  offer: ProgramOffer;
  onChange: (updates: Partial<ProgramOffer>) => void;
  onDelete: () => void;
  onClose: () => void;
  programId?: string;
}

const TYPE_ICONS = {
  partner: Users,
  free_kit: Gift,
  percentage_discount: Percent,
};

const TYPE_LABELS = {
  partner: "Partner Offer",
  free_kit: "Free Kit",
  percentage_discount: "Percentage Discount",
};

export default function OfferItemEditor({
  offer,
  onChange,
  onDelete,
  onClose,
  programId,
}: OfferItemEditorProps) {
  const Icon = TYPE_ICONS[offer.type];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-8 pb-8 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-xl max-w-2xl w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border sticky top-0 bg-white dark:bg-dark-bgSecondary z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-brand-primaryLight dark:bg-brand-primary/20 flex items-center justify-center">
              <Icon className="w-5 h-5 text-brand-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Edit {TYPE_LABELS[offer.type]}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Configure offer details and display options
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Active Toggle */}
          <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-dark-bgTertiary rounded-lg">
            <div className="flex items-center gap-3">
              {offer.isActive ? (
                <Eye className="w-5 h-5 text-green-500" />
              ) : (
                <EyeOff className="w-5 h-5 text-gray-400" />
              )}
              <div>
                <p className="font-medium text-gray-900 dark:text-white">
                  {offer.isActive ? "Offer Active" : "Offer Inactive"}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {offer.isActive
                    ? "This offer is visible to visitors"
                    : "This offer is hidden from visitors"}
                </p>
              </div>
            </div>
            <button
              onClick={() => onChange({ isActive: !offer.isActive })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                offer.isActive ? "bg-brand-primary" : "bg-gray-300 dark:bg-gray-600"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  offer.isActive ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {/* Basic Info */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">
              Basic Information
            </h4>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Title *
              </label>
              <input
                type="text"
                value={offer.title}
                onChange={(e) => onChange({ title: e.target.value })}
                placeholder="e.g., Bring a Partner"
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Description *
              </label>
              <textarea
                value={offer.description}
                onChange={(e) => onChange({ description: e.target.value })}
                placeholder="Brief description of the offer"
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Short Label (for badges)
              </label>
              <input
                type="text"
                value={offer.shortLabel || ""}
                onChange={(e) => onChange({ shortLabel: e.target.value || undefined })}
                placeholder="e.g., 1+1 FREE"
                maxLength={15}
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Short text shown on floating badge (max 15 characters)
              </p>
            </div>
          </div>

          {/* Type-specific Fields */}
          <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-dark-border">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">
              Offer Details
            </h4>

            {offer.type === "partner" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Buy Quantity
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={offer.partnerDetails?.buyQuantity || 1}
                      onChange={(e) =>
                        onChange({
                          partnerDetails: {
                            ...offer.partnerDetails,
                            buyQuantity: parseInt(e.target.value) || 1,
                            getQuantity: offer.partnerDetails?.getQuantity || 1,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                               focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Get Free Quantity
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={offer.partnerDetails?.getQuantity || 1}
                      onChange={(e) =>
                        onChange({
                          partnerDetails: {
                            ...offer.partnerDetails,
                            buyQuantity: offer.partnerDetails?.buyQuantity || 1,
                            getQuantity: parseInt(e.target.value) || 1,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                               focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Partner Description (optional)
                  </label>
                  <input
                    type="text"
                    value={offer.partnerDetails?.getDescription || ""}
                    onChange={(e) =>
                      onChange({
                        partnerDetails: {
                          ...offer.partnerDetails,
                          buyQuantity: offer.partnerDetails?.buyQuantity || 1,
                          getQuantity: offer.partnerDetails?.getQuantity || 1,
                          getDescription: e.target.value || undefined,
                        },
                      })
                    }
                    placeholder="e.g., for your partner or friend"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  />
                </div>
              </div>
            )}

            {offer.type === "free_kit" && (
              <KitItemEditor
                items={offer.kitItems || []}
                onChange={(kitItems) => onChange({ kitItems })}
                programId={programId}
              />
            )}

            {offer.type === "percentage_discount" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Discount Percentage *
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={offer.discountPercentage || ""}
                        onChange={(e) =>
                          onChange({
                            discountPercentage: parseInt(e.target.value) || undefined,
                          })
                        }
                        placeholder="20"
                        className="w-full px-3 py-2 pr-8 border border-gray-300 dark:border-dark-border rounded-lg
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                                 focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">
                        %
                      </span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                      Promo Code (optional)
                    </label>
                    <input
                      type="text"
                      value={offer.discountCode || ""}
                      onChange={(e) =>
                        onChange({ discountCode: e.target.value.toUpperCase() || undefined })
                      }
                      placeholder="DETOX20"
                      className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                               focus:ring-2 focus:ring-brand-primary focus:border-transparent uppercase"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Rules */}
          <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-dark-border">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">
              Rules & Limits
            </h4>

            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={offer.rules.alwaysOn || false}
                onChange={(e) =>
                  onChange({
                    rules: {
                      ...offer.rules,
                      alwaysOn: e.target.checked,
                      expiryDate: e.target.checked ? undefined : offer.rules.expiryDate,
                    },
                  })
                }
                className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                         text-brand-primary focus:ring-brand-primary"
              />
              <span className="text-gray-700 dark:text-gray-300">
                Always active (no expiry date)
              </span>
            </label>

            {!offer.rules.alwaysOn && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Expiry Date
                </label>
                <input
                  type="datetime-local"
                  value={offer.rules.expiryDate?.slice(0, 16) || ""}
                  onChange={(e) =>
                    onChange({
                      rules: {
                        ...offer.rules,
                        expiryDate: e.target.value ? new Date(e.target.value).toISOString() : undefined,
                      },
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Quantity Limit (optional)
                </label>
                <input
                  type="number"
                  min={0}
                  value={offer.rules.quantityLimit || ""}
                  onChange={(e) =>
                    onChange({
                      rules: {
                        ...offer.rules,
                        quantityLimit: parseInt(e.target.value) || undefined,
                      },
                    })
                  }
                  placeholder="Unlimited"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Quantity Used
                </label>
                <input
                  type="number"
                  min={0}
                  value={offer.rules.quantityUsed || 0}
                  onChange={(e) =>
                    onChange({
                      rules: {
                        ...offer.rules,
                        quantityUsed: parseInt(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                           bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* Display Options */}
          <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-dark-border">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">
              Display Options
            </h4>

            <div className="space-y-3">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={offer.display.showBanner}
                  onChange={(e) =>
                    onChange({
                      display: { ...offer.display, showBanner: e.target.checked },
                    })
                  }
                  className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                           text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-gray-700 dark:text-gray-300">
                  Show banner on page
                </span>
              </label>

              {offer.display.showBanner && (
                <div className="ml-7">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Banner Position
                  </label>
                  <select
                    value={offer.display.bannerPosition}
                    onChange={(e) =>
                      onChange({
                        display: {
                          ...offer.display,
                          bannerPosition: e.target.value as "below_hero" | "above_cta",
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  >
                    <option value="below_hero">Below Hero Section</option>
                    <option value="above_cta">Above CTA Section</option>
                  </select>
                </div>
              )}

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={offer.display.showFloatingBadge}
                  onChange={(e) =>
                    onChange({
                      display: { ...offer.display, showFloatingBadge: e.target.checked },
                    })
                  }
                  className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                           text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-gray-700 dark:text-gray-300">
                  Show floating badge
                </span>
              </label>

              {offer.display.showFloatingBadge && (
                <div className="ml-7">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Badge Position
                  </label>
                  <select
                    value={offer.display.badgePosition}
                    onChange={(e) =>
                      onChange({
                        display: {
                          ...offer.display,
                          badgePosition: e.target.value as "top_right" | "bottom_right" | "bottom_left",
                        },
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                             focus:ring-2 focus:ring-brand-primary focus:border-transparent"
                  >
                    <option value="top_right">Top Right</option>
                    <option value="bottom_right">Bottom Right</option>
                    <option value="bottom_left">Bottom Left</option>
                  </select>
                </div>
              )}

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={offer.display.showInPricing}
                  onChange={(e) =>
                    onChange({
                      display: { ...offer.display, showInPricing: e.target.checked },
                    })
                  }
                  className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                           text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-gray-700 dark:text-gray-300">
                  Show in pricing section
                </span>
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bgTertiary">
          <button
            onClick={onDelete}
            className="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
          >
            Delete Offer
          </button>
          <button
            onClick={onClose}
            className="px-6 py-2 text-sm font-medium bg-brand-primary text-white rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
