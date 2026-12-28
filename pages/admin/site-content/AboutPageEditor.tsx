/**
 * About Page Editor
 *
 * Provides links to edit About page components.
 */

import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Building,
  Leaf,
  Award,
  ExternalLink,
} from 'lucide-react';

export default function AboutPageEditor() {
  const navigate = useNavigate();

  const relatedEditors = [
    {
      title: 'Natural Remedies',
      description: 'Edit the 8 natural remedies displayed in the "Eight Keys to Health" section',
      icon: Leaf,
      href: '/admin/site-content/pages/natural-remedies',
      badge: '8 items',
      color: 'text-green-600 bg-green-100 dark:bg-green-900/30',
    },
    {
      title: 'Impact Stats',
      description: 'Edit the impact statistics shown in the "Our Impact" section',
      icon: Award,
      href: '/admin/site-content/pages/impact-stats',
      badge: '4 stats',
      color: 'text-blue-600 bg-blue-100 dark:bg-blue-900/30',
    },
  ];

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/admin/site-content')}
            className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">About Page</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Company story and philosophy
            </p>
          </div>
        </div>
      </div>

      {/* Info Card */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6 mb-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-xl">
            <Building className="w-6 h-6 text-brand-primary" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              About Page Components
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              The About page is composed of several dynamic sections. Use the editors below to update specific components.
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              The main hero section, mission statement, and team information are currently managed through the codebase.
            </p>
          </div>
        </div>
      </div>

      {/* Related Editors */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
          Edit About Page Components
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {relatedEditors.map((editor) => (
            <Link
              key={editor.href}
              to={editor.href}
              className="group bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6 hover:border-brand-primary dark:hover:border-brand-primary hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`p-3 rounded-xl ${editor.color}`}>
                  <editor.icon className="w-5 h-5" />
                </div>
                {editor.badge && (
                  <span className="px-2 py-1 text-xs font-medium bg-gray-100 dark:bg-dark-bgTertiary text-gray-600 dark:text-gray-400 rounded-full">
                    {editor.badge}
                  </span>
                )}
              </div>
              <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 group-hover:text-brand-primary transition-colors flex items-center gap-2">
                {editor.title}
                <ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
              </h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {editor.description}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
