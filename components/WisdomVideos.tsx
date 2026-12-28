import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import SwipeDots from '@/components/common/SwipeDots';
import MotionInView from './MotionInView';
import { Play, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatedText, premiumEase } from './AnimatedText';
import { useWisdomVideos } from '@/contexts/SiteContentContext';

interface Video {
    id: number | string;
    title: string;
    videoUrl: string;
    category: string;
    thumbnail: string;
}

// Static fallback videos
const STATIC_VIDEOS: Video[] = [
    {
        id: 1,
        title: "Post Meal Walk",
        videoUrl: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Fpost%20meal%20walk%20wisdom%201.mp4?alt=media&token=bd7472f1-682b-4d65-96c6-a169e4db9aaf",
        category: "Lifestyle",
        thumbnail: "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?w=400&h=700&fit=crop&q=80",
    },
    {
        id: 2,
        title: "Community Keeps You Consistent",
        videoUrl: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2FCommunity%20Keeps%20you%20consistent%20wisdom2.mp4?alt=media&token=434831fa-3dcf-4f79-8fc0-2d3cd9516a52",
        category: "Community",
        thumbnail: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400&h=700&fit=crop&q=80",
    },
    {
        id: 3,
        title: "Mood Before Food",
        videoUrl: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Fmood%20before%20food%20wisdom3.mp4?alt=media&token=1ea503ff-dc90-4192-ab83-340ab9b59975",
        category: "Mindfulness",
        thumbnail: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400&h=700&fit=crop&q=80",
    },
    {
        id: 4,
        title: "Hydration Reset",
        videoUrl: "https://firebasestorage.googleapis.com/v0/b/covid19-coupon-game.appspot.com/o/lwi%2Fhydration%20reset%20wisdom%204.mp4?alt=media&token=f74b7ba0-a60e-4007-a2a1-e950a66fddf3",
        category: "Nutrition",
        thumbnail: "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&h=700&fit=crop&q=80",
    },
];

