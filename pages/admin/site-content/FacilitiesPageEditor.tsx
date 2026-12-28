/**
 * Facilities Page Editor
 *
 * Provides links to edit Facilities page components.
 */

import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Building,
  Settings,
  MapPin,
  ExternalLink,
  Info,
} from 'lucide-react';

export default function FacilitiesPageEditor() {
  const navigate = useNavigate();

  const relatedEditors = [
    {
      title: 'Site Settings',
      description: 'Update the contact address and location details displayed on the Facilities page',
      icon: Settings,
      href: '/admin/site-content/global/settings',
      color: 'text-purple-600 bg-purple-100 dark:bg-purple-900/30',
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Facilities Page</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Campus and amenities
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
              Facilities Page Content
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              The Facilities page showcases the campus, amenities, and location of Lifeline Wellness Institute.
            </p>
            <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-blue-700 dark:text-blue-300">
                The facility images, descriptions, and virtual tour content are currently managed through the codebase.
                The contact address can be updated through Site Settings.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Location Preview */}
      <div className="bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <MapPin className="w-5 h-5 text-brand-primary" />
          <h3 className="font-semibold text-gray-900 dark:text-white">Current Location</h3>
        </div>
        <div className="bg-gray-50 dark:bg-dark-bgTertiary rounded-lg p-4">
          <p className="font-medium text-gray-900 dark:text-white">Lifeline Wellness Institute</p>
          <p className="text-gray-600 dark:text-gray-400">407 N Hebard St</p>
          <p className="text-gray-600 dark:text-gray-400">Knoxville, IL 61448</p>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-3">
          To update the address, edit the Site Settings.
        </p>
      </div>

      {/* Related Editors */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
          Related Settings
        </h3>
        <div className="grid gap-4">
          {relatedEditors.map((editor) => (
            <Link
              key={editor.href}
              to={editor.href}
              className="group bg-white dark:bg-dark-bgSecondary rounded-xl border border-gray-200 dark:border-dark-border p-6 hover:border-brand-primary dark:hover:border-brand-primary hover:shadow-md transition-all"
            >
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-xl ${editor.color}`}>
                  <editor.icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 group-hover:text-brand-primary transition-colors flex items-center gap-2">
                    {editor.title}
                    <ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {editor.description}
                  </p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
