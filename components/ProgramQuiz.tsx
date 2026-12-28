import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ArrowLeft, Check, Loader2, Send, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePrograms } from '../hooks/usePrograms';
import { Program } from '../types/program';

type Goal = 'understand-health' | 'transform-lifestyle' | 'maintain-habits' | 'quick-reset';
type Format = 'residential' | 'digital' | 'unsure';
type Timeline = 'ready' | 'planning' | 'exploring';

interface QuizAnswers {
  goal: Goal | null;
  format: Format | null;
  timeline: Timeline | null;
}

interface LeadData {
  name: string;
  email: string;
  phone: string;
}

interface ProgramMatch {
  id: string;
  name: string;
  type: 'digital' | 'residential';
  matchReason: string;
  score: number;
}

const QUIZ_STEPS = [
  {
    id: 'goal',
    question: "What's your main health goal?",
    options: [
      { value: 'understand-health', label: 'Understand my current health status', icon: '🔍' },
      { value: 'transform-lifestyle', label: 'Transform my lifestyle completely', icon: '✨' },
      { value: 'maintain-habits', label: 'Maintain healthy habits long-term', icon: '🌱' },
      { value: 'quick-reset', label: 'Quick reset/detox', icon: '🍃' },
    ]
  },
  {
    id: 'format',
    question: 'How would you like to participate?',
    options: [
      { value: 'residential', label: 'Visit our campus (full immersion)', icon: '🏠' },
      { value: 'digital', label: 'From home (digital program)', icon: '💻' },
      { value: 'unsure', label: "Not sure yet", icon: '🤔' },
    ]
  },
  {
    id: 'timeline',
    question: "What's your timeline?",
    options: [
      { value: 'ready', label: 'Ready to start this month', icon: '🚀' },
      { value: 'planning', label: 'Planning for next few months', icon: '📅' },
      { value: 'exploring', label: 'Just exploring options', icon: '🔎' },
    ]
  }
];

