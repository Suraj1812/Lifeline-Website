import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Gift, Check } from "lucide-react";
import { KitItem } from "../../../types/programOffer";

interface KitContentsProps {
  items: KitItem[];
  expanded: boolean;
  onToggle: () => void;
}

export default function KitContents({
  items,
  expanded,
  onToggle,
}: KitContentsProps) {
  if (items.length === 0) return null;

  return (
    <div className="w-full">
      {/* Toggle Button */}
      <button
        onClick={onToggle}
        className="flex items-center justify-between w-full px-4 py-3 bg-white/10 hover:bg-white/15 rounded-lg transition-colors"
      >
        <div className="flex items-center gap-3">
          <Gift className="w-5 h-5 text-white" />
          <span className="font-medium text-white">
            {expanded ? "Kit Contents" : `Includes ${items.length} item${items.length > 1 ? "s" : ""}`}
          </span>
        </div>
        <ChevronDown
          className={`w-5 h-5 text-white/70 transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>

      {/* Expanded Content */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-3 bg-white/5 rounded-lg"
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-10 h-10 rounded object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-white/10 flex items-center justify-center">
                      <Check className="w-5 h-5 text-white/70" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{item.name}</p>
                    {item.description && (
                      <p className="text-white/60 text-xs truncate">{item.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
