import React from "react";
import { Plus, Trash2, Image as ImageIcon } from "lucide-react";
import { ImmersiveGallerySection, ImmersiveGalleryImage } from "../../../../types/program";
import SingleImageUpload from "../../SingleImageUpload";

interface ImmersiveGalleryEditorProps {
  section: ImmersiveGallerySection;
  onChange: (updates: Partial<ImmersiveGallerySection>) => void;
  programId?: string;
}

export default function ImmersiveGalleryEditor({ section, onChange, programId }: ImmersiveGalleryEditorProps) {
  const addImage = () => {
    const newImage: ImmersiveGalleryImage = {
      url: "",
      size: "medium",
    };
    onChange({ images: [...section.images, newImage] });
  };

  const updateImage = (index: number, updates: Partial<ImmersiveGalleryImage>) => {
    const newImages = section.images.map((img, i) =>
      i === index ? { ...img, ...updates } : img
    );
    onChange({ images: newImages });
  };

  const removeImage = (index: number) => {
    onChange({ images: section.images.filter((_, i) => i !== index) });
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          Immersive Gallery
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Create a magazine-style image gallery with different layouts.
        </p>
      </div>

      {/* Section Settings */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Heading (optional)
          </label>
          <input
            type="text"
            value={section.heading || ""}
            onChange={(e) => onChange({ heading: e.target.value || undefined })}
            placeholder="Gallery"
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Style
          </label>
          <select
            value={section.style}
            onChange={(e) => onChange({ style: e.target.value as "magazine" | "mosaic" | "editorial" })}
            className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                     bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
          >
            <option value="magazine">Magazine (Grid with varied sizes)</option>
            <option value="mosaic">Mosaic (Masonry layout)</option>
            <option value="editorial">Editorial (Full-width alternating)</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Subheading (optional)
        </label>
        <input
          type="text"
          value={section.subheading || ""}
          onChange={(e) => onChange({ subheading: e.target.value || undefined })}
          placeholder="Explore our facilities..."
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
        />
      </div>

      {/* Images */}
      <div className="border-t border-gray-200 dark:border-dark-border pt-4">
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
            Images ({section.images.length})
          </label>
          <button
            onClick={addImage}
            className="flex items-center gap-1 px-3 py-1.5 text-sm bg-brand-primary text-white
                     rounded-lg hover:bg-brand-primaryDark transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Image
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {section.images.map((image, index) => (
            <div
              key={index}
              className="border border-gray-200 dark:border-dark-border rounded-lg p-3"
            >
              {/* Image Upload/Preview */}
              <div className="mb-3">
                {image.url ? (
                  <div className="relative group aspect-video bg-gray-100 dark:bg-dark-bgTertiary rounded-lg overflow-hidden">
                    <img
                      src={image.url}
                      alt={image.caption || `Image ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateImage(index, { url: "" })}
                        className="px-3 py-1.5 bg-red-500 text-white rounded-lg text-sm hover:bg-red-600 transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <SingleImageUpload
                    value={image.url || undefined}
                    onChange={(url) => updateImage(index, { url: url || "" })}
                    folder={`programs/${programId || 'new'}/sections/immersive-gallery`}
                    placeholder="Upload image"
                    aspectRatio="video"
                    showUrlInput={true}
                  />
                )}
              </div>

              {/* Image Fields */}
              <div className="space-y-2">
                {!image.url && (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Or paste Image URL
                    </label>
                    <input
                      type="text"
                      value={image.url}
                      onChange={(e) => updateImage(index, { url: e.target.value })}
                      placeholder="https://example.com/image.jpg"
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Size
                    </label>
                    <select
                      value={image.size}
                      onChange={(e) => updateImage(index, { size: e.target.value as "large" | "medium" | "small" })}
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                    >
                      <option value="large">Large</option>
                      <option value="medium">Medium</option>
                      <option value="small">Small</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                      Grid Span
                    </label>
                    <select
                      value={image.span || 6}
                      onChange={(e) => updateImage(index, { span: parseInt(e.target.value) })}
                      className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                               bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                    >
                      <option value={4}>4 columns</option>
                      <option value={6}>6 columns</option>
                      <option value={8}>8 columns</option>
                      <option value={12}>Full width</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">
                    Caption (optional)
                  </label>
                  <input
                    type="text"
                    value={image.caption || ""}
                    onChange={(e) => updateImage(index, { caption: e.target.value || undefined })}
                    placeholder="Image caption"
                    className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-dark-border rounded
                             bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Delete Button */}
              <button
                onClick={() => removeImage(index)}
                className="mt-2 w-full flex items-center justify-center gap-1 p-2 text-red-500
                         hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg text-sm"
              >
                <Trash2 className="w-4 h-4" />
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
