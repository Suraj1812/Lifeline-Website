import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { ImageGallerySection } from "../../../types/program";
import { AnimatedSection } from "../../AnimatedText";
import MotionInView from '../../MotionInView';

interface GallerySectionRendererProps {
  section: ImageGallerySection;
}

export default function GallerySectionRenderer({
  section,
}: GallerySectionRendererProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);

  const goToPrevious = () => {
    if (lightboxIndex !== null) {
      setLightboxIndex(
        lightboxIndex === 0 ? section.images.length - 1 : lightboxIndex - 1
      );
    }
  };

  const goToNext = () => {
    if (lightboxIndex !== null) {
      setLightboxIndex(
        lightboxIndex === section.images.length - 1 ? 0 : lightboxIndex + 1
      );
    }
  };

  return (
    <section className="py-16 md:py-20 px-4 bg-brand-bg dark:bg-dark-bg">
      <div className="max-w-6xl mx-auto">
        {section.heading && (
          <AnimatedSection className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text">
              {section.heading}
            </h2>
          </AnimatedSection>
        )}

        {section.layout === "grid" ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {section.images.map((image, idx) => (
              <MotionInView
                key={idx}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: idx * 0.05, duration: 0.5 }}
                className="relative aspect-square rounded-xl overflow-hidden cursor-pointer group"
                onClick={() => openLightbox(idx)}
              >
                <img
                  src={image.url}
                  alt={image.caption || `Gallery image ${idx + 1}`}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-300" />
                {image.caption && (
                  <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <p className="text-white text-sm">{image.caption}</p>
                  </div>
                )}
              </MotionInView>
            ))}
          </div>
        ) : (
          // Carousel layout
          <div className="relative">
            <div className="flex overflow-x-auto gap-4 pb-4 snap-x snap-mandatory scrollbar-hide">
              {section.images.map((image, idx) => (
                <MotionInView
                  key={idx}
                  initial={{ opacity: 0, x: 50 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1, duration: 0.5 }}
                  className="flex-shrink-0 w-80 aspect-[4/3] rounded-xl overflow-hidden cursor-pointer group snap-center"
                  onClick={() => openLightbox(idx)}
                >
                  <img
                    src={image.url}
                    alt={image.caption || `Gallery image ${idx + 1}`}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                </MotionInView>
              ))}
            </div>
          </div>
        )}

        {/* Lightbox */}
        <AnimatePresence>
          {lightboxIndex !== null && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
              onClick={closeLightbox}
            >
              {/* Close button */}
              <button
                onClick={closeLightbox}
                className="absolute top-4 right-4 p-2 text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>

              {/* Navigation buttons */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goToPrevious();
                }}
                className="absolute left-4 p-2 text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <ChevronLeft className="w-8 h-8" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goToNext();
                }}
                className="absolute right-4 p-2 text-white hover:bg-white/10 rounded-full transition-colors"
              >
                <ChevronRight className="w-8 h-8" />
              </button>

              {/* Image */}
              <motion.div
                key={lightboxIndex}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="max-w-5xl max-h-[80vh]"
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={section.images[lightboxIndex].url}
                  alt={
                    section.images[lightboxIndex].caption ||
                    `Gallery image ${lightboxIndex + 1}`
                  }
                  className="max-w-full max-h-[80vh] object-contain rounded-lg"
                />
                {section.images[lightboxIndex].caption && (
                  <p className="text-white text-center mt-4">
                    {section.images[lightboxIndex].caption}
                  </p>
                )}
              </motion.div>

              {/* Image counter */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/70 text-sm">
                {lightboxIndex + 1} / {section.images.length}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
