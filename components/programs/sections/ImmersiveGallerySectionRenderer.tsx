import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { ImmersiveGallerySection } from "../../../types/program";
import MotionInView from '../../MotionInView';

interface ImmersiveGallerySectionRendererProps {
  section: ImmersiveGallerySection;
}

export default function ImmersiveGallerySectionRenderer({
  section,
}: ImmersiveGallerySectionRendererProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);
  const goToPrevious = () => {
    if (lightboxIndex !== null) {
      setLightboxIndex(lightboxIndex === 0 ? section.images.length - 1 : lightboxIndex - 1);
    }
  };
  const goToNext = () => {
    if (lightboxIndex !== null) {
      setLightboxIndex(lightboxIndex === section.images.length - 1 ? 0 : lightboxIndex + 1);
    }
  };

  if (section.style === "editorial") {
    return <EditorialGallery section={section} onImageClick={openLightbox} />;
  }

  if (section.style === "mosaic") {
    return <MosaicGallery section={section} onImageClick={openLightbox} />;
  }

  // Default: Magazine style
  return (
    <>
      <section className="py-24 md:py-32 bg-slate-950 overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          {/* Header */}
          {(section.heading || section.subheading) && (
            <MotionInView
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="text-center mb-16"
            >
              {section.heading && (
                <h2
                  className="text-4xl md:text-5xl lg:text-6xl font-serif text-white mb-4"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  {section.heading}
                </h2>
              )}
              {section.subheading && (
                <p className="text-lg text-white/60 max-w-2xl mx-auto">
                  {section.subheading}
                </p>
              )}
            </MotionInView>
          )}

          {/* Magazine Grid Layout */}
          <div className="grid grid-cols-12 gap-4 md:gap-6">
            {section.images.map((image, idx) => {
              // Calculate grid span based on size
              const colSpan = image.span || (image.size === "large" ? 8 : image.size === "medium" ? 6 : 4);
              const rowSpan = image.size === "large" ? 2 : 1;

              return (
                <MotionInView
                  key={idx}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: idx * 0.1 }}
                  className={`col-span-12 md:col-span-${colSpan} group cursor-pointer`}
                  style={{
                    gridColumn: `span ${Math.min(colSpan, 12)}`,
                    gridRow: rowSpan > 1 ? `span ${rowSpan}` : undefined,
                  }}
                  onClick={() => openLightbox(idx)}
                >
                  <div className="relative h-full min-h-[250px] md:min-h-[300px] rounded-2xl overflow-hidden">
                    <img
                      src={image.url}
                      alt={image.caption || `Gallery image ${idx + 1}`}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-300" />

                    {/* Hover Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                        <ZoomIn className="w-6 h-6 text-white" />
                      </div>
                    </div>

                    {/* Caption */}
                    {image.caption && (
                      <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
                        <p className="text-white text-sm md:text-base font-light">
                          {image.caption}
                        </p>
                      </div>
                    )}
                  </div>
                </MotionInView>
              );
            })}
          </div>
        </div>
      </section>

      {/* Lightbox */}
      <Lightbox
        images={section.images}
        index={lightboxIndex}
        onClose={closeLightbox}
        onPrev={goToPrevious}
        onNext={goToNext}
      />
    </>
  );
}

// Editorial Gallery Style
function EditorialGallery({
  section,
  onImageClick,
}: {
  section: ImmersiveGallerySection;
  onImageClick: (idx: number) => void;
}) {
  return (
    <section className="bg-white">
      {/* Header */}
      {section.heading && (
        <div className="py-20 px-6 md:px-12 text-center">
          <MotionInView
            as="h2"
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-4xl md:text-5xl lg:text-6xl font-serif text-gray-900"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            {section.heading}
          </MotionInView>
        </div>
      )}

      {/* Full-bleed alternating images */}
      {section.images.map((image, idx) => (
        <MotionInView
          key={idx}
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ margin: "-100px" }}
          transition={{ duration: 0.8 }}
          className={`relative ${idx % 2 === 0 ? "" : "bg-slate-100"}`}
          onClick={() => onImageClick(idx)}
        >
          <div
            className={`max-w-7xl mx-auto ${
              image.size === "large"
                ? "px-0"
                : "px-6 md:px-12 lg:px-24 py-12"
            }`}
          >
            <div
              className={`relative overflow-hidden cursor-pointer group ${
                image.size === "large"
                  ? "aspect-[21/9]"
                  : image.size === "medium"
                  ? "aspect-[16/9] rounded-xl"
                  : "aspect-[4/3] rounded-xl"
              }`}
            >
              <img
                src={image.url}
                alt={image.caption || `Gallery image ${idx + 1}`}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-102"
              />

              {image.caption && (
                <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8 bg-gradient-to-t from-black/70 to-transparent">
                  <p
                    className="text-white text-lg md:text-xl font-serif"
                    style={{ fontFamily: "'Playfair Display', serif" }}
                  >
                    {image.caption}
                  </p>
                </div>
              )}
            </div>
          </div>
        </MotionInView>
      ))}
    </section>
  );
}

// Mosaic Gallery Style
function MosaicGallery({
  section,
  onImageClick,
}: {
  section: ImmersiveGallerySection;
  onImageClick: (idx: number) => void;
}) {
  return (
    <section className="py-24 md:py-32 bg-gradient-to-b from-emerald-50 to-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        {/* Header */}
        {section.heading && (
          <MotionInView
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            className="text-center mb-16"
          >
            <h2
              className="text-4xl md:text-5xl font-serif text-gray-900"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {section.heading}
            </h2>
          </MotionInView>
        )}

        {/* Masonry-like Grid */}
        <div className="columns-1 md:columns-2 lg:columns-3 gap-4 md:gap-6">
          {section.images.map((image, idx) => (
            <MotionInView
              key={idx}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.05 }}
              className="break-inside-avoid mb-4 md:mb-6"
            >
              <div
                className="relative rounded-2xl overflow-hidden cursor-pointer group"
                onClick={() => onImageClick(idx)}
              >
                <img
                  src={image.url}
                  alt={image.caption || `Gallery image ${idx + 1}`}
                  className="w-full h-auto transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-300" />

                {image.caption && (
                  <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <p className="text-white text-sm">{image.caption}</p>
                  </div>
                )}
              </div>
            </MotionInView>
          ))}
        </div>
      </div>
    </section>
  );
}

// Lightbox Component
function Lightbox({
  images,
  index,
  onClose,
  onPrev,
  onNext,
}: {
  images: { url: string; caption?: string }[];
  index: number | null;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <AnimatePresence>
      {index !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm"
          onClick={onClose}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-3 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all z-10"
          >
            <X className="w-6 h-6" />
          </button>

          {/* Navigation */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPrev();
            }}
            className="absolute left-6 p-4 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all"
          >
            <ChevronLeft className="w-8 h-8" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onNext();
            }}
            className="absolute right-6 p-4 text-white/70 hover:text-white hover:bg-white/10 rounded-full transition-all"
          >
            <ChevronRight className="w-8 h-8" />
          </button>

          {/* Image */}
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.3 }}
            className="max-w-6xl max-h-[85vh] px-20"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={images[index].url}
              alt={images[index].caption || `Image ${index + 1}`}
              className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl"
            />
            {images[index].caption && (
              <p className="text-white/80 text-center mt-6 text-lg">
                {images[index].caption}
              </p>
            )}
          </motion.div>

          {/* Counter */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/50 text-sm font-medium">
            {index + 1} / {images.length}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
