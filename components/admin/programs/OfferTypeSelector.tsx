import React from "react";
import { X, Users, Gift, Percent } from "lucide-react";
import { OfferType, OFFER_TYPES } from "../../../types/programOffer";

interface OfferTypeSelectorProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (type: OfferType) => void;
}

const ICONS = {
  users: Users,
  gift: Gift,
  percent: Percent,
};

export default function OfferTypeSelector({
  isOpen,
  onClose,
  onSelect,
}: OfferTypeSelectorProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white dark:bg-dark-bgSecondary rounded-2xl shadow-xl max-w-md w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Select Offer Type
          </h3>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-bgTertiary transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Options */}
        <div className="p-4 space-y-3">
          {OFFER_TYPES.map((offerType) => {
            const Icon = ICONS[offerType.icon as keyof typeof ICONS] || Gift;
            return (
              <button
                key={offerType.type}
                onClick={() => {
                  onSelect(offerType.type);
                  onClose();
                }}
                className="w-full flex items-start gap-4 p-4 rounded-xl border border-gray-200 dark:border-dark-border
                         hover:border-brand-primary hover:bg-brand-primaryLight/10 dark:hover:bg-brand-primary/10
                         transition-all text-left group"
              >
                <div className="w-12 h-12 rounded-xl bg-brand-primaryLight dark:bg-brand-primary/20
                              flex items-center justify-center flex-shrink-0
                              group-hover:bg-brand-primary group-hover:text-white transition-colors">
                  <Icon className="w-6 h-6 text-brand-primary group-hover:text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                    {offerType.label}
                  </h4>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {offerType.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