const WisdomVideos: React.FC = () => {
    // Use dynamic content from Firestore with fallback to static videos
    const { videos: dynamicVideos, loading } = useWisdomVideos();

    const videos: Video[] = useMemo(() => {
        if (dynamicVideos && dynamicVideos.length > 0) {
            return dynamicVideos
                .filter(v => v.isActive)
                .map(v => ({
                    id: v.id,
                    title: v.title,
                    videoUrl: v.videoUrl,
                    category: v.category,
                    thumbnail: v.thumbnail,
                }));
        }
        return STATIC_VIDEOS;
    }, [dynamicVideos]);

    const [selectedVideoIndex, setSelectedVideoIndex] = useState<number | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const modalVideoRef = useRef<HTMLVideoElement | null>(null);

    // Handle keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!isModalOpen) return;

            if (e.key === 'Escape') {
                closeModal();
            } else if (e.key === 'ArrowLeft') {
                goToPrevious();
            } else if (e.key === 'ArrowRight') {
                goToNext();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isModalOpen, selectedVideoIndex]);

    // Prevent body scroll when modal is open
    useEffect(() => {
        if (isModalOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isModalOpen]);

    const openModal = (index: number) => {
        setSelectedVideoIndex(index);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (modalVideoRef.current) {
            modalVideoRef.current.pause();
        }
        setIsModalOpen(false);
        setSelectedVideoIndex(null);
    };

    const goToNext = useCallback(() => {
        if (selectedVideoIndex !== null) {
            const nextIndex = (selectedVideoIndex + 1) % videos.length;
            setSelectedVideoIndex(nextIndex);
        }
    }, [selectedVideoIndex, videos.length]);

    const goToPrevious = useCallback(() => {
        if (selectedVideoIndex !== null) {
            const prevIndex = (selectedVideoIndex - 1 + videos.length) % videos.length;
            setSelectedVideoIndex(prevIndex);
        }
    }, [selectedVideoIndex, videos.length]);

    // Touch swipe handling
    const touchStartX = useRef<number>(0);
    const touchEndX = useRef<number>(0);

    const handleTouchStart = (e: React.TouchEvent) => {
        touchStartX.current = e.touches[0].clientX;
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        touchEndX.current = e.touches[0].clientX;
    };

    const handleTouchEnd = () => {
        const swipeThreshold = 50;
        const diff = touchStartX.current - touchEndX.current;

        if (Math.abs(diff) > swipeThreshold) {
            if (diff > 0) {
                goToNext();
            } else {
                goToPrevious();
            }
        }
    };

    const selectedVideo = selectedVideoIndex !== null ? videos[selectedVideoIndex] : null;

    return (
        <>
            <section className="films">
                <div className="films-head">
                    <p className="kicker">Learn & Grow</p>
                    <h2 className="display"><AnimatedText text="Wellness Tips with Ramon" /></h2>
                </div>

                <div className="films-strip">
                    {videos.map((video, idx) => (
                        <MotionInView
                            key={video.id}
                                initial={{ opacity: 0 }}
                                whileInView={{ opacity: 1 }}
                                transition={{ delay: idx * 0.08, duration: 1, ease: premiumEase }}
                                className="film"
                                onClick={() => openModal(idx)}
                            >
                                <div className="film-frame">
                                    <img src={video.thumbnail} alt={video.title} loading="lazy" />
                                    <button type="button" className="film-play" aria-label={`Play video: ${video.title}`}>
                                        <Play size={22} fill="currentColor" aria-hidden="true" />
                                    </button>
                                </div>
                                <h3>{video.title}</h3>
                                <p>{video.category}</p>
                            </MotionInView>
                    ))}
                </div>
                <SwipeDots />
            </section>

            {/* Fullscreen Modal */}
            <AnimatePresence>
                {isModalOpen && selectedVideo && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="fixed inset-0 z-[9999] bg-black flex items-center justify-center"
                        onClick={closeModal}
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                    >
                        {/* Close Button */}
                        <button
                            onClick={closeModal}
                            className="absolute top-4 right-4 md:top-6 md:right-6 z-50 w-10 h-10 md:w-12 md:h-12 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center transition-all"
                            aria-label="Close video"
                        >
                            <X size={24} className="text-white" />
                        </button>

                        {/* Video Title */}
                        <div className="absolute top-4 left-4 md:top-6 md:left-6 z-50">
                            <span className="bg-brand-accent text-brand-text px-3 py-1 rounded-full text-xs font-bold">
                                {selectedVideo.category}
                            </span>
                            <h3 className="text-white font-semibold mt-2 text-lg md:text-xl">
                                {selectedVideo.title}
                            </h3>
                        </div>

                        {/* Navigation Arrows - Desktop */}
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                goToPrevious();
                            }}
                            className="hidden md:flex absolute left-4 md:left-6 top-1/2 -translate-y-1/2 z-50 w-12 h-12 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full items-center justify-center transition-all"
                            aria-label="Previous video"
                        >
                            <ChevronLeft size={28} className="text-white" />
                        </button>

                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                goToNext();
                            }}
                            className="hidden md:flex absolute right-4 md:right-6 top-1/2 -translate-y-1/2 z-50 w-12 h-12 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full items-center justify-center transition-all"
                            aria-label="Next video"
                        >
                            <ChevronRight size={28} className="text-white" />
                        </button>

                        {/* Video Container */}
                        <motion.div
                            key={selectedVideo.id}
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            transition={{ duration: 0.3 }}
                            className="relative w-full h-full flex items-center justify-center p-4 md:p-16"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <video
                                ref={modalVideoRef}
                                key={selectedVideo.videoUrl}
                                src={selectedVideo.videoUrl}
                                className="max-w-full max-h-full w-auto h-auto rounded-lg md:rounded-2xl shadow-2xl"
                                style={{ maxHeight: 'calc(100vh - 120px)', maxWidth: 'calc(100vw - 32px)' }}
                                controls
                                autoPlay
                                playsInline
                                controlsList="nodownload"
                            />
                        </motion.div>

                        {/* Video Counter */}
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2">
                            {videos.map((_, idx) => (
                                <button
                                    key={idx}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedVideoIndex(idx);
                                    }}
                                    className={`w-2 h-2 md:w-2.5 md:h-2.5 rounded-full transition-all ${idx === selectedVideoIndex
                                        ? 'bg-brand-accent w-6 md:w-8'
                                        : 'bg-white/40 hover:bg-white/60'
                                        }`}
                                    aria-label={`Go to video ${idx + 1}`}
                                />
                            ))}
                        </div>

                        {/* Swipe Hint - Mobile */}
                        <div className="md:hidden absolute bottom-12 left-1/2 -translate-x-1/2 z-50 text-white/50 text-xs flex items-center gap-2">
                            <ChevronLeft size={14} />
                            Swipe to navigate
                            <ChevronRight size={14} />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};

export default WisdomVideos;
