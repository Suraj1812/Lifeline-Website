import React, { useRef, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import MotionInView from './MotionInView';
import { Star, ArrowRight, ArrowLeft, Check, X } from 'lucide-react';
import { TESTIMONIALS } from '../constants';
import { AnimatedText, premiumEase } from './AnimatedText';
import { trackTestimonialScroll, trackTestimonialVideoClick } from '@/services/analytics';
import { useTestimonials } from '@/contexts/SiteContentContext';
import { seededShuffle } from '@/utils/shuffle';
import { takeOverPlayClick, videoTilePicture } from '@/utils/youtube';
import { safeRating } from '@/utils/stories';
import VideoPopup, { type PopupVideo } from '@/components/VideoPopup';
import StoryVideoTile from '@/components/StoryVideoTile';

const COMMITMENTS = [
   { positive: true, text: "Support natural healing through lifestyle change" },
   { positive: true, text: "Help manage stress, fatigue, digestion, and balance" },
   { positive: false, text: "Are not medical cures for chronic disease" },
   { positive: false, text: "Do not replace medical treatment for diagnosed conditions" },
];

const Testimonials: React.FC = () => {
   const scrollRef = useRef<HTMLDivElement>(null);
   const { pathname } = useLocation();
   const [video, setVideo] = useState<PopupVideo | null>(null);

   // Use dynamic content from Firestore with fallback to constants
   const { testimonials: dynamicTestimonials, loading } = useTestimonials();

   const testimonials = useMemo(() => {
      const base = (dynamicTestimonials && dynamicTestimonials.length > 0)
         ? dynamicTestimonials.filter(t => t.isActive)
         : TESTIMONIALS;
      return seededShuffle(base, pathname);
   }, [dynamicTestimonials, pathname]);

   const scroll = (direction: 'left' | 'right') => {
      if (scrollRef.current) {
         trackTestimonialScroll(direction);
         // One story at a time, whatever its width on this screen.
         const story = scrollRef.current.querySelector<HTMLElement>('.story');
         const scrollAmount = (story?.offsetWidth ?? 420) + 24;
         scrollRef.current.scrollBy({
            left: direction === 'left' ? -scrollAmount : scrollAmount,
            behavior: 'smooth'
         });
      }
   };

   return (
      <section id="testimonials" className="stories">
         {/* Header */}
         <div className="stories-head">
            <div>
               <p className="kicker">Real Transformations</p>
               <h2 className="display"><AnimatedText text="Real Stories, Real People" delay={0.1} /></h2>
               <MotionInView
                  as="p"
                  className="lede"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3, duration: 0.9, ease: premiumEase }}
               >
                  See how our participants have achieved lasting results through Lifeline programs.
               </MotionInView>
            </div>
            <div className="stories-turn">
               <button type="button" aria-label="Previous stories" onClick={() => scroll('left')}><ArrowLeft size={24} /></button>
               <button type="button" aria-label="Next stories" onClick={() => scroll('right')}><ArrowRight size={24} /></button>
            </div>
         </div>

         {/* Stories: one wide page each */}
         <div ref={scrollRef} className="stories-rail hide-scrollbar" tabIndex={0} aria-label="Real Stories, Real People">
            {testimonials.map((t) => {
               const who = (
                  <div className="story-who">
                     <img src={t.image} alt={t.name} loading="lazy" />
                     <div>
                        <h4>{t.name}</h4>
                        {t.location && <p>{t.location}</p>}
                     </div>
                     <span className="story-stars">
                        {[...Array(safeRating(t.rating))].map((_, i) => <Star key={i} size={14} fill="currentColor" aria-hidden="true" />)}
                     </span>
                  </div>
               );
               return (
               <article key={t.id} className="story">
                  {/* A story with a video leads with it */}
                  {t.videoUrl ? (
                     <StoryVideoTile
                        videoUrl={t.videoUrl}
                        picture={videoTilePicture(t.videoUrl, t.image)}
                        name={t.name}
                        onClick={(event) => {
                           trackTestimonialVideoClick(t.name, t.videoUrl!);
                           const id = takeOverPlayClick(event, t.videoUrl);
                           if (id) setVideo({ id, title: t.name, subtitle: t.program });
                        }}
                        className="story-video"
                     />
                  ) : (
                     <img src={t.image} alt="" aria-hidden="true" loading="lazy" className="story-photo" />
                  )}

                  <div className="story-words">
                     <p className="story-quote" data-long={t.text.length > 170 || undefined}>"{t.text}"</p>
                     {who}
                     <dl>
                        <div><dt>Program</dt><dd>{t.program}</dd></div>
                        <div><dt>Outcome</dt><dd>{t.outcome}</dd></div>
                        <div><dt>Duration</dt><dd>{t.duration}</dd></div>
                     </dl>
                  </div>
               </article>
               );
            })}

            <Link to="/programs" className="story story--start on-dark">
               <h3 className="display display--mid">Start Your Journey</h3>
               <p className="lede">Join thousands transforming their lives</p>
               <span className="btn btn--light">Get Started <ArrowRight size={20} aria-hidden="true" /></span>
            </Link>
         </div>

         {/* Outcomes Guardrails */}
         <div className="honest">
            <div>
               <h3>Our Commitment to Honesty</h3>
               <p>We believe in transparency and responsible wellness</p>
            </div>
            <ul>
               {COMMITMENTS.map((item) => (
                  <li key={item.text} data-yes={item.positive}>
                     {item.positive ? <Check size={20} aria-hidden="true" /> : <X size={20} aria-hidden="true" />}
                     {item.text}
                  </li>
               ))}
            </ul>
            <p className="honest-note">
               Our language is clear: supports, helps, improves balance, builds resilience. Always lifestyle-first.
            </p>
         </div>

         <VideoPopup
            videoId={video?.id ?? null}
            onClose={() => setVideo(null)}
            title={video?.title}
            subtitle={video?.subtitle}
         />
      </section>
   );
};

export default Testimonials;