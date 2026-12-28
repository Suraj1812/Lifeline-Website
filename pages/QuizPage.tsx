import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowLeft, Check, Leaf } from 'lucide-react';
import { AnimatedText, AnimatedSection, premiumEase } from '../components/AnimatedText';
import { isAnalyticsEnabled, trackQuizStarted, trackQuizCompleted, trackQuizProgramRecommendationClicked } from '@/services/analytics';
import SEOHead from '@/components/seo/SEOHead';

const QUIZ_QUESTIONS = [
  {
    id: 1,
    question: "I wake up with steady energy and do not need caffeine or sugar to start my day.",
  },
  {
    id: 2,
    question: "I drink enough water and keep my body's pH balance in a healthy range.",
  },
  {
    id: 3,
    question: "I eat mostly fresh, fiber-rich, minimally processed foods that keep me light and clear.",
  },
  {
    id: 4,
    question: "I feel bloated, heavy, or sluggish after meals.",
    reversed: true
  },
  {
    id: 5,
    question: "I handle stress well—my mood stays mostly balanced throughout the day.",
  },
  {
    id: 6,
    question: "I feel anxious, low, or irritable without clear reason.",
    reversed: true
  },
  {
    id: 7,
    question: "I move daily—a mix of steps, stretching, and strength to stay flexible and pain-free.",
  },
  {
    id: 8,
    question: "I notice stiffness, aches, or posture issues that limit my movement.",
    reversed: true
  },
  {
    id: 9,
    question: "My health, vitals and labs are in a good zone (BP, resting HR, blood sugar trends, PCOD, lipids etc.)",
  },
  {
    id: 10,
    question: "I maintain my weight without feeling constantly deprived or guilty about food.",
  }
];

const ANSWER_OPTIONS = [
  { value: 1, label: "Never / Not at all" },
  { value: 2, label: "Rarely" },
  { value: 3, label: "Sometimes" },
  { value: 4, label: "Often" },
  { value: 5, label: "Always / Very much" }
];

const getRecommendation = (score: number) => {
  if (score >= 40) {
    return {
      level: "Excellent",
      title: "You're Thriving",
      description: "Your wellness foundation is strong. Focus on sustaining and optimizing your health journey.",
      program: "SYH",
      programName: "Sustain Your Health",
      programDesc: "Maintain your excellent progress with advanced wellness strategies and ongoing support."
    };
  } else if (score >= 30) {
    return {
      level: "Good",
      title: "Solid Foundation",
      description: "You have a good base. A few targeted improvements can elevate your wellness significantly.",
      program: "TYH at home",
      programName: "Transform Your Health",
      programDesc: "Take your health to the next level with our comprehensive transformation program."
    };
  } else if (score >= 20) {
    return {
      level: "Moderate",
      title: "Room for Growth",
      description: "Your body is signaling areas that need attention. Let's build healthy habits together.",
      program: "KYH",
      programName: "Know Your Health",
      programDesc: "Start with a complete health assessment to understand your unique needs and create a personalized plan."
    };
  } else {
    return {
      level: "Needs Attention",
      title: "Time for Change",
      description: "Your wellness journey starts now. We're here to guide you every step of the way.",
      program: "KYH",
      programName: "Know Your Health",
      programDesc: "Begin with our foundational assessment program designed to understand and address your health priorities."
    };
  }
};

