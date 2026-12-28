import React from "react";
import { Plus, Trash2, Image as ImageIcon, Upload } from "lucide-react";
import { ImageGallerySection, GalleryImage } from "../../../../types/program";
import SingleImageUpload from "../../SingleImageUpload";

interface GalleryEditorProps {
  section: ImageGallerySection;
  onChange: (updates: Partial<ImageGallerySection>) => void;
  programId?: string;
}

export default function GalleryEditor({ section, onChange, programId }: GalleryEditorProps) {
  const addImage = () => {
    const newImage: GalleryImage = {
      url: "",
      caption: "",
    };
    onChange({ images: [...section.images, newImage] });
  };

  const updateImage = (index: number, updates: Partial<GalleryImage>) => {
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
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Image Gallery Section
        </h3>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Display a collection of images in grid or carousel format.
        </p>
      </div>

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
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Layout
        </label>
        <select
          value={section.layout}
          onChange={(e) => onChange({ layout: e.target.value as "grid" | "carousel" })}
          className="w-full px-3 py-2 border border-gray-300 dark:border-dark-border rounded-lg
                   bg-white dark:bg-dark-bgTertiary text-gray-900 dark:text-white
                   focus:ring-2 focus:ring-brand-primary focus:border-transparent"
        >
          <option value="grid">Grid</option>
          <option value="carousel">Carousel</option>
        </select>
      </div>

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

        <div className="space-y-3">
          {section.images.map((image, index) => (
            <div
              key={index}
              className="flex gap-3 p-3 border border-gray-200 dark:border-dark-border rounded-lg"
            >
              {/* Image Upload/Preview */}
              <div className="w-24 flex-shrink-0">
                {image.url ? (
                  <div className="relative group">
                    <div className="w-24 h-24 bg-gray-100 dark:bg-dark-bgTertiary rounded-lg overflow-hidden">
                      <img
                        src={image.url}
                        alt={image.caption || `Image ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg">
                      <button
                        type="button"
                        onClick={() => updateImage(index, { url: "" })}
                        className="p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <SingleImageUpload
                    value={image.url || undefined}
                    onChange={(url) => updateImage(index, { url: url || "" })}
                    folder={`programs/${programId || 'new'}/sections/gallery`}
                    placeholder="Upload"
                    aspectRatio="square"
                    showUrlInput={false}
                  />
                )}
              </div>

              {/* Image Fields */}
              <div className="flex-1 space-y-2">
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
                className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg self-start"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