const ProgramQuiz: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswers>({
    goal: null,
    format: null,
    timeline: null
  });
  const [leadData, setLeadData] = useState<LeadData>({
    name: '',
    email: '',
    phone: ''
  });
  const [errors, setErrors] = useState<Partial<LeadData>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [recommendations, setRecommendations] = useState<ProgramMatch[]>([]);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Fetch programs from Firestore (with fallback to constants)
  const { programs, loading: programsLoading } = usePrograms({ published: true });

  const totalSteps = QUIZ_STEPS.length + 1; // +1 for lead capture
  const progress = ((currentStep + 1) / totalSteps) * 100;

  const handleOptionSelect = (value: string) => {
    const stepId = QUIZ_STEPS[currentStep].id as keyof QuizAnswers;
    setAnswers(prev => ({ ...prev, [stepId]: value }));

    // Auto-advance after selection
    setTimeout(() => {
      if (currentStep < QUIZ_STEPS.length - 1) {
        setCurrentStep(prev => prev + 1);
      } else {
        setCurrentStep(QUIZ_STEPS.length); // Go to lead capture
      }
    }, 300);
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const calculateRecommendations = (): ProgramMatch[] => {
    const matches: ProgramMatch[] = [];

    // Use programs from hook (Firestore or fallback to constants)
    programs.forEach((program: Program) => {
      let score = 0;
      let reason = '';
      const programSlug = program.slug || program.id;
      const matchCriteria = program.matchCriteria;

      // Use matchCriteria if available for goal matching
      if (matchCriteria && answers.goal) {
        if (matchCriteria.goals?.includes(answers.goal)) {
          score += 40;
          // Generate reason based on goal
          if (answers.goal === 'understand-health') {
            reason = 'Perfect for understanding your current health baseline';
          } else if (answers.goal === 'transform-lifestyle') {
            reason = 'Comprehensive lifestyle transformation program';
          } else if (answers.goal === 'maintain-habits') {
            reason = 'Designed for building lasting healthy habits';
          } else if (answers.goal === 'quick-reset') {
            reason = 'Quick, effective detox and reset program';
          }
        }
      } else {
        // Fallback to slug-based matching for backwards compatibility
        if (answers.goal === 'understand-health' && programSlug === 'kyh') {
          score += 40;
          reason = 'Perfect for understanding your current health baseline';
        } else if (answers.goal === 'transform-lifestyle') {
          if (programSlug === 'tyh' || programSlug === 'tyh-residential') {
            score += 40;
            reason = 'Comprehensive lifestyle transformation program';
          }
        } else if (answers.goal === 'maintain-habits' && programSlug === 'syh') {
          score += 40;
          reason = 'Designed for building lasting healthy habits';
        } else if (answers.goal === 'quick-reset' && programSlug === 'dyh') {
          score += 40;
          reason = 'Quick, effective detox and reset program';
        }
      }

      // Format matching using matchCriteria or program type
      if (matchCriteria && answers.format) {
        if (matchCriteria.format?.includes(answers.format)) {
          score += 30;
        } else if (answers.format === 'unsure') {
          score += 15;
        }
      } else {
        // Fallback to type-based matching
        if (answers.format === 'residential' && program.type === 'residential') {
          score += 30;
        } else if (answers.format === 'digital' && program.type === 'digital') {
          score += 30;
        } else if (answers.format === 'unsure') {
          score += 15;
        }
      }

      // Timeline/urgency matching using matchCriteria
      if (matchCriteria && answers.timeline) {
        if (matchCriteria.urgency?.includes(answers.timeline)) {
          score += 20;
        } else {
          score += 10;
        }
      } else {
        // Fallback timeline scoring
        if (answers.timeline === 'ready') {
          score += 20;
        } else if (answers.timeline === 'planning') {
          score += 15;
        } else {
          score += 10;
        }
      }

      // Add base score for relevance based on slug if no reason yet
      if (!reason) {
        if (programSlug === 'kyh') {
          reason = 'Start with a comprehensive health assessment';
          score += 10;
        } else if (programSlug === 'tyh' || programSlug === 'tyh-residential') {
          reason = 'Intensive program for significant transformation';
          score += 5;
        } else if (programSlug === 'syh') {
          reason = 'Long-term habit building and community support';
          score += 5;
        } else if (programSlug === 'dyh') {
          reason = 'Seasonal detox and cleansing program';
          score += 5;
        }
      }

      if (score > 30) {
        matches.push({
          id: programSlug,
          name: program.name,
          type: program.type,
          matchReason: reason || 'Good fit based on your preferences',
          score
        });
      }
    });

    // Sort by score and return top 3
    return matches.sort((a, b) => b.score - a.score).slice(0, 3);
  };

  const validateLeadForm = (): boolean => {
    const newErrors: Partial<LeadData> = {};

    if (!leadData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!leadData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadData.email)) {
      newErrors.email = 'Invalid email format';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateLeadForm()) return;

    setIsSubmitting(true);

    // Calculate recommendations
    const recs = calculateRecommendations();
    setRecommendations(recs);

    // Log data for testing
    console.log('Quiz lead captured:', {
      ...leadData,
      answers,
      recommendations: recs.map(r => r.id),
      source: 'program-quiz',
      timestamp: new Date().toISOString()
    });

    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));

    setIsSubmitting(false);
    setIsComplete(true);
  };

  const handleSkip = () => {
    setIsCollapsed(true);
  };

  const handleLeadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLeadData(prev => ({ ...prev, [name]: value }));
    if (errors[name as keyof LeadData]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const resetQuiz = () => {
    setCurrentStep(0);
    setAnswers({ goal: null, format: null, timeline: null });
    setLeadData({ name: '', email: '', phone: '' });
    setErrors({});
    setIsComplete(false);
    setRecommendations([]);
    setIsCollapsed(false);
  };

  // Collapsed state
  if (isCollapsed && !isComplete) {
    return (
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="py-8 px-4"
      >
        <div className="max-w-4xl mx-auto">
          <motion.button
            onClick={() => setIsCollapsed(false)}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="w-full bg-gradient-to-r from-brand-primaryLight to-brand-secondaryLight dark:from-dark-primaryLight dark:to-dark-secondaryLight rounded-2xl p-6 flex items-center justify-between group"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-brand-primary rounded-full flex items-center justify-center">
                <Sparkles size={24} className="text-white" />
              </div>
              <div className="text-left">
                <h3 className="font-semibold text-brand-text dark:text-dark-text">
                  Not sure which program is right for you?
                </h3>
                <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                  Take our quick quiz to get personalized recommendations
                </p>
              </div>
            </div>
            <ChevronDown size={24} className="text-brand-primary group-hover:translate-y-1 transition-transform" />
          </motion.button>
        </div>
      </motion.section>
    );
  }

  // Complete state - show recommendations
  if (isComplete) {
    return (
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="py-12 px-4 bg-gradient-to-br from-brand-primaryLight/50 to-brand-secondaryLight/50 dark:from-dark-primaryLight/30 dark:to-dark-secondaryLight/30"
      >
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', damping: 15 }}
              className="w-16 h-16 bg-brand-primary rounded-full flex items-center justify-center mx-auto mb-4"
            >
              <Check size={32} className="text-white" />
            </motion.div>
            <h2 className="text-2xl md:text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
              Your Personalized Recommendations
            </h2>
            <p className="text-brand-textLight dark:text-dark-textLight">
              Based on your answers, here are the programs we recommend for you.
            </p>
            <p className="text-sm text-brand-primary font-medium mt-2">
              A wellness advisor will reach out within 24 hours.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {recommendations.map((rec, idx) => (
              <motion.div
                key={rec.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.1 }}
                className={`bg-white dark:bg-dark-bgTertiary rounded-2xl p-6 border-2 ${
                  idx === 0 ? 'border-brand-primary shadow-lg' : 'border-transparent'
                }`}
              >
                {idx === 0 && (
                  <span className="inline-block bg-brand-primary text-white text-xs font-bold px-3 py-1 rounded-full mb-3">
                    Best Match
                  </span>
                )}
                <h3 className="font-bold text-lg text-brand-text dark:text-dark-text mb-2">
                  {rec.name}
                </h3>
                <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-4">
                  {rec.matchReason}
                </p>
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                  rec.type === 'residential'
                    ? 'bg-brand-accent/20 text-brand-accent'
                    : 'bg-brand-primaryLight text-brand-primary'
                }`}>
                  {rec.type === 'residential' ? 'Residential' : 'At Home'}
                </span>
                <Link to={`/programs/${rec.id}`}>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full mt-4 py-2 bg-brand-primary text-white rounded-xl font-medium text-sm flex items-center justify-center gap-2 hover:bg-brand-primaryDark transition-colors"
                  >
                    Learn More <ArrowRight size={14} />
                  </motion.button>
                </Link>
              </motion.div>
            ))}
          </div>

          <div className="text-center">
            <button
              onClick={resetQuiz}
              className="text-brand-primary font-medium hover:underline"
            >
              Take the quiz again
            </button>
          </div>
        </div>
      </motion.section>
    );
  }

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="py-12 px-4 bg-gradient-to-br from-brand-primaryLight/50 to-brand-secondaryLight/50 dark:from-dark-primaryLight/30 dark:to-dark-secondaryLight/30"
    >
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 bg-brand-primary/10 text-brand-primary px-4 py-2 rounded-full text-sm font-semibold mb-4"
          >
            <Sparkles size={16} />
            Find Your Program
          </motion.div>
          <h2 className="text-2xl md:text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
            Which program is right for you?
          </h2>
          <p className="text-brand-textLight dark:text-dark-textLight">
            Answer a few questions and we'll recommend the perfect fit.
          </p>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex justify-between text-sm text-brand-textLight dark:text-dark-textLight mb-2">
            <span>Step {currentStep + 1} of {totalSteps}</span>
            <button
              onClick={handleSkip}
              className="text-brand-primary hover:underline"
            >
              Skip quiz
            </button>
          </div>
          <div className="h-2 bg-brand-text/10 dark:bg-dark-border rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              className="h-full bg-brand-primary rounded-full"
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>

        {/* Quiz Content */}
        <div className="bg-white dark:bg-dark-bgTertiary rounded-3xl p-6 md:p-8 shadow-xl">
          <AnimatePresence mode="wait">
            {currentStep < QUIZ_STEPS.length ? (
              // Quiz Questions
              <motion.div
                key={`step-${currentStep}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
              >
                <h3 className="text-xl font-bold text-brand-text dark:text-dark-text mb-6">
                  {QUIZ_STEPS[currentStep].question}
                </h3>

                <div className="space-y-3">
                  {QUIZ_STEPS[currentStep].options.map((option) => {
                    const stepId = QUIZ_STEPS[currentStep].id as keyof QuizAnswers;
                    const isSelected = answers[stepId] === option.value;

                    return (
                      <motion.button
                        key={option.value}
                        onClick={() => handleOptionSelect(option.value)}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className={`w-full p-4 rounded-2xl border-2 text-left flex items-center gap-4 transition-all ${
                          isSelected
                            ? 'border-brand-primary bg-brand-primaryLight dark:bg-dark-primaryLight'
                            : 'border-brand-text/10 dark:border-dark-border hover:border-brand-primary/50'
                        }`}
                      >
                        <span className="text-2xl">{option.icon}</span>
                        <span className={`font-medium ${
                          isSelected ? 'text-brand-primary' : 'text-brand-text dark:text-dark-text'
                        }`}>
                          {option.label}
                        </span>
                        {isSelected && (
                          <Check size={20} className="ml-auto text-brand-primary" />
                        )}
                      </motion.button>
                    );
                  })}
                </div>

                {currentStep > 0 && (
                  <motion.button
                    onClick={handleBack}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="mt-6 flex items-center gap-2 text-brand-textLight dark:text-dark-textLight hover:text-brand-primary transition-colors"
                  >
                    <ArrowLeft size={16} />
                    Back
                  </motion.button>
                )}
              </motion.div>
            ) : (
              // Lead Capture Form
              <motion.div
                key="lead-capture"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
              >
                <div className="text-center mb-6">
                  <div className="w-14 h-14 bg-brand-primaryLight dark:bg-dark-primaryLight rounded-full flex items-center justify-center mx-auto mb-4">
                    <Sparkles size={28} className="text-brand-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-brand-text dark:text-dark-text mb-2">
                    We'll recommend the best program for you!
                  </h3>
                  <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                    Enter your details to see your personalized recommendations.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <input
                      type="text"
                      name="name"
                      value={leadData.name}
                      onChange={handleLeadChange}
                      placeholder="Your name *"
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.name ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
                      } bg-brand-bg dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
                    />
                    {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                  </div>

                  <div>
                    <input
                      type="email"
                      name="email"
                      value={leadData.email}
                      onChange={handleLeadChange}
                      placeholder="your@email.com *"
                      className={`w-full px-4 py-3 rounded-xl border ${
                        errors.email ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'
                      } bg-brand-bg dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all`}
                    />
                    {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
                  </div>

                  <div>
                    <input
                      type="tel"
                      name="phone"
                      value={leadData.phone}
                      onChange={handleLeadChange}
                      placeholder="Phone (optional)"
                      className="w-full px-4 py-3 rounded-xl border border-brand-text/10 dark:border-dark-border bg-brand-bg dark:bg-dark-bgSecondary text-brand-text dark:text-dark-text placeholder-brand-textLight dark:placeholder-dark-textLight focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20 outline-none transition-all"
                    />
                  </div>

                  <motion.button
                    type="submit"
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full bg-brand-primary text-white py-4 rounded-xl font-semibold flex items-center justify-center gap-2 shadow-lg hover:bg-brand-primaryDark transition-all disabled:opacity-70"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 size={20} className="animate-spin" />
                        Getting recommendations...
                      </>
                    ) : (
                      <>
                        Get My Recommendation
                        <ArrowRight size={18} />
                      </>
                    )}
                  </motion.button>
                </form>

                <motion.button
                  onClick={handleBack}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-6 flex items-center gap-2 text-brand-textLight dark:text-dark-textLight hover:text-brand-primary transition-colors"
                >
                  <ArrowLeft size={16} />
                  Back
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.section>
  );
};

export default ProgramQuiz;