const QuizPage: React.FC = () => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<number[]>(Array(10).fill(0));
  const [showResults, setShowResults] = useState(false);
  const [direction, setDirection] = useState(1);
  const hasTrackedStartRef = useRef(false);
  const hasTrackedCompleteRef = useRef(false);

  // Track quiz_started on first answer (taxonomy §3.7)
  const trackQuizStart = () => {
    if (!isAnalyticsEnabled() || hasTrackedStartRef.current) return;
    hasTrackedStartRef.current = true;
    trackQuizStarted('wellness-quiz', 'Wellness Assessment');
  };

  // Track quiz_completed when showing results
  useEffect(() => {
    if (showResults && !hasTrackedCompleteRef.current && isAnalyticsEnabled()) {
      hasTrackedCompleteRef.current = true;
      const score = answers.reduce((total, answer, index) => {
        const question = QUIZ_QUESTIONS[index];
        const s = question.reversed ? (6 - answer) : answer;
        return total + s;
      }, 0);
      const rec = getRecommendation(score);
      trackQuizCompleted('wellness-quiz', 'Wellness Assessment', score, rec.level);
    }
  }, [showResults, answers]);

  const progress = ((currentQuestion + 1) / QUIZ_QUESTIONS.length) * 100;
  const currentQ = QUIZ_QUESTIONS[currentQuestion];

  const handleAnswer = (value: number) => {
    // Track quiz start on first answer
    if (currentQuestion === 0 && answers[0] === 0) {
      trackQuizStart();
    }

    const newAnswers = [...answers];
    newAnswers[currentQuestion] = value;
    setAnswers(newAnswers);

    setTimeout(() => {
      if (currentQuestion < QUIZ_QUESTIONS.length - 1) {
        setDirection(1);
        setCurrentQuestion(currentQuestion + 1);
      } else {
        setShowResults(true);
      }
    }, 250);
  };

  const goToPrevious = () => {
    if (currentQuestion > 0) {
      setDirection(-1);
      setCurrentQuestion(currentQuestion - 1);
    }
  };

  const calculateScore = () => {
    return answers.reduce((total, answer, index) => {
      const question = QUIZ_QUESTIONS[index];
      const score = question.reversed ? (6 - answer) : answer;
      return total + score;
    }, 0);
  };

  const score = calculateScore();
  const recommendation = getRecommendation(score);
  const scorePercentage = (score / 50) * 100;

  const slideVariants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 200 : -200,
      opacity: 0
    }),
    center: {
      x: 0,
      opacity: 1
    },
    exit: (direction: number) => ({
      x: direction > 0 ? -200 : 200,
      opacity: 0
    })
  };

  // Quiz in progress
  if (!showResults) {
    return (
      <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
        <SEOHead pathname="/quiz" />
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <AnimatedSection className="text-center mb-10">
            <div className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6">
              <Leaf className="w-4 h-4 text-brand-primary" />
              <span className="text-sm font-semibold text-brand-primary">Wellness Assessment</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-3">
              <AnimatedText text="Your Wellness At A Glance" />
            </h1>
          </AnimatedSection>

          {/* Progress */}
          <div className="mb-8">
            <div className="flex justify-between text-sm mb-3">
              <span className="text-brand-textLight dark:text-dark-textLight">
                Question {currentQuestion + 1} of {QUIZ_QUESTIONS.length}
              </span>
              <span className="font-medium text-brand-text dark:text-dark-text">
                {Math.round(progress)}%
              </span>
            </div>
            <div className="h-1.5 bg-brand-text/10 dark:bg-dark-border rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-brand-primary rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.4, ease: premiumEase }}
              />
            </div>
          </div>

          {/* Question Card */}
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={currentQuestion}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.3, ease: premiumEase }}
              className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-sm border border-brand-text/5 dark:border-dark-border p-8"
            >
              {/* Question */}
              <h2 className="text-xl md:text-2xl font-semibold text-brand-text dark:text-dark-text mb-8 leading-relaxed">
                {currentQ.question}
              </h2>

              {/* Options */}
              <div className="space-y-3">
                {ANSWER_OPTIONS.map((option) => {
                  const isSelected = answers[currentQuestion] === option.value;
                  return (
                    <motion.button
                      key={option.value}
                      onClick={() => handleAnswer(option.value)}
                      whileHover={{ x: 4 }}
                      whileTap={{ scale: 0.98 }}
                      className={`w-full text-left p-4 rounded-2xl border-2 transition-all duration-200 flex items-center gap-4 ${
                        isSelected
                          ? 'border-brand-primary bg-brand-primaryLight dark:bg-brand-primary/10'
                          : 'border-brand-text/10 dark:border-dark-border hover:border-brand-primary/30 bg-brand-bg dark:bg-dark-bg'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                        isSelected
                          ? 'border-brand-primary bg-brand-primary'
                          : 'border-brand-text/30 dark:border-dark-textLight'
                      }`}>
                        {isSelected && (
                          <Check className="w-3 h-3 text-white" />
                        )}
                      </div>
                      <span className={`font-medium ${
                        isSelected
                          ? 'text-brand-primary'
                          : 'text-brand-text dark:text-dark-text'
                      }`}>
                        {option.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Navigation */}
              <div className="flex justify-between items-center mt-8 pt-6 border-t border-brand-text/5 dark:border-dark-border">
                <button
                  onClick={goToPrevious}
                  disabled={currentQuestion === 0}
                  className={`flex items-center gap-2 text-sm font-medium transition-all ${
                    currentQuestion === 0
                      ? 'text-brand-textLight/40 cursor-not-allowed'
                      : 'text-brand-textLight dark:text-dark-textLight hover:text-brand-primary'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4" />
                  Previous
                </button>
                <span className="text-sm text-brand-textLight dark:text-dark-textLight">
                  Click to continue
                </span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
    );
  }

  // Results
  return (
    <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <AnimatedSection className="text-center mb-12">
          <div className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6">
            <Check className="w-4 h-4 text-brand-primary" />
            <span className="text-sm font-semibold text-brand-primary">Assessment Complete</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
            <AnimatedText text={recommendation.title} />
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-lg text-brand-textLight dark:text-dark-textLight max-w-xl mx-auto"
          >
            {recommendation.description}
          </motion.p>
        </AnimatedSection>

        {/* Score Card */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-sm border border-brand-text/5 dark:border-dark-border p-8 mb-8"
        >
          <div className="flex flex-col md:flex-row items-center gap-8">
            {/* Score Circle */}
            <div className="relative w-40 h-40 flex-shrink-0">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r="70"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  className="text-brand-text/10 dark:text-dark-border"
                />
                <motion.circle
                  cx="80"
                  cy="80"
                  r="70"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  strokeLinecap="round"
                  className="text-brand-primary"
                  initial={{ strokeDasharray: "0 440" }}
                  animate={{ strokeDasharray: `${scorePercentage * 4.4} 440` }}
                  transition={{ duration: 1.2, delay: 0.4, ease: premiumEase }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <motion.span
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.6 }}
                  className="text-4xl font-bold text-brand-text dark:text-dark-text"
                >
                  {score}
                </motion.span>
                <span className="text-sm text-brand-textLight dark:text-dark-textLight">out of 50</span>
              </div>
            </div>

            {/* Score Info */}
            <div className="flex-1 text-center md:text-left">
              <span className="inline-block px-3 py-1 bg-brand-primaryLight dark:bg-brand-primary/10 text-brand-primary text-sm font-semibold rounded-full mb-3">
                {recommendation.level}
              </span>
              <h3 className="text-xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                Your Wellness Score
              </h3>
              <p className="text-brand-textLight dark:text-dark-textLight">
                Based on your responses across energy, nutrition, movement, stress, and vitals.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Recommendation */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-gradient-to-br from-brand-text to-brand-text/95 rounded-3xl p-8 text-white mb-8"
        >
          <p className="text-white/60 text-sm font-medium mb-2">Recommended Program</p>
          <h3 className="text-2xl font-serif font-bold mb-3">{recommendation.programName}</h3>
          <p className="text-white/80 mb-6">{recommendation.programDesc}</p>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              to="/programs"
              onClick={() => trackQuizProgramRecommendationClicked(
                'wellness-quiz',
                recommendation.program.toLowerCase().replace(/\s+/g, '-'),
                recommendation.programName,
                score,
              )}
            >
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full sm:w-auto bg-white text-brand-text px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2"
              >
                Explore {recommendation.program}
                <ArrowRight className="w-4 h-4" />
              </motion.button>
            </Link>
            <Link to="/contact">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full sm:w-auto bg-white/10 border border-white/20 text-white px-6 py-3 rounded-xl font-semibold"
              >
                Talk to an Expert
              </motion.button>
            </Link>
          </div>
        </motion.div>

        {/* Additional Actions */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="grid md:grid-cols-2 gap-4"
        >
          <Link to="/app">
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 border border-brand-text/5 dark:border-dark-border h-full"
            >
              <h4 className="font-semibold text-brand-text dark:text-dark-text mb-2">
                Download the App
              </h4>
              <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                Track your progress with Welly, your AI wellness coach.
              </p>
            </motion.div>
          </Link>
          <Link to="/testimonials">
            <motion.div
              whileHover={{ y: -3 }}
              className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-6 border border-brand-text/5 dark:border-dark-border h-full"
            >
              <h4 className="font-semibold text-brand-text dark:text-dark-text mb-2">
                Success Stories
              </h4>
              <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                See how others transformed their health with Lifeline.
              </p>
            </motion.div>
          </Link>
        </motion.div>

        {/* Retake */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="text-center mt-10"
        >
          <button
            onClick={() => {
              setAnswers(Array(10).fill(0));
              setCurrentQuestion(0);
              setShowResults(false);
              hasTrackedStartRef.current = false;
              hasTrackedCompleteRef.current = false;
            }}
            className="text-brand-textLight dark:text-dark-textLight hover:text-brand-primary text-sm font-medium transition-colors"
          >
            Retake Assessment
          </button>
        </motion.div>
      </div>
    </section>
  );
};

export default QuizPage;
