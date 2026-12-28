import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DollarSign,
  Package,
  Car,
  Monitor,
} from 'lucide-react';
import ResidentialPackageEditor from '../../components/admin/pricing/ResidentialPackageEditor';
import AdditionalPackageEditor from '../../components/admin/pricing/AdditionalPackageEditor';
import DigitalPackageEditor from '../../components/admin/pricing/DigitalPackageEditor';
import TransportationEditor from '../../components/admin/pricing/TransportationEditor';

type TabType = 'residential' | 'additional' | 'digital' | 'transportation';

const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
  { id: 'residential', label: 'Residential Packages', icon: <Package className="w-4 h-4" /> },
  { id: 'additional', label: 'Additional Options', icon: <DollarSign className="w-4 h-4" /> },
  { id: 'digital', label: 'Digital / At Home', icon: <Monitor className="w-4 h-4" /> },
  { id: 'transportation', label: 'Transportation', icon: <Car className="w-4 h-4" /> },
];

export default function PricingAdminPage() {
  const [activeTab, setActiveTab] = useState<TabType>('residential');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Pricing Management
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage residential packages, additional options, and transportation pricing
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-dark-border">
        <nav className="flex gap-4" aria-label="Tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-brand-primary text-brand-primary'
                  : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === 'residential' && <ResidentialPackageEditor />}
          {activeTab === 'additional' && <AdditionalPackageEditor />}
          {activeTab === 'digital' && <DigitalPackageEditor />}
          {activeTab === 'transportation' && <TransportationEditor />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
