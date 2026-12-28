/**
 * Site Content Dashboard
 *
 * Overview page for managing all dynamic site content.
 * Grouped by page (Homepage, About, etc.) as per user preference.
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Settings,
  Image,
  Quote,
  HelpCircle,
  Heart,
  Video,
  Menu,
  FileText,
  Smartphone,
  DollarSign,
  Award,
  History,
  Globe,
  Home,
  Building,
  Leaf,
  Database,
  Play,
  CheckCircle,
  XCircle,
  Loader2,
  AlertTriangle,
  RefreshCw,
  Stethoscope,
} from 'lucide-react';
import { seedAllContent, checkExistingContent, SeedProgress } from '@/services/contentSeeder';

interface ContentSection {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  badge?: string;
}

interface ContentGroup {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  sections: ContentSection[];
}

const contentGroups: ContentGroup[] = [
  {
    id: 'global',
    title: 'Global Elements',
    description: 'Site-wide settings that appear across all pages',
    icon: <Globe className="w-5 h-5" />,
    sections: [
      {
        id: 'settings',
        title: 'Site Settings',
        description: 'Branding, contact info, social links',
        icon: <Settings className="w-5 h-5" />,
        href: '/admin/site-content/global/settings',
      },
      {
        id: 'navigation',
        title: 'Navigation Menu',
        description: 'Header and footer navigation links',
        icon: <Menu className="w-5 h-5" />,
        href: '/admin/site-content/global/navigation',
      },
    ],
  },
  {
    id: 'homepage',
    title: 'Homepage',
    description: 'Content displayed on the main landing page',
    icon: <Home className="w-5 h-5" />,
    sections: [
      {
        id: 'hero',
        title: 'Hero Slides',
        description: 'Homepage carousel banners',
        icon: <Image className="w-5 h-5" />,
        href: '/admin/site-content/homepage/hero',
      },
      {
        id: 'health-areas',
        title: 'Health Focus Areas',
        description: 'Health condition cards',
        icon: <Heart className="w-5 h-5" />,
        href: '/admin/site-content/homepage/health-areas',
      },
      {
        id: 'testimonials',
        title: 'Testimonials',
        description: 'Customer success stories',
        icon: <Quote className="w-5 h-5" />,
        href: '/admin/site-content/homepage/testimonials',
      },
      {
        id: 'faqs',
        title: 'FAQs',
        description: 'Frequently asked questions',
        icon: <HelpCircle className="w-5 h-5" />,
        href: '/admin/site-content/homepage/faqs',
      },
      {
        id: 'videos',
        title: 'Wisdom Videos',
        description: 'Educational video content',
        icon: <Video className="w-5 h-5" />,
        href: '/admin/site-content/homepage/videos',
      },
      {
        id: 'stats',
        title: 'Stats & Badges',
        description: 'Achievement statistics',
        icon: <Award className="w-5 h-5" />,
        href: '/admin/site-content/homepage/stats',
      },
    ],
  },
  {
    id: 'health-conditions',
    title: 'Health Condition Pages',
    description: 'Full landing pages for each health condition',
    icon: <Stethoscope className="w-5 h-5" />,
    sections: [
      {
        id: 'conditions',
        title: 'Health Conditions',
        description: 'Edit all 6 health condition landing pages',
        icon: <Stethoscope className="w-5 h-5" />,
        href: '/admin/site-content/health-conditions',
        badge: '6 pages',
      },
    ],
  },
  {
    id: 'pages',
    title: 'Static Pages',
    description: 'Individual page content',
    icon: <FileText className="w-5 h-5" />,
    sections: [
      {
        id: 'about',
        title: 'About Page',
        description: 'Company story and philosophy',
        icon: <Building className="w-5 h-5" />,
        href: '/admin/site-content/pages/about',
      },
      {
        id: 'facilities',
        title: 'Facilities Page',
        description: 'Campus and amenities',
        icon: <Building className="w-5 h-5" />,
        href: '/admin/site-content/pages/facilities',
      },
      {
        id: 'app',
        title: 'App Page',
        description: 'Mobile app features',
        icon: <Smartphone className="w-5 h-5" />,
        href: '/admin/site-content/pages/app',
      },
      {
        id: 'laws',
        title: 'Laws of Nature',
        description: 'Natural health principles',
        icon: <Leaf className="w-5 h-5" />,
        href: '/admin/site-content/pages/laws-of-nature',
      },
      {
        id: 'natural-remedies',
        title: 'Natural Remedies',
        description: 'Eight natural remedies (About page)',
        icon: <Leaf className="w-5 h-5" />,
        href: '/admin/site-content/pages/natural-remedies',
        badge: '8 items',
      },
      {
        id: 'impact-stats',
        title: 'Impact Stats',
        description: 'Impact statistics (About page)',
        icon: <Award className="w-5 h-5" />,
        href: '/admin/site-content/pages/impact-stats',
        badge: '4 items',
      },
      {
        id: 'process-steps',
        title: 'Process Steps',
        description: 'How It Works journey steps',
        icon: <FileText className="w-5 h-5" />,
        href: '/admin/site-content/pages/process-steps',
        badge: '4 steps',
      },
      {
        id: 'workshops',
        title: 'Workshops Page',
        description: 'Hero banner content',
        icon: <Video className="w-5 h-5" />,
        href: '/admin/site-content/pages/workshops',
      },
    ],
  },
  {
    id: 'pricing',
    title: 'Pricing',
    description: 'Residential program pricing packages',
    icon: <DollarSign className="w-5 h-5" />,
    sections: [
      {
        id: 'residential',
        title: 'Residential Packages',
        description: 'Pricing for residential programs',
        icon: <DollarSign className="w-5 h-5" />,
        href: '/admin/site-content/pricing/residential',
      },
    ],
  },
  {
    id: 'policies',
    title: 'Policy Pages',
    description: 'Legal and policy documents',
    icon: <FileText className="w-5 h-5" />,
    sections: [
      {
        id: 'terms',
        title: 'Terms of Use',
        description: 'Website terms and conditions',
        icon: <FileText className="w-5 h-5" />,
        href: '/admin/site-content/policies/terms',
      },
      {
        id: 'privacy',
        title: 'Privacy Policy',
        description: 'Data privacy information',
        icon: <FileText className="w-5 h-5" />,
        href: '/admin/site-content/policies/privacy',
      },
      {
        id: 'shipping',
        title: 'Shipping & Returns',
        description: 'Shipping and return policies',
        icon: <FileText className="w-5 h-5" />,
        href: '/admin/site-content/policies/shipping',
      },
    ],
  },
  {
    id: 'history',
    title: 'Version History',
    description: 'View and restore previous content versions',
    icon: <History className="w-5 h-5" />,
    sections: [
      {
        id: 'versions',
        title: 'All Versions',
        description: 'Browse content change history',
        icon: <History className="w-5 h-5" />,
        href: '/admin/site-content/version-history',
      },
    ],
  },
];

// Collection display names
const collectionNames: Record<string, string> = {
  settings: 'Site Settings',
  heroSlides: 'Hero Slides',
  testimonials: 'Testimonials',
  faqs: 'FAQs',
  healthFocusAreas: 'Health Areas',
  healthConditions: 'Health Conditions',
  wisdomVideos: 'Wisdom Videos',
  appFeatures: 'App Features',
  statBadges: 'Stat Badges',
  naturalRemedies: 'Natural Remedies',
  impactStats: 'Impact Stats',
  processSteps: 'Process Steps',
  navigation: 'Navigation',
  lawsOfNature: 'Laws of Nature',
  policies: 'Policy Pages',
  residentialPackages: 'Residential Packages',
};

export default function SiteContentDashboard() {
  const [existingCounts, setExistingCounts] = useState<Record<string, number>>({});
  const [checkingExisting, setCheckingExisting] = useState(false);
  const [seedProgress, setSeedProgress] = useState<SeedProgress | null>(null);
  const [showSeedPanel, setShowSeedPanel] = useState(false);
  const [forceOverwrite, setForceOverwrite] = useState(false);

  // Check existing content on mount
  useEffect(() => {
    checkExisting();
  }, []);

  const checkExisting = async () => {
    setCheckingExisting(true);
    try {
      const counts = await checkExistingContent();
      setExistingCounts(counts);
    } catch (err) {
      console.error('Error checking existing content:', err);
    } finally {
      setCheckingExisting(false);
    }
  };

  const handleSeed = async () => {
    setSeedProgress({
      total: 8,
      completed: 0,
      current: 'Starting...',
      status: 'running',
      results: [],
    });

    await seedAllContent({
      skipExisting: !forceOverwrite,
      onProgress: (progress) => {
        setSeedProgress({ ...progress });
      },
    });

    // Refresh counts after seeding
    await checkExisting();
  };

  const totalExisting = Object.values(existingCounts).reduce((a, b) => a + b, 0);
  const hasExistingData = totalExisting > 0;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Site Content</h1>
        <p className="mt-1 text-gray-500 dark:text-gray-400">
          Manage all dynamic content across the website
        </p>
      </div>

      {/* Seed Database Panel */}
      <div className="mb-8 bg-gradient-to-r from-brand-primary/10 to-brand-accent/10 dark:from-brand-primary/20 dark:to-brand-accent/20 rounded-xl border border-brand-primary/20 overflow-hidden">
        <div
          className="px-6 py-4 flex items-center justify-between cursor-pointer hover:bg-white/50 dark:hover:bg-black/20 transition-colors"
          onClick={() => setShowSeedPanel(!showSeedPanel)}
        >
          <div className="flex items-center gap-3">
            <div className="p-2 bg-brand-primary text-white rounded-lg">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Database Seeder
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Populate Firestore with initial content from static constants
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {checkingExisting ? (
              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
            ) : hasExistingData ? (
              <span className="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-sm font-medium rounded-full">
                {totalExisting} items in database
              </span>
            ) : (
              <span className="px-3 py-1 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 text-sm font-medium rounded-full">
                Database empty
              </span>
            )}
            <svg
              className={`w-5 h-5 text-gray-400 transition-transform ${showSeedPanel ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        {showSeedPanel && (
          <div className="px-6 py-4 border-t border-brand-primary/20 bg-white/50 dark:bg-black/20">
            {/* Current Status */}
            <div className="mb-4">
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                Current Database Status
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(collectionNames).map(([key, name]) => (
                  <div
                    key={key}
                    className="bg-white dark:bg-dark-bgSecondary rounded-lg p-3 border border-gray-200 dark:border-dark-border"
                  >
                    <div className="text-xs text-gray-500 dark:text-gray-400">{name}</div>
                    <div className="text-lg font-bold text-gray-900 dark:text-white">
                      {checkingExisting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        existingCounts[key] || 0
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Seed Progress */}
            {seedProgress && seedProgress.status !== 'idle' && (
              <div className="mb-4 p-4 bg-white dark:bg-dark-bgSecondary rounded-lg border border-gray-200 dark:border-dark-border">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    {seedProgress.status === 'running' && (
                      <Loader2 className="w-5 h-5 animate-spin text-brand-primary" />
                    )}
                    {seedProgress.status === 'success' && (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    )}
                    {seedProgress.status === 'error' && (
                      <XCircle className="w-5 h-5 text-red-500" />
                    )}
                    <span className="font-medium text-gray-900 dark:text-white">
                      {seedProgress.status === 'running'
                        ? `Seeding: ${seedProgress.current}`
                        : seedProgress.status === 'success'
                        ? 'Seeding Complete!'
                        : 'Seeding Failed'}
                    </span>
                  </div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    {seedProgress.completed} / {seedProgress.total}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="h-2 bg-gray-200 dark:bg-dark-border rounded-full overflow-hidden mb-3">
                  <div
                    className={`h-full transition-all duration-300 ${
                      seedProgress.status === 'error'
                        ? 'bg-red-500'
                        : seedProgress.status === 'success'
                        ? 'bg-green-500'
                        : 'bg-brand-primary'
                    }`}
                    style={{ width: `${(seedProgress.completed / seedProgress.total) * 100}%` }}
                  />
                </div>

                {/* Results */}
                {seedProgress.results.length > 0 && (
                  <div className="space-y-1">
                    {seedProgress.results.map((result, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-sm py-1"
                      >
                        <div className="flex items-center gap-2">
                          {result.status === 'success' && (
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          )}
                          {result.status === 'skipped' && (
                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                          )}
                          {result.status === 'error' && (
                            <XCircle className="w-4 h-4 text-red-500" />
                          )}
                          <span className="text-gray-700 dark:text-gray-300">
                            {result.collection}
                          </span>
                        </div>
                        <span
                          className={`${
                            result.status === 'success'
                              ? 'text-green-600 dark:text-green-400'
                              : result.status === 'skipped'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {result.status === 'success'
                            ? `${result.count} created`
                            : result.message}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                  <input
                    type="checkbox"
                    checked={forceOverwrite}
                    onChange={(e) => setForceOverwrite(e.target.checked)}
                    className="rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                  />
                  Force overwrite existing data
                </label>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={checkExisting}
                  disabled={checkingExisting}
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${checkingExisting ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <button
                  onClick={handleSeed}
                  disabled={seedProgress?.status === 'running'}
                  className="flex items-center gap-2 px-6 py-2 bg-brand-primary hover:bg-brand-primaryDark text-white font-medium rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {seedProgress?.status === 'running' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Seeding...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      Seed Database
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Content Groups */}
      <div className="space-y-8">
        {contentGroups.map((group) => (
          <div key={group.id} className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm border border-gray-200 dark:border-dark-border overflow-hidden">
            {/* Group Header */}
            <div className="px-6 py-4 border-b border-gray-200 dark:border-dark-border bg-gray-50 dark:bg-dark-bgTertiary">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-brand-primary/10 text-brand-primary rounded-lg">
                  {group.icon}
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {group.title}
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{group.description}</p>
                </div>
              </div>
            </div>

            {/* Sections Grid */}
            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.sections.map((section) => (
                  <Link
                    key={section.id}
                    to={section.href}
                    className="group flex items-start gap-4 p-4 rounded-lg border border-gray-200 dark:border-dark-border hover:border-brand-primary dark:hover:border-brand-primary hover:shadow-md transition-all duration-200 bg-white dark:bg-dark-bg"
                  >
                    <div className="p-2 bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 group-hover:bg-brand-primary/10 group-hover:text-brand-primary rounded-lg transition-colors">
                      {section.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-gray-900 dark:text-white group-hover:text-brand-primary transition-colors">
                          {section.title}
                        </h3>
                        {section.badge && (
                          <span className="px-2 py-0.5 text-xs font-medium bg-brand-primary/10 text-brand-primary rounded-full">
                            {section.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 truncate">
                        {section.description}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
