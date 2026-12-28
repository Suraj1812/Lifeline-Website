import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Plus, Send, Loader2, ArrowRight } from 'lucide-react';
import { FAQS } from '../constants';
import { AnimatedText, premiumEase } from './AnimatedText';
import { trackHomepageFaqExpanded } from '@/services/analytics';
import {
   CHATBOT_API_URL,
   SUPABASE_ANON_KEY,
   ChatbotApiResponse,
   ChatbotReply,
   WEBSITE_CONTEXT,
   parseRecommendation,
   PROGRAM_INFO,
   ProgramRecommendation,
} from './chatbot/types';
import { useFAQs } from '@/contexts/SiteContentContext';
import FAQSchema from '@/components/seo/FAQSchema';

const FAQ: React.FC = () => {
   const [openIndex, setOpenIndex] = useState<number | null>(0);

   // Use dynamic content from Firestore with fallback to constants
   const { faqs: dynamicFAQs, loading } = useFAQs();

   const faqs = useMemo(() => {
      if (dynamicFAQs && dynamicFAQs.length > 0) {
         return dynamicFAQs.filter(f => f.isActive);
      }
      return FAQS;
   }, [dynamicFAQs]);

   // Ask Welly state
   const [wellyQuestion, setWellyQuestion] = useState('');
   const [wellyResponse, setWellyResponse] = useState('');
   const [wellyRecommendation, setWellyRecommendation] = useState<ProgramRecommendation | null>(null);
   const [wellyLoading, setWellyLoading] = useState(false);
   const [wellyError, setWellyError] = useState<string | null>(null);
   const [hasAskedWelly, setHasAskedWelly] = useState(false);

   // Format inline text with bold markdown support
   const formatInlineText = (text: string): React.ReactNode => {
      const parts = text.split(/(\*\*[^*]+\*\*)/g);
      return parts.map((part, i) => {
         if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
         }
         return part;
      });
   };

   // Format response text
   const formatWellyResponse = (text: string) => {
      const lines = text.split('\n');
      return lines.map((line, idx) => {
         const bulletMatch = line.match(/^[•\-\*]\s*(.+)/);
         if (bulletMatch) {
            return (
               <div key={idx} className="flex items-start gap-2 ml-2 my-1">
                  <span className="text-brand-primary mt-0.5">•</span>
                  <span>{formatInlineText(bulletMatch[1])}</span>
               </div>
            );
         }
         return line ? <p key={idx} className={idx > 0 ? 'mt-2' : ''}>{formatInlineText(line)}</p> : null;
      });
   };

   // Handle Ask Welly submission
   const handleAskWelly = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!wellyQuestion.trim() || wellyLoading) return;

      setWellyLoading(true);
      setWellyError(null);
      setHasAskedWelly(true);

      try {
         // Prepend website context to guide AI response
         const contextualQuestion = WEBSITE_CONTEXT + wellyQuestion.trim();

         const res = await fetch(CHATBOT_API_URL, {
            method: 'POST',
            headers: {
               'Content-Type': 'application/json',
               'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
               'apikey': SUPABASE_ANON_KEY,
            },
            body: JSON.stringify({
               user_question: contextualQuestion,
               history: [],
            }),
         });

         if (!res.ok) throw new Error(`API error: ${res.status}`);

         const data: ChatbotApiResponse = await res.json();
         let parsedReply: ChatbotReply;
         try {
            parsedReply = JSON.parse(data.reply);
         } catch {
            parsedReply = { text: data.reply };
         }

         // Parse recommendation from response
         const { cleanText, recommendation } = parseRecommendation(parsedReply.text);
         setWellyResponse(cleanText);
         setWellyRecommendation(recommendation);
         setWellyQuestion('');
      } catch (err) {
         console.error('Ask Welly error:', err);
         setWellyError('Something went wrong. Please try again.');
         setWellyResponse('');
         setWellyRecommendation(null);
      } finally {
         setWellyLoading(false);
      }
   };

   return (
      <section className="asked">
         {/* Left side: header, picture and contact */}
         <div className="asked-side">
            <p className="kicker">Got Questions?</p>
            {/* Search engines are told the questions this page shows, word for word. */}
            {!loading && <FAQSchema faqs={faqs.map(({ question, answer }) => ({ question, answer }))} />}
            <h2 className="display display--mid"><AnimatedText text="Frequently Asked Questions" delay={0.1} /></h2>
            <p className="lede">Everything you need to know about our wellness programs and how they work.</p>
            <figure>
               <img
                  src="/photos/stretching.webp"
                  alt="Wellness Support"
                  loading="lazy"
               />
               <figcaption>
                  <p>"We're here to guide you at every step of your wellness journey."</p>
                  <p>— The Lifeline Team</p>
               </figcaption>
            </figure>
            <p className="asked-contact">
               Still have questions?
               <a href="#contact" className="more">Contact Our Team <span aria-hidden="true">→</span></a>
            </p>
         </div>

         {/* Right side: the questions */}
         <div className="asked-list">
            {faqs.map((faq, idx) => {
               const isOpen = openIndex === idx;
               return (
                  <div key={idx} className="ask" data-open={isOpen}>
                     <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => {
                           setOpenIndex(isOpen ? null : idx);
                           // Fire on expand only — collapses are noisy.
                           if (!isOpen) trackHomepageFaqExpanded(idx, faq.question);
                        }}
                     >
                        <span>{faq.question}</span>
                        <Plus size={24} aria-hidden="true" />
                     </button>
                     <AnimatePresence initial={false}>
                        {isOpen && (
                           <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.5, ease: premiumEase }}
                              className="overflow-hidden"
                           >
                              <p className="ask-answer">{faq.answer}</p>
                           </motion.div>
                        )}
                     </AnimatePresence>
                  </div>
               );
            })}

            {/* Ask Welly */}
            <div className="welly">
               <p className="welly-title"><span aria-hidden="true">W</span><strong>Ask Welly Anything</strong> <em>AI</em></p>
               <p>Get instant answers to your questions</p>

               <form onSubmit={handleAskWelly}>
                  <input
                     type="text"
                     value={wellyQuestion}
                     onChange={(e) => setWellyQuestion(e.target.value)}
                     placeholder="Type your question here..."
                     aria-label="Ask Welly Anything"
                     disabled={wellyLoading}
                  />
                  <button type="submit" disabled={!wellyQuestion.trim() || wellyLoading} aria-label="Send">
                     {wellyLoading ? <Loader2 size={22} className="animate-spin" /> : <Send size={22} />}
                  </button>
               </form>

               {/* Response */}
               <AnimatePresence>
                  {hasAskedWelly && (
                     <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="overflow-hidden"
                        aria-live="polite"
                     >
                        <div className="welly-answer">
                           {wellyLoading ? (
                              <p>Welly is thinking...</p>
                           ) : wellyError ? (
                              <p className="welly-error">{wellyError}</p>
                           ) : wellyResponse ? (
                              <>
                                 {formatWellyResponse(wellyResponse)}
                                 {/* Program CTA */}
                                 {wellyRecommendation && PROGRAM_INFO[wellyRecommendation.slug] && (
                                    <Link to={`/programs/${wellyRecommendation.slug}/enroll`} className="btn">
                                       <span>
                                          Explore {wellyRecommendation.name}
                                          <small>{PROGRAM_INFO[wellyRecommendation.slug].tagline}</small>
                                       </span>
                                       <ArrowRight size={20} aria-hidden="true" />
                                    </Link>
                                 )}
                              </>
                           ) : null}
                        </div>
                     </motion.div>
                  )}
               </AnimatePresence>
            </div>
         </div>
      </section>
   );
};

export default FAQ;
