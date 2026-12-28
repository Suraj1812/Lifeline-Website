import React, { useState } from "react";
import { Plus, Users, Gift, Percent, Edit2, Trash2, Eye, EyeOff, Clock, AlertTriangle } from "lucide-react";
import { ProgramOffer, OfferType, createDefaultOffer } from "../../../../types/programOffer";
import { isOfferVisible, getTimeRemaining, getSpotsRemaining, formatTimeRemaining } from "../../../../utils/offerUtils";
import OfferTypeSelector from "../OfferTypeSelector";
import OfferItemEditor from "./OfferItemEditor";

interface OffersEditorProps {
  offers: ProgramOffer[];
  onChange: (offers: ProgramOffer[]) => void;
  programId?: string;
}

const TYPE_ICONS = {
  partner: Users,
  free_kit: Gift,
  percentage_discount: Percent,
};

const TYPE_LABELS = {
  partner: "Partner",
  free_kit: "Free Kit",
  percentage_discount: "Discount",
};

export default function OffersEditor({ offers, onChange, programId }: OffersEditorProps) {
  const [showTypeSelector, setShowTypeSelector] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);

  const addOffer = (type: OfferType) => {
    const newOffer: ProgramOffer = {
      ...createDefaultOffer(type),
      id: `offer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onChange([...offers, newOffer]);
    setEditingOfferId(newOffer.id);
  };

  const updateOffer = (offerId: string, updates: Partial<ProgramOffer>) => {
    const newOffers = offers.map((o) =>
      o.id === offerId ? { ...o, ...updates, updatedAt: new Date().toISOString() } : o
    );
    onChange(newOffers);
  };

  const deleteOffer = (offerId: string) => {
    onChange(offers.filter((o) => o.id !== offerId));
    setEditingOfferId(null);
  };

  const editingOffer = editingOfferId ? offers.find((o) => o.id === editingOfferId) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Add promotional offers like partner deals, free kits, or discounts
          </p>
        </div>
        <button
          onClick={() => setShowTypeSelector(true)}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-brand-primary text-white
                   rounded-lg hover:bg-brand-primaryDark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Offer
        </button>
      </div>

      {offers.length === 0 && (
        <div className="text-center py-8 border-2 border-dashed border-gray-200 dark:border-dark-border rounded-xl">
          <Gift className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p className="text-gray-500 dark:text-gray-400 mb-2">
            No offers configured
          </p>
          <p className="text-sm text-gray-400 dark:text-gray-500">
            Add offers to promote your program
          </p>
        </div>
      )}

      {offers.length > 0 && (
        <div className="space-y-3">
          {offers.map((offer) => {
            const Icon = TYPE_ICONS[offer.type];
            const isVisible = isOfferVisible(offer);
            const timeRemaining = offer.rules.expiryDate && !offer.rules.alwaysOn
              ? getTimeRemaining(offer.rules.expiryDate)
              : null;
            const spotsRemaining = getSpotsRemaining(offer);

            return (
              <div
                key={offer.id}
                className={`flex items-center gap-4 p-4 rounded-xl border transition-colors ${
                  isVisible
                    ? "border-gray-200 dark:border-dark-border bg-white dark:bg-dark-bgTertiary"
                    : "border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bg opacity-60"
                }`}
              >
                {/* Type Icon */}
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    isVisible
                      ? "bg-brand-primaryLight dark:bg-brand-primary/20"
                      : "bg-gray-100 dark:bg-gray-800"
                  }`}
                >
                  <Icon
                    className={`w-6 h-6 ${
                      isVisible
                        ? "text-brand-primary"
                        : "text-gray-400 dark:text-gray-500"
                    }`}
                  />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-medium text-gray-900 dark:text-white truncate">
                      {offer.title || "Untitled Offer"}
                    </h4>
                    <span
                      className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                        isVisible
                          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                          : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"
                      }`}
                    >
                      {TYPE_LABELS[offer.type]}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
                    {/* Status */}
                    <span className="flex items-center gap-1">
                      {isVisible ? (
                        <>
                          <Eye className="w-3.5 h-3.5 text-green-500" />
                          <span className="text-green-600 dark:text-green-400">Active</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Inactive</span>
                        </>
                      )}
                    </span>

                    {/* Time Remaining */}
                    {timeRemaining && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatTimeRemaining(timeRemaining)} left</span>
                      </span>
                    )}

                    {/* Spots Remaining */}
                    {spotsRemaining !== null && (
                      <span className={`flex items-center gap-1 ${spotsRemaining <= 5 ? "text-amber-600" : ""}`}>
                        {spotsRemaining <= 5 && <AlertTriangle className="w-3.5 h-3.5" />}
                        <span>{spotsRemaining} spots left</span>
                      </span>
                    )}

                    {/* Short Label */}
                    {offer.shortLabel && (
                      <span className="px-2 py-0.5 bg-brand-secondary/20 text-brand-secondary rounded text-xs font-medium">
                        {offer.shortLabel}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEditingOfferId(offer.id)}
                    className="p-2 text-gray-500 hover:text-brand-primary hover:bg-brand-primaryLight/50 dark:hover:bg-brand-primary/20 rounded-lg transition-colors"
                    title="Edit offer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => updateOffer(offer.id, { isActive: !offer.isActive })}
                    className={`p-2 rounded-lg transition-colors ${
                      offer.isActive
                        ? "text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                        : "text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
                    }`}
                    title={offer.isActive ? "Deactivate offer" : "Activate offer"}
                  >
                    {offer.isActive ? (
                      <Eye className="w-4 h-4" />
                    ) : (
                      <EyeOff className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    onClick={() => deleteOffer(offer.id)}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                    title="Delete offer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Offer Type Selector Modal */}
      <OfferTypeSelector
        isOpen={showTypeSelector}
        onClose={() => setShowTypeSelector(false)}
        onSelect={addOffer}
      />

      {/* Offer Item Editor Modal */}
      {editingOffer && (
        <OfferItemEditor
          offer={editingOffer}
          onChange={(updates) => updateOffer(editingOffer.id, updates)}
          onDelete={() => deleteOffer(editingOffer.id)}
          onClose={() => setEditingOfferId(null)}
          programId={programId}
        />
      )}
    </div>
  );
}
