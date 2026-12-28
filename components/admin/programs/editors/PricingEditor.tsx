import React from "react";
import { Plus, Trash2, ChevronDown, ChevronUp, Star } from "lucide-react";
import { PricingSection, PricingPlan } from "../../../../types/program";

interface PricingEditorProps {
  section: PricingSection;
  onChange: (updates: Partial<PricingSection>) => void;
}

export default function PricingEditor({ section, onChange }: PricingEditorProps) {
  const [expandedIndex, setExpandedIndex] = React.useState<number | null>(null);

  const addPlan = () => {
    const newPlan: PricingPlan = {
      name: "",
      price: "",
      features: [],
      ctaText: "Get Started",
    };
    onChange({ plans: [...section.plans, newPlan] });
    setExpandedIndex(section.plans.length);
  };

  const updatePlan = (index: number, updates: Partial<PricingPlan>) => {
    const newPlans = section.plans.map((p, i) =>
      i === index ? { ...p, ...updates } : p
    );
    onChange({ plans: newPlans });
  };

  const removePlan = (index: number) => {
    onChange({ plans: section.plans.filter((_, i) => i !== index) });
    if (expandedIndex === index) {
      setExpandedIndex(null);
    }
  };

  const addFeature = (planIndex: number) => {
    const plan = section.plans[planIndex];
    updatePlan(planIndex, { features: [...plan.features, ""] });
  };

  const updateFeature = (planIndex: number, featureIndex: number, value: string) => {
    const plan = section.plans[planIndex];
    const newFeatures = plan.features.map((f, i) => (i === featureIndex ? value : f));
    updatePlan(planIndex, { features: newFeatures });
  };

  const removeFeature = (planIndex: number, featureIndex: number) => {
    const plan = section.plans[planIndex];
    updatePlan(planIndex, { features: plan.features.filter((_, i) => i !== featureIndex) });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Pricing Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Display pricing plans with features comparison.
        </p>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Heading
        </label>
        <input
          type="text"
          value={section.heading || ""}
          onChange={(e) => onChange({ heading: e.target.value })}
          placeholder="Pricing"
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Plans ({section.plans.length})
          </label>
          <button
            onClick={addPlan}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Plan
          </button>
        </div>

        <div className="space-y-2">
          {section.plans.map((plan, index) => (
            <div
              key={index}
              className="border border-gray-200 dark:border-dark-border rounded-lg overflow-hidden"
            >
              <button
                onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
                className="w-full flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-dark-bgTertiary"
              >
                {plan.highlighted && <Star className="w-4 h-4 text-amber-500 fill-amber-500" />}
                <span className="flex-1 text-left text-gray-900 dark:text-white font-medium truncate">
                  {plan.name || `Plan ${index + 1}`}
                </span>
                <span className="text-brand-primary font-semibold">{plan.price}</span>
                {expandedIndex === index ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </button>

              {expandedIndex === index && (
                <div className="p-3 pt-0 space-y-3 border-t border-gray-200 dark:border-dark-border">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                        Plan Name
                      </label>
                      <input
                        type="text"
                        value={plan.name}
                        onChange={(e) => updatePlan(index, { name: e.target.value })}
                        placeholder="Basic"
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                        Price
                      </label>
                      <input
                        type="text"
                        value={plan.price}
                        onChange={(e) => updatePlan(index, { price: e.target.value })}
                        placeholder="$99"
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                        Original Price (optional)
                      </label>
                      <input
                        type="text"
                        value={plan.originalPrice || ""}
                        onChange={(e) => updatePlan(index, { originalPrice: e.target.value || undefined })}
                        placeholder="$149"
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                        Button Text
                      </label>
                      <input
                        type="text"
                        value={plan.ctaText}
                        onChange={(e) => updatePlan(index, { ctaText: e.target.value })}
                        placeholder="Get Started"
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                                 bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={plan.highlighted || false}
                      onChange={(e) => updatePlan(index, { highlighted: e.target.checked })}
                      className="w-4 h-4 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                    />
                    <span className="text-sm text-gray-700 dark:text-gray-300">Highlighted (recommended plan)</span>
                  </label>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-gray-500 dark:text-gray-400">
                        Features ({plan.features.length})
                      </label>
                      <button
                        onClick={() => addFeature(index)}
                        className="text-xs text-brand-primary hover:underline"
                      >
                        + Add feature
                      </button>
                    </div>
                    {plan.features.map((feature, featureIndex) => (
                      <div key={featureIndex} className="flex gap-2 mb-1">
                        <input
                          type="text"
                          value={feature}
                          onChange={(e) => updateFeature(index, featureIndex, e.target.value)}
                          placeholder="Feature description"
                          className="flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-dark-border rounded
                                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                        />
                        <button
                          onClick={() => removeFeature(index, featureIndex)}
                          className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => removePlan(index)}
                    className="text-sm text-red-600 hover:underline"
                  >
                    Remove plan
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
