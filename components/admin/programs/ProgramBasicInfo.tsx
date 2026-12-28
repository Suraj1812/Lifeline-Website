import React from "react";
import { Program } from "../../../types/program";
import EnrollmentConfigEditor from "./EnrollmentConfigEditor";
import EmailTemplateEditor from "./EmailTemplateEditor";
import OffersEditor from "./editors/OffersEditor";
import SingleImageUpload from "../SingleImageUpload";

interface ProgramBasicInfoProps {
  program: Partial<Program>;
  onChange: (updates: Partial<Program>) => void;
  programId?: string;
}

export default function ProgramBasicInfo({
  program,
  onChange,
  programId,
}: ProgramBasicInfoProps) {
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;

    if (type === "checkbox") {
      onChange({ [name]: (e.target as HTMLInputElement).checked });
    } else {
      onChange({ [name]: value });
    }
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Basic Information
        </h3>
      </div>

      {/* Name and Slug */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Program Name *
          </label>
          <input
            type="text"
            name="name"
            value={program.name || ""}
            onChange={(e) => {
              handleChange(e);
              // Auto-generate slug if slug is empty
              if (!program.slug) {
                onChange({ slug: generateSlug(e.target.value) });
              }
            }}
            placeholder="Transform Your Health"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            URL Slug *
          </label>
          <div className="flex">
            <span className="inline-flex items-center px-3 border border-r-0 border-gray-300 dark:border-dark-border
                          bg-gray-50 dark:bg-dark-bgSecondary text-gray-500 dark:text-gray-400 text-sm rounded-l-lg">
              /programs/
            </span>
            <input
              type="text"
              name="slug"
              value={program.slug || ""}
              onChange={handleChange}
              placeholder="transform-your-health"
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-dark-border rounded-r-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
        </div>
      </div>

      {/* Short Name and Type */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Short Name
          </label>
          <input
            type="text"
            name="shortName"
            value={program.shortName || ""}
            onChange={handleChange}
            placeholder="TYH"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Program Type *
          </label>
          <select
            name="type"
            value={program.type || "digital"}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          >
            <option value="digital">Digital (At Home)</option>
            <option value="residential">Residential (In-Person)</option>
          </select>
        </div>
      </div>

      {/* Location (for residential programs) */}
      {program.type === "residential" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              City
            </label>
            <input
              type="text"
              value={program.location?.city || ""}
              onChange={(e) =>
                onChange({
                  location: {
                    city: e.target.value,
                    state: program.location?.state || "",
                  },
                })
              }
              placeholder="Knoxville"
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              State
            </label>
            <input
              type="text"
              value={program.location?.state || ""}
              onChange={(e) =>
                onChange({
                  location: {
                    city: program.location?.city || "",
                    state: e.target.value,
                  },
                })
              }
              placeholder="IL"
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
        </div>
      )}

      {/* Tagline */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Tagline *
        </label>
        <input
          type="text"
          name="tagline"
          value={program.tagline || ""}
          onChange={handleChange}
          placeholder="Pause. Reset. Restore."
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      {/* Duration and Pricing */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Duration *
          </label>
          <input
            type="text"
            name="duration"
            value={program.duration || ""}
            onChange={handleChange}
            placeholder="14 Days"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Price
          </label>
          <input
            type="text"
            name="price"
            value={program.price || ""}
            onChange={handleChange}
            placeholder="$975"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Original Price (for discounts)
          </label>
          <input
            type="text"
            name="originalPrice"
            value={program.originalPrice || ""}
            onChange={handleChange}
            placeholder="$1,200"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                     focus:ring-2 focus:ring-brand-primary focus:border-transparent"
          />
        </div>
      </div>

      {/* For Whom */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Target Audience
        </label>
        <textarea
          name="forWhom"
          value={program.forWhom || ""}
          onChange={handleChange}
          rows={2}
          placeholder="Those seeking full immersion transformation..."
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
        />
      </div>

      {/* Hero Image */}
      <div>
        <SingleImageUpload
          value={program.heroImage}
          onChange={(url) => onChange({ heroImage: url })}
          folder={`programs/${programId || program.slug || 'new'}/hero`}
          label="Hero Image"
          placeholder="Upload a hero image for this program"
          aspectRatio="video"
        />
      </div>

      {/* Rich Content Fields */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-6">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
          Rich Content
        </h4>
        <div className="space-y-4">
          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Program Description
            </label>
            <textarea
              name="description"
              value={program.description || ""}
              onChange={handleChange}
              rows={4}
              placeholder="Full program description..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
            />
          </div>

          {/* Extended Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Extended Description
            </label>
            <textarea
              name="extendedDescription"
              value={program.extendedDescription || ""}
              onChange={handleChange}
              rows={3}
              placeholder="Extended narrative text..."
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
            />
          </div>

          {/* Schedule and CTA */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Schedule
              </label>
              <input
                type="text"
                name="schedule"
                value={program.schedule || ""}
                onChange={handleChange}
                placeholder="e.g., Starts every Sunday"
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Shown to visitors. On an At Home program it appears on the program page and its card, so keep it short.
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                CTA Button Text
              </label>
              <input
                type="text"
                name="cta"
                value={program.cta || ""}
                onChange={handleChange}
                placeholder="e.g., Book Now"
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              />
            </div>
          </div>

          {/* Includes Note */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Includes Note
            </label>
            <input
              type="text"
              name="includesNote"
              value={program.includesNote || ""}
              onChange={handleChange}
              placeholder="e.g., Includes the same as the Life Transformation Program"
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>

          {/* Color and Alumni */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Color Theme
              </label>
              <select
                name="color"
                value={program.color || ""}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                         bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-brand-primary focus:border-transparent"
              >
                <option value="">None</option>
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
                <option value="accent">Accent</option>
              </select>
            </div>
            <div className="flex items-center pt-6">
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  name="alumni"
                  checked={program.alumni || false}
                  onChange={handleChange}
                  className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                           text-brand-primary focus:ring-brand-primary"
                />
                <span className="text-gray-700 dark:text-gray-300">Alumni Only Program</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Display Options */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-6">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
          Display Options
        </h4>
        <div className="space-y-3">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="isPublished"
              checked={program.isPublished || false}
              onChange={handleChange}
              className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                       text-brand-primary focus:ring-brand-primary"
            />
            <span className="text-gray-700 dark:text-gray-300">Published</span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              (Program will be visible on public pages)
            </span>
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="isFeatured"
              checked={program.isFeatured || false}
              onChange={handleChange}
              className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                       text-brand-primary focus:ring-brand-primary"
            />
            <span className="text-gray-700 dark:text-gray-300">Featured</span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              (Highlight on homepage and program listings)
            </span>
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              name="showInNavigation"
              checked={program.showInNavigation || false}
              onChange={handleChange}
              className="w-4 h-4 rounded border-gray-300 dark:border-dark-border
                       text-brand-primary focus:ring-brand-primary"
            />
            <span className="text-gray-700 dark:text-gray-300">Show in Navigation</span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              (Add to main navigation menu)
            </span>
          </label>
        </div>
      </div>

      {/* Enrollment Configuration */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-6">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
          Enrollment Settings
        </h4>
        <EnrollmentConfigEditor
          programType={program.type || 'digital'}
          config={program.enrollmentConfig}
          onChange={(enrollmentConfig) => onChange({ enrollmentConfig })}
        />
      </div>

      {/* Email Templates */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-6">
        <EmailTemplateEditor
          config={program.emailConfig || {}}
          hasPartnerOffer={program.offers?.some(o => o.type === 'partner')}
          onChange={(emailConfig) => onChange({ emailConfig })}
        />
      </div>

      {/* Special Offers */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-6">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
          Special Offers
        </h4>
        <OffersEditor
          offers={program.offers || []}
          onChange={(offers) => onChange({ offers })}
          programId={programId || program.slug || 'new'}
        />
      </div>

      {/* SEO */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-6">
        <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">
          SEO Settings
        </h4>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Meta Title
            </label>
            <input
              type="text"
              name="metaTitle"
              value={program.metaTitle || ""}
              onChange={handleChange}
              placeholder="Leave empty to use program name"
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Meta Description
            </label>
            <textarea
              name="metaDescription"
              value={program.metaDescription || ""}
              onChange={handleChange}
              rows={2}
              placeholder="Brief description for search engines"
              className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                       bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-brand-primary focus:border-transparent resize-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
