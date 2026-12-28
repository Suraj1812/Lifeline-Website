import React, { useEffect } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import MotionInView from './MotionInView';
import { Users, Clock, Award, BarChart3, Quote } from 'lucide-react';
import { AnimatedText, AnimatedSection, cardReveal, staggerContainer, premiumEase } from './AnimatedText';

const Counter = ({ from, to, suffix = "", duration = 2 }: { from: number; to: number; suffix?: string; duration?: number }) => {
   const count = useMotionValue(from);
   const rounded = useTransform(count, (latest) => Math.round(latest) + suffix);

   useEffect(() => {
      const controls = animate(count, to, { duration, ease: "easeOut" });
      return controls.stop;
   }, [to, duration]);

   return <motion.span>{rounded}</motion.span>;
};

const FeaturesGrid: React.FC = () => {
   const stats = [
      {
         number: 20,
         suffix: "+",
         label: "Years of Legacy",
         sublabel: "Transforming Lives",
         icon: <Clock className="w-6 h-6" />,
         color: "bg-brand-primary"
      },
      {
         number: 10,
         suffix: "k+",
         label: "Lives Transformed",
         sublabel: "Globally",
         icon: <Users className="w-6 h-6" />,
         color: "bg-brand-secondary"
      },
      {
         number: 98,
         suffix: "%",
         label: "Satisfaction Rate",
         sublabel: "User Satisfaction",
         icon: <Award className="w-6 h-6" />,
         color: "bg-brand-accent"
      },
      {
         number: 100,
         suffix: "%",
         label: "Transparent",
         sublabel: "Measurable Outcomes",
         icon: <BarChart3 className="w-6 h-6" />,
         color: "bg-brand-primary"
      },
   ];

   return (
      <section className="py-24 px-4 bg-brand-bg dark:bg-dark-bg">
         <div className="max-w-7xl mx-auto">
            <MotionInView
               className="grid grid-cols-1 lg:grid-cols-3 gap-8"
               initial="hidden"
               whileInView="visible"
               variants={staggerContainer(0.1)}
            >

               {/* Title Card */}
               <motion.div
                  variants={cardReveal}
                  className="lg:col-span-1 bg-white dark:bg-dark-bgSecondary p-8 rounded-[2.5rem] shadow-sm border border-brand-text/5 dark:border-dark-border"
               >
                  <h2 className="text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                     <AnimatedText text="Why Choose Lifeline?" highlightWords={["Lifeline?"]} />
                  </h2>
                  <MotionInView
                     as="p"
                     initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                     whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                     transition={{ delay: 0.3, duration: 0.6, ease: premiumEase }}
                     className="text-brand-textLight dark:text-dark-textLight mb-6"
                  >
                     Our proven methodology combines ancient wisdom with modern science for lasting transformation.
                  </MotionInView>
                  <div className="flex gap-4">
                     <MotionInView
                        whileHover={{ scale: 1.1, rotate: 5 }}
                        initial={{ opacity: 0, scale: 0.8 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.4 }}
                        className="w-16 h-16 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-2xl flex items-center justify-center"
                     >
                        <span className="text-3xl">🌿</span>
                     </MotionInView>
                     <MotionInView
                        whileHover={{ scale: 1.1, rotate: -5 }}
                        initial={{ opacity: 0, scale: 0.8 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.5 }}
                        className="w-16 h-16 bg-brand-secondaryLight dark:bg-dark-secondaryLight rounded-2xl flex items-center justify-center"
                     >
                        <span className="text-3xl">💚</span>
                     </MotionInView>
                  </div>
               </motion.div>

               {/* Stats Cards */}
               <motion.div
                  className="lg:col-span-2 grid grid-cols-2 gap-4"
                  variants={staggerContainer(0.05)}
               >
                  {stats.map((stat, idx) => (
                     <motion.div
                        key={idx}
                        variants={cardReveal}
                        whileHover={{ y: -5, boxShadow: "0 20px 40px -10px rgba(0,0,0,0.1)" }}
                        className={`${idx === 0 ? stat.color + ' text-white' : 'bg-white dark:bg-dark-bgSecondary'} p-6 rounded-[2rem] shadow-sm border border-brand-text/5 dark:border-dark-border relative overflow-hidden`}
                     >
                        {idx === 0 && (
                           <motion.div
                              className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"
                              animate={{ scale: [1, 1.2, 1] }}
                              transition={{ duration: 4, repeat: Infinity }}
                           />
                        )}
                        <motion.div
                           className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${idx === 0 ? 'bg-white/20 text-white' : 'bg-brand-primaryLight dark:bg-dark-primaryLight text-brand-primary'
                              }`}
                           whileHover={{ rotate: 10 }}
                        >
                           {stat.icon}
                        </motion.div>
                        <div className={`text-4xl font-serif font-bold mb-1 ${idx === 0 ? 'text-white' : 'text-brand-text dark:text-dark-text'}`}>
                           <Counter from={0} to={stat.number} suffix={stat.suffix} />
                        </div>
                        <p className={`font-semibold ${idx === 0 ? 'text-white' : 'text-brand-text dark:text-dark-text'}`}>{stat.label}</p>
                        <p className={`text-sm ${idx === 0 ? 'text-white/70' : 'text-brand-textLight dark:text-dark-textLight'}`}>{stat.sublabel}</p>
                     </motion.div>
                  ))}
               </motion.div>

               {/* Testimonial Quote Card */}
               <motion.div
                  variants={cardReveal}
                  className="lg:col-span-3 bg-gradient-to-r from-brand-text to-brand-text/95 p-8 md:p-10 rounded-[2.5rem] flex flex-col md:flex-row items-center justify-between gap-8 text-white"
               >
                  <div className="flex-1 space-y-4">
                     <MotionInView
                        initial={{ opacity: 0, scale: 0.8 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2 }}
                        className="flex items-center gap-3 mb-2"
                     >
                        <Quote className="w-10 h-10 text-brand-accent" />
                     </MotionInView>
                     <MotionInView
                        as="blockquote"
                        initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                        whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        transition={{ delay: 0.3, duration: 0.8, ease: premiumEase }}
                        className="text-xl md:text-2xl font-serif italic leading-relaxed"
                     >
                        "For over two decades, Lifeline Wellness Institute has been a sanctuary for transformation - helping people overcome chronic fatigue, diabetes, obesity, and stress through nature's simple remedies."
                     </MotionInView>
                     <MotionInView
                        initial={{ opacity: 0, y: 10 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                        className="pt-4"
                     >
                        <p className="font-bold">The Lifeline Philosophy</p>
                        <p className="text-sm text-white/60">Rooted in Nature, Guided by Science</p>
                     </MotionInView>
                  </div>
                  <MotionInView
                     className="relative flex-shrink-0"
                     initial={{ opacity: 0, scale: 0.9, filter: "blur(15px)" }}
                     whileInView={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                     transition={{ delay: 0.4, duration: 0.8, ease: premiumEase }}
                  >
                     <motion.div
                        whileHover={{ scale: 1.05 }}
                        className="w-40 h-40 md:w-48 md:h-48 rounded-full overflow-hidden border-4 border-brand-accent shadow-2xl"
                     >
                        <img
                           src="/photos/cooking.webp"
                           alt="Wellness Expert"
                           className="w-full h-full object-cover"
                        />
                     </motion.div>
                     <motion.div
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ repeat: Infinity, duration: 2 }}
                        className="absolute bottom-2 right-2 bg-brand-accent p-2 rounded-full shadow-lg"
                     >
                        <div className="w-3 h-3 bg-white rounded-full" />
                     </motion.div>
                  </MotionInView>
               </motion.div>
            </MotionInView>
         </div>
      </section>
   );
};

export default FeaturesGrid;