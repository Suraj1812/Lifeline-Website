import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Image,
  FileText,
  List,
  Target,
  CreditCard,
  HelpCircle,
  MessageSquare,
  Megaphone,
  Images,
  Code,
  BookOpen,
  Map,
  Sparkles,
  Quote,
  LayoutGrid,
  Heart,
  BarChart3,
} from "lucide-react";
import { SectionType, SECTION_TYPES } from "../../../types/program";

interface SectionTypeSelectorProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (type: SectionType) => void;
}

// Icon mapping for section types
const sectionIcons: Record<SectionType, React.ElementType> = {
  hero: Image,
  description: FileText,
  features: List,
  outcomes: Target,
  pricing: CreditCard,
  faq: HelpCircle,
  testimonials: MessageSquare,
  cta: Megaphone,
  gallery: Images,
  custom: Code,
  story: BookOpen,
  journey: Map,
  transformation: Sparkles,
  quote: Quote,
  "immersive-gallery": LayoutGrid,
  philosophy: Heart,
  stats: BarChart3,
};

export default function SectionTypeSelector({
  isOpen,
  onClose,
  onSelect,
}: SectionTypeSelectorProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-dark-border">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Add Section
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Choose a section type to add to your program page
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {/* Section Type Grid */}
            <div className="p-4 overflow-y-auto max-h-[60vh]">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {SECTION_TYPES.map((sectionType) => {
                  const Icon = sectionIcons[sectionType.type] || FileText;
                  return (
                    <button
                      key={sectionType.type}
                      onClick={() => {
                        onSelect(sectionType.type);
                        onClose();
                      }}
                      className="flex flex-col items-center p-4 rounded-xl border border-gray-200
                               dark:border-dark-border hover:border-brand-primary hover:bg-brand-primary/5
                               dark:hover:bg-brand-primary/10 transition-all text-center group"
                    >
                      <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-dark-bgTertiary
                                    flex items-center justify-center mb-3
                                    group-hover:bg-brand-primary group-hover:text-white transition-colors">
                        <Icon className="w-6 h-6 text-gray-600 dark:text-gray-400 group-hover:text-white" />
                      </div>
                      <h3 className="font-medium text-gray-900 dark:text-white text-sm mb-1">
                        {sectionType.label}
                      </h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                        {sectionType.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
