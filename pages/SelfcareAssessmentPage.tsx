import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
    ArrowRight,
    ArrowLeft,
    Check,
    Heart,
    Phone,
    Shield,
    Loader2,
    Sparkles,
    Download,
    RotateCcw,
    User,
    Mail,
    Lock
} from 'lucide-react';
import { AnimatedText, AnimatedSection, premiumEase } from '../components/AnimatedText';
import { useAssessment } from '../hooks/useAssessment';
import {
    initRecaptcha,
    sendOTP,
    verifyOTP,
    clearRecaptcha
} from '../services/phoneAuth';
import {
    saveAssessmentToFirestore,
    checkExistingAssessment,
    getScoreFeedback
} from '../services/assessmentService';
import { RecaptchaVerifier } from 'firebase/auth';
import { firestoreLeadsApi } from '../services/firestoreLeads';
import { captureUTMParams } from '@/services/journeySession';
import PhoneInput from '../components/ui/PhoneInput';
import { trackAssessmentStarted, trackAssessmentCompleted } from '@/services/analytics';
import { recordBlogConversion } from '@/services/blogTracking';
import { leadAttributionField } from '@/services/attributionSnapshot';

type Step = 'intro' | 'questions' | 'lead-capture' | 'partial-report' | 'otp' | 'saving' | 'report' | 'error';

const SelfcareAssessmentPage: React.FC = () => {
    const [step, setStep] = useState<Step>('intro');
    const hasTrackedStartRef = useRef(false);
    const hasTrackedCompleteRef = useRef(false);
    const [phoneNumber, setPhoneNumber] = useState('');
    const [otp, setOtp] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [assessmentId, setAssessmentId] = useState<string | null>(null);
    const [direction, setDirection] = useState(1);
    const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

    // Lead capture form state
    const [leadFormData, setLeadFormData] = useState({
        name: '',
        email: '',
        phone: '',
        whatsappOptIn: false,
    });
    const [leadFormErrors, setLeadFormErrors] = useState<Record<string, string>>({});
    const [leadCreated, setLeadCreated] = useState(false);

    const {
        questions,
        currentIndex,
        answers,
        isLoading: questionsLoading,
        error: questionsError,
        result,
        currentQuestion,
        submitAnswer,
        goBack,
        isComplete,
        progress,
        reset: resetAssessment,
        loadQuestions,
        isFirebaseReady,
    } = useAssessment();

    // Note: reCAPTCHA initialization removed since phone step now shows results only
    // Keeping the ref for potential future OTP flow
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const _ = recaptchaRef;

    // When assessment is complete, move to lead capture step
    useEffect(() => {
        if (isComplete && result && step === 'questions') {
            // GA4: assessment_completed (taxonomy §3.7). Per §10 decision,
            // send only anonymized numeric scores (no name/email/phone).
            if (!hasTrackedCompleteRef.current) {
                hasTrackedCompleteRef.current = true;
                const domainScores: Record<string, number> = {};
                if (result.domainScores) {
                    for (const d of result.domainScores) {
                        // Use domain id/name as key, score as numeric value.
                        const key = (d as any).domainId || (d as any).id || (d as any).name;
                        const value = (d as any).score;
                        if (key && typeof value === 'number') domainScores[key] = value;
                    }
                }
                trackAssessmentCompleted('selfcare-assessment', {
                    assessmentName: 'Selfcare Assessment',
                    domainScores,
                    overallScore: typeof (result as any).overallScore === 'number' ? (result as any).overallScore : undefined,
                });
            }
            setStep('lead-capture');
        }
    }, [isComplete, result, step]);

    const handleStartAssessment = async () => {
        setIsSubmitting(true);
        const success = await loadQuestions();
        setIsSubmitting(false);

        if (success) {
            // GA4: assessment_started (taxonomy §3.7)
            if (!hasTrackedStartRef.current) {
                hasTrackedStartRef.current = true;
                trackAssessmentStarted('selfcare-assessment', 'Selfcare Assessment');
            }
            setStep('questions');
        } else {
            setStep('error');
        }
    };

    const handleAnswer = (optionId: number) => {
        setDirection(1);
        submitAnswer(optionId);
    };

    const handleGoBack = () => {
        setDirection(-1);
        goBack();
    };

    const handleSendOTP = async () => {
        if (!phoneNumber || phoneNumber.length < 10) {
            setError('Please enter a valid 10-digit phone number');
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            await sendOTP(phoneNumber, recaptchaRef.current || undefined);
            setStep('otp');
        } catch (err: any) {
            console.error('OTP error:', err);
            setError(err.message || 'Failed to send OTP. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyAndSave = async () => {
        if (otp.length !== 6) {
            setError('Please enter a valid 6-digit OTP');
            return;
        }

        setIsSubmitting(true);
        setError(null);
        setStep('saving');

        try {
            const user = await verifyOTP(otp);

            // Check for existing assessment
            const hasExisting = await checkExistingAssessment(user.uid);
            if (hasExisting) {
                console.log('User has existing assessment');
            }

            // Save to Firestore
            const { assessmentId: id } = await saveAssessmentToFirestore(
                user.uid,
                answers,
                questions
            );

            setAssessmentId(id);
            setStep('report');
        } catch (err: any) {
            console.error('Verification error:', err);
            setError(err.message || 'Verification failed. Please try again.');
            setStep('otp');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResendOTP = async () => {
        setOtp('');
        setError(null);
        setIsSubmitting(true);

        try {
            // Re-initialize reCAPTCHA
            clearRecaptcha();
            recaptchaRef.current = initRecaptcha('recaptcha-container');
            await sendOTP(phoneNumber, recaptchaRef.current || undefined);
            setError('OTP sent successfully!');
        } catch (err: any) {
            setError(err.message || 'Failed to resend OTP');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRetake = () => {
        resetAssessment();
        setStep('intro');
        setPhoneNumber('');
        setOtp('');
        setError(null);
        setAssessmentId(null);
        setLeadFormData({ name: '', email: '', phone: '', whatsappOptIn: false });
        setLeadFormErrors({});
        setLeadCreated(false);
        // Allow tracking again on retake
        hasTrackedStartRef.current = false;
        hasTrackedCompleteRef.current = false;
    };

    // Validate lead capture form
    const validateLeadForm = (): boolean => {
        const errors: Record<string, string> = {};

        if (!leadFormData.name.trim()) {
            errors.name = 'Full name is required';
        }

        if (!leadFormData.email.trim()) {
            errors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadFormData.email)) {
            errors.email = 'Please enter a valid email';
        }

        if (!leadFormData.phone.trim()) {
            errors.phone = 'Phone number is required';
        }

        setLeadFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    // Get score level tag based on assessment result
    const getScoreTag = (score: number): string => {
        if (score >= 4) return 'assessment:score-excellent';
        if (score >= 3) return 'assessment:score-good';
        if (score >= 2) return 'assessment:score-needs-improvement';
        return 'assessment:score-requires-attention';
    };

    // Get score level name
    const getScoreLevel = (score: number): string => {
        if (score >= 4) return 'Excellent';
        if (score >= 3) return 'Good';
        if (score >= 2) return 'Needs Improvement';
        return 'Requires Attention';
    };

    // Handle lead capture form submission
    const handleLeadCapture = async () => {
        if (!validateLeadForm()) return;
        if (!result) return;

        setIsSubmitting(true);
        setError(null);

        try {
            // Parse first/last name from full name
            const nameParts = leadFormData.name.trim().split(/\s+/);
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ') || '';

            // Get sorted domains for strengths/improvements
            const sortedDomains = [...result.domainScores].sort((a, b) => b.domainScore - a.domainScore);
            const topStrength = sortedDomains[0]?.domainName || '';
            const topImprovement = sortedDomains[sortedDomains.length - 1]?.domainName || '';

            // Determine score tag
            const scoreTag = getScoreTag(result.overallScore);
            const scoreLevel = getScoreLevel(result.overallScore);

            // Create lead in CRM
            const utmParams = captureUTMParams();
            const lead = await firestoreLeadsApi.createOrUpdate({
                ...leadAttributionField(), // G1b-1: where this person first came from (set once)
                firstName,
                lastName,
                email: leadFormData.email.trim(),
                phone: leadFormData.phone,
                whatsappOptIn: leadFormData.whatsappOptIn,
                source: 'selfcare-assessment',
                sourceDetail: `Overall Score: ${result.overallScore.toFixed(1)}/5`,
                pipeline: 'program',
                stage: 'new',
                stageChangedAt: new Date().toISOString(),
                tags: ['source:selfcare-assessment', 'source:website', scoreTag],
                score: 0, // Will be calculated by the service
                temperature: 'cold', // Will be calculated by the service
                followUpCount: 0,
                ...utmParams,
                pageUrl: window.location.href,
                customFields: {
                    assessmentScore: result.overallScore,
                    assessmentScoreLevel: scoreLevel,
                    assessmentDomainScores: result.domainScores.map(d => ({
                        domain: d.domainName,
                        score: d.domainScore,
                    })),
                    topStrength,
                    topImprovement,
                    assessmentCompletedAt: new Date().toISOString(),
                },
            });
            // Lets the blog stats credit articles this visitor read; the server verifies the lead first.
            try { recordBlogConversion({ kind: 'quiz_lead', refId: lead.id }); } catch { /* never blocks the report */ }

            setLeadCreated(true);
            setStep('partial-report');
        } catch (err: any) {
            console.error('Error creating lead:', err);
            setError('Failed to save your information. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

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

    // Error screen
    if (step === 'error' || questionsError) {
        return (
            <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
                <div className="max-w-2xl mx-auto text-center">
                    <div className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-sm border border-brand-text/5 dark:border-dark-border p-8">
                        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-6">
                            <Shield className="w-8 h-8 text-red-500" />
                        </div>
                        <h2 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            Something went wrong
                        </h2>
                        <p className="text-brand-textLight dark:text-dark-textLight mb-6">
                            {error || questionsError || 'Unable to load the assessment. Please try again.'}
                        </p>
                        <button
                            onClick={() => window.location.reload()}
                            className="bg-brand-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-brand-primary/90 transition-colors"
                        >
                            Try Again
                        </button>
                    </div>
                </div>
            </section>
        );
    }

    // Intro screen
    if (step === 'intro') {
        return (
            <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
                <div className="max-w-2xl mx-auto">
                    <AnimatedSection className="text-center mb-10">
                        <div className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6">
                            <Heart className="w-4 h-4 text-brand-primary" />
                            <span className="text-sm font-semibold text-brand-primary">Selfcare Assessment</span>
                        </div>
                        <h1 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Discover Your Wellness Score" />
                        </h1>
                        <p className="text-lg text-brand-textLight dark:text-dark-textLight max-w-xl mx-auto">
                            Take this 5-minute assessment to understand your selfcare habits across 9 key wellness domains.
                        </p>
                    </AnimatedSection>

                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-sm border border-brand-text/5 dark:border-dark-border p-8"
                    >
                        {/* Benefits */}
                        <div className="space-y-4 mb-8">
                            {[
                                { icon: '🌿', text: '19 thoughtful questions about your daily habits' },
                                { icon: '📊', text: 'Personalized scores across 9 wellness domains' },
                                { icon: '📱', text: 'Syncs with the Lifeline app for your wellness journey' },
                            ].map((item, i) => (
                                <motion.div
                                    key={i}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.3 + i * 0.1 }}
                                    className="flex items-center gap-4"
                                >
                                    <span className="text-2xl">{item.icon}</span>
                                    <span className="text-brand-text dark:text-dark-text">{item.text}</span>
                                </motion.div>
                            ))}
                        </div>

                        {/* Domains preview */}
                        <div className="mb-8">
                            <p className="text-sm text-brand-textLight dark:text-dark-textLight mb-3">Domains covered:</p>
                            <div className="flex flex-wrap gap-2">
                                {['Air', 'Water', 'Sunlight', 'Exercise', 'Rest', 'Nutrition', 'Trust', 'Self Discipline', 'Healthy Spaces'].map((domain) => (
                                    <span
                                        key={domain}
                                        className="px-3 py-1 bg-brand-primaryLight dark:bg-brand-primary/10 text-brand-primary text-xs font-medium rounded-full"
                                    >
                                        {domain}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={handleStartAssessment}
                            disabled={isSubmitting}
                            className="w-full bg-brand-primary text-white py-4 rounded-2xl font-semibold flex items-center justify-center gap-2 hover:bg-brand-primary/90 transition-colors disabled:opacity-50"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    Loading Questions...
                                </>
                            ) : (
                                <>
                                    Start Assessment
                                    <ArrowRight className="w-5 h-5" />
                                </>
                            )}
                        </motion.button>
                    </motion.div>
                </div>
            </section>
        );
    }

    // Questions screen
    if (step === 'questions' && currentQuestion) {
        return (
            <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
                <div className="max-w-2xl mx-auto">
                    {/* Header */}
                    <AnimatedSection className="text-center mb-10">
                        <div className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6">
                            <Heart className="w-4 h-4 text-brand-primary" />
                            <span className="text-sm font-semibold text-brand-primary">Selfcare Assessment</span>
                        </div>
                        <h1 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-3">
                            <AnimatedText text="Your Wellness Journey" />
                        </h1>
                    </AnimatedSection>

                    {/* Progress */}
                    <div className="mb-8">
                        <div className="flex justify-between text-sm mb-3">
                            <span className="text-brand-textLight dark:text-dark-textLight">
                                Question {currentIndex + 1} of {questions.length}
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

                    {/* Domain badge */}
                    <div className="mb-4">
                        <span className="inline-block px-3 py-1 bg-brand-accent/10 text-brand-accent text-xs font-medium rounded-full">
                            {currentQuestion.domain.name}
                        </span>
                    </div>

                    {/* Question Card */}
                    <AnimatePresence mode="wait" custom={direction}>
                        <motion.div
                            key={currentIndex}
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
                                {currentQuestion.question}
                            </h2>

                            {/* Options */}
                            <div className="space-y-3">
                                {currentQuestion.options.map((option) => {
                                    const existingAnswer = answers.find(a => a.questionId === currentQuestion.id);
                                    const isSelected = existingAnswer?.optionId === option.id;
                                    return (
                                        <motion.button
                                            key={option.id}
                                            onClick={() => handleAnswer(option.id)}
                                            whileHover={{ x: 4 }}
                                            whileTap={{ scale: 0.98 }}
                                            className={`w-full text-left p-4 rounded-2xl border-2 transition-all duration-200 flex items-center gap-4 ${isSelected
                                                ? 'border-brand-primary bg-brand-primaryLight dark:bg-brand-primary/10'
                                                : 'border-brand-text/10 dark:border-dark-border hover:border-brand-primary/30 bg-brand-bg dark:bg-dark-bg'
                                                }`}
                                        >
                                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${isSelected
                                                ? 'border-brand-primary bg-brand-primary'
                                                : 'border-brand-text/30 dark:border-dark-textLight'
                                                }`}>
                                                {isSelected && (
                                                    <Check className="w-3 h-3 text-white" />
                                                )}
                                            </div>
                                            <span className={`font-medium ${isSelected
                                                ? 'text-brand-primary'
                                                : 'text-brand-text dark:text-dark-text'
                                                }`}>
                                                {option.optionText}
                                            </span>
                                        </motion.button>
                                    );
                                })}
                            </div>

                            {/* Navigation */}
                            <div className="flex justify-between items-center mt-8 pt-6 border-t border-brand-text/5 dark:border-dark-border">
                                <button
                                    onClick={handleGoBack}
                                    disabled={currentIndex === 0}
                                    className={`flex items-center gap-2 text-sm font-medium transition-all ${currentIndex === 0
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

    // Lead capture step - collect user details before showing results
    if (step === 'lead-capture') {
        return (
            <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
                <div className="max-w-md mx-auto">
                    <AnimatedSection className="text-center mb-8">
                        <div className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6">
                            <Sparkles className="w-4 h-4 text-brand-primary" />
                            <span className="text-sm font-semibold text-brand-primary">Almost There!</span>
                        </div>
                        <h1 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Your Results Are Ready" />
                        </h1>
                        <p className="text-brand-textLight dark:text-dark-textLight">
                            Enter your details to view your personalized wellness report
                        </p>
                    </AnimatedSection>

                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-sm border border-brand-text/5 dark:border-dark-border p-8"
                    >
                        <div className="space-y-5">
                            {/* Full Name */}
                            <div>
                                <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                    Full Name <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight dark:text-dark-textLight" />
                                    <input
                                        type="text"
                                        value={leadFormData.name}
                                        onChange={(e) => setLeadFormData(prev => ({ ...prev, name: e.target.value }))}
                                        placeholder="Enter your full name"
                                        className={`w-full pl-12 pr-4 py-3 bg-brand-bg dark:bg-dark-bg border ${leadFormErrors.name ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'} rounded-xl text-brand-text dark:text-dark-text placeholder:text-brand-textLight/50 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all`}
                                    />
                                </div>
                                {leadFormErrors.name && (
                                    <p className="text-sm text-red-500 mt-1">{leadFormErrors.name}</p>
                                )}
                            </div>

                            {/* Email */}
                            <div>
                                <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                    Email <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-brand-textLight dark:text-dark-textLight" />
                                    <input
                                        type="email"
                                        value={leadFormData.email}
                                        onChange={(e) => setLeadFormData(prev => ({ ...prev, email: e.target.value }))}
                                        placeholder="Enter your email"
                                        className={`w-full pl-12 pr-4 py-3 bg-brand-bg dark:bg-dark-bg border ${leadFormErrors.email ? 'border-red-500' : 'border-brand-text/10 dark:border-dark-border'} rounded-xl text-brand-text dark:text-dark-text placeholder:text-brand-textLight/50 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all`}
                                    />
                                </div>
                                {leadFormErrors.email && (
                                    <p className="text-sm text-red-500 mt-1">{leadFormErrors.email}</p>
                                )}
                            </div>

                            {/* Phone */}
                            <PhoneInput
                                value={leadFormData.phone}
                                onChange={(phone) => setLeadFormData(prev => ({ ...prev, phone }))}
                                required
                                error={leadFormErrors.phone}
                                label="Phone Number"
                                placeholder="Phone number"
                            />

                            {/* WhatsApp Opt-in */}
                            <label className="flex items-start gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={leadFormData.whatsappOptIn}
                                    onChange={(e) => setLeadFormData(prev => ({ ...prev, whatsappOptIn: e.target.checked }))}
                                    className="mt-1 w-4 h-4 rounded border-brand-text/20 text-brand-primary focus:ring-brand-primary"
                                />
                                <span className="text-sm text-brand-textLight dark:text-dark-textLight">
                                    I'd like to receive wellness tips and updates via WhatsApp
                                </span>
                            </label>

                            {error && (
                                <p className="text-sm text-red-500">{error}</p>
                            )}

                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={handleLeadCapture}
                                disabled={isSubmitting}
                                className="w-full bg-brand-primary text-white py-4 rounded-2xl font-semibold flex items-center justify-center gap-2 hover:bg-brand-primary/90 transition-colors disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        View My Results
                                        <ArrowRight className="w-5 h-5" />
                                    </>
                                )}
                            </motion.button>
                        </div>

                        {/* Privacy note */}
                        <p className="text-xs text-brand-textLight dark:text-dark-textLight text-center mt-4">
                            <Lock className="w-3 h-3 inline-block mr-1" />
                            Your information is secure and will never be shared
                        </p>
                    </motion.div>
                </div>
            </section>
        );
    }

    // Partial report screen - shows limited results after lead capture
    if (step === 'partial-report') {
        // If result not ready yet, show loading
        if (!result) {
            return (
                <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4 flex items-center justify-center">
                    <div className="text-center">
                        <Loader2 className="w-10 h-10 animate-spin text-brand-primary mx-auto mb-4" />
                        <p className="text-brand-textLight dark:text-dark-textLight">Calculating your results...</p>
                    </div>
                </section>
            );
        }

        const feedback = getScoreFeedback(result.overallScore);
        const scorePercentage = (result.overallScore / 5) * 100;

        // Get domains with actual scores and sort them
        const domainsWithScores = result.domainScores.filter(d => d.domainScore > 0);
        const sortedDomains = domainsWithScores.length > 0
            ? [...domainsWithScores].sort((a, b) => b.domainScore - a.domainScore)
            : [...result.domainScores].sort((a, b) => b.domainScore - a.domainScore);

        // Get top 2 strongest and weakest domains for partial report
        const strengths = sortedDomains.slice(0, Math.min(2, sortedDomains.length));
        const improvements = sortedDomains.slice(-Math.min(2, sortedDomains.length)).reverse();

        return (
            <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
                <div className="max-w-2xl mx-auto">
                    {/* Header */}
                    <AnimatedSection className="text-center mb-8">
                        <div className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6">
                            <Sparkles className="w-4 h-4 text-brand-primary" />
                            <span className="text-sm font-semibold text-brand-primary">Assessment Complete!</span>
                        </div>
                        <h1 className="text-3xl md:text-4xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Your Wellness Snapshot" />
                        </h1>
                    </AnimatedSection>

                    {/* Score Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-sm border border-brand-text/5 dark:border-dark-border p-6 mb-6"
                    >
                        <div className="flex items-center gap-6">
                            {/* Score Circle */}
                            <div className="relative w-28 h-28 flex-shrink-0">
                                <svg className="w-full h-full transform -rotate-90">
                                    <circle
                                        cx="56"
                                        cy="56"
                                        r="48"
                                        stroke="currentColor"
                                        strokeWidth="6"
                                        fill="none"
                                        className="text-brand-text/10 dark:text-dark-border"
                                    />
                                    <motion.circle
                                        cx="56"
                                        cy="56"
                                        r="48"
                                        stroke={feedback.color}
                                        strokeWidth="6"
                                        fill="none"
                                        strokeLinecap="round"
                                        initial={{ strokeDasharray: "0 302" }}
                                        animate={{ strokeDasharray: `${scorePercentage * 3.02} 302` }}
                                        transition={{ duration: 1.2, delay: 0.4, ease: premiumEase }}
                                    />
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <motion.span
                                        initial={{ opacity: 0, scale: 0.5 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ delay: 0.6 }}
                                        className="text-3xl font-bold text-brand-text dark:text-dark-text"
                                    >
                                        {result.overallScore.toFixed(1)}
                                    </motion.span>
                                    <span className="text-xs text-brand-textLight dark:text-dark-textLight">of 5</span>
                                </div>
                            </div>

                            {/* Score Info */}
                            <div className="flex-1">
                                <span
                                    className="inline-block px-3 py-1 text-white text-xs font-semibold rounded-full mb-2"
                                    style={{ backgroundColor: feedback.color }}
                                >
                                    {feedback.level}
                                </span>
                                <p className="text-sm text-brand-textLight dark:text-dark-textLight">
                                    {feedback.message}
                                </p>
                            </div>
                        </div>
                    </motion.div>

                    {/* Insights Section */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="grid md:grid-cols-2 gap-4 mb-6"
                    >
                        {/* Strengths */}
                        <div className="bg-green-50 dark:bg-green-900/10 rounded-2xl p-5 border border-green-200/50 dark:border-green-800/30">
                            <div className="flex items-center gap-2 mb-3">
                                <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center">
                                    <Check className="w-4 h-4 text-white" />
                                </div>
                                <h3 className="font-semibold text-green-800 dark:text-green-300">Your Strengths</h3>
                            </div>
                            <div className="space-y-2">
                                {strengths.map((domain, idx) => (
                                    <motion.div
                                        key={domain.domainId}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.5 + idx * 0.1 }}
                                        className="flex items-center justify-between"
                                    >
                                        <span className="text-sm text-green-700 dark:text-green-400">{domain.domainName}</span>
                                        <span className="text-sm font-semibold text-green-600 dark:text-green-300">
                                            {domain.domainScore.toFixed(1)}
                                        </span>
                                    </motion.div>
                                ))}
                            </div>
                        </div>

                        {/* Areas to Improve */}
                        <div className="bg-amber-50 dark:bg-amber-900/10 rounded-2xl p-5 border border-amber-200/50 dark:border-amber-800/30">
                            <div className="flex items-center gap-2 mb-3">
                                <div className="w-8 h-8 bg-amber-500 rounded-full flex items-center justify-center">
                                    <ArrowRight className="w-4 h-4 text-white" />
                                </div>
                                <h3 className="font-semibold text-amber-800 dark:text-amber-300">Focus Areas</h3>
                            </div>
                            <div className="space-y-2">
                                {improvements.map((domain, idx) => (
                                    <motion.div
                                        key={domain.domainId}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.5 + idx * 0.1 }}
                                        className="flex items-center justify-between"
                                    >
                                        <span className="text-sm text-amber-700 dark:text-amber-400">{domain.domainName}</span>
                                        <span className="text-sm font-semibold text-amber-600 dark:text-amber-300">
                                            {domain.domainScore.toFixed(1)}
                                        </span>
                                    </motion.div>
                                ))}
                            </div>
                        </div>
                    </motion.div>

                    {/* Blurred Domain Breakdown Preview */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="bg-white dark:bg-dark-bgSecondary rounded-2xl p-5 border border-brand-text/5 dark:border-dark-border mb-6 relative overflow-hidden"
                    >
                        <h3 className="text-sm font-semibold text-brand-text dark:text-dark-text mb-4">
                            Full Domain Breakdown
                        </h3>
                        {/* Blurred content */}
                        <div className="space-y-3 blur-sm select-none pointer-events-none">
                            {result.domainScores.slice(0, 5).map((domain, idx) => (
                                <div key={idx} className="flex items-center gap-3">
                                    <span className="text-xs text-brand-textLight w-24 truncate">{domain.domainName}</span>
                                    <div className="flex-1 h-2 bg-brand-text/10 rounded-full">
                                        <div
                                            className="h-full bg-brand-primary rounded-full"
                                            style={{ width: `${(domain.domainScore / 5) * 100}%` }}
                                        />
                                    </div>
                                    <span className="text-xs font-medium text-brand-text">{domain.domainScore.toFixed(1)}</span>
                                </div>
                            ))}
                            <div className="text-xs text-brand-textLight">+ 4 more domains...</div>
                        </div>
                        {/* Locked overlay */}
                        <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/80 to-transparent dark:from-dark-bgSecondary/95 dark:via-dark-bgSecondary/80 flex items-end justify-center pb-4">
                            <div className="flex items-center gap-2 text-sm text-brand-textLight dark:text-dark-textLight">
                                <Lock className="w-4 h-4" />
                                <span>Available in the app</span>
                            </div>
                        </div>
                    </motion.div>

                    {/* App Download CTA */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                        className="bg-gradient-to-br from-brand-primary to-brand-primaryDark rounded-3xl p-6 text-white"
                    >
                        <div className="text-center">
                            <h3 className="text-xl font-serif font-bold mb-2">
                                Get Your Complete Report
                            </h3>
                            <p className="text-white/80 text-sm mb-5">
                                Download the Lifeline app to unlock your full wellness report, personalized recommendations, and guidance from Welly — your AI wellness coach.
                            </p>

                            <div className="flex flex-col sm:flex-row gap-3 justify-center">
                                <Link to="/app">
                                    <motion.button
                                        whileHover={{ scale: 1.02 }}
                                        whileTap={{ scale: 0.98 }}
                                        className="w-full sm:w-auto bg-white text-brand-primary px-8 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 shadow-lg"
                                    >
                                        <Download className="w-5 h-5" />
                                        Download App
                                    </motion.button>
                                </Link>
                            </div>

                            <p className="text-white/60 text-xs mt-4">
                                Available on iOS & Android
                            </p>
                        </div>
                    </motion.div>
                </div>
            </section>
        );
    }

    // OTP screen
    if (step === 'otp') {
        return (
            <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
                <div className="max-w-md mx-auto">
                    <AnimatedSection className="text-center mb-10">
                        <div className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6">
                            <Shield className="w-4 h-4 text-brand-primary" />
                            <span className="text-sm font-semibold text-brand-primary">Verification</span>
                        </div>
                        <h1 className="text-3xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Enter OTP" />
                        </h1>
                        <p className="text-brand-textLight dark:text-dark-textLight">
                            We've sent a 6-digit code to +91 {phoneNumber}
                        </p>
                    </AnimatedSection>

                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-sm border border-brand-text/5 dark:border-dark-border p-8"
                    >
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                    Enter 6-digit OTP
                                </label>
                                <input
                                    type="text"
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    placeholder="000000"
                                    className="w-full px-4 py-4 bg-brand-bg dark:bg-dark-bg border border-brand-text/10 dark:border-dark-border rounded-xl text-center text-2xl tracking-[0.5em] font-mono text-brand-text dark:text-dark-text placeholder:text-brand-textLight/30 focus:outline-none focus:ring-2 focus:ring-brand-primary/20 focus:border-brand-primary transition-all"
                                    maxLength={6}
                                />
                            </div>

                            {error && (
                                <p className={`text-sm ${error.includes('success') ? 'text-green-500' : 'text-red-500'}`}>
                                    {error}
                                </p>
                            )}

                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={handleVerifyAndSave}
                                disabled={isSubmitting || otp.length !== 6}
                                className="w-full bg-brand-primary text-white py-4 rounded-2xl font-semibold flex items-center justify-center gap-2 hover:bg-brand-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Verifying...
                                    </>
                                ) : (
                                    <>
                                        Verify & Save
                                        <Check className="w-5 h-5" />
                                    </>
                                )}
                            </motion.button>

                            <button
                                onClick={handleResendOTP}
                                disabled={isSubmitting}
                                className="w-full text-brand-textLight dark:text-dark-textLight hover:text-brand-primary text-sm font-medium transition-colors disabled:opacity-50"
                            >
                                Didn't receive code? Resend OTP
                            </button>
                        </div>

                        {/* reCAPTCHA container for resend */}
                        <div id="recaptcha-container"></div>
                    </motion.div>
                </div>
            </section>
        );
    }

    // Saving screen
    if (step === 'saving') {
        return (
            <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4 flex items-center justify-center">
                <div className="text-center">
                    <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="w-16 h-16 border-4 border-brand-primary/20 border-t-brand-primary rounded-full mx-auto mb-6"
                    />
                    <h2 className="text-2xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                        Saving Your Results
                    </h2>
                    <p className="text-brand-textLight dark:text-dark-textLight">
                        Please wait while we save your assessment...
                    </p>
                </div>
            </section>
        );
    }

    // Report screen
    if (step === 'report' && result) {
        const feedback = getScoreFeedback(result.overallScore);
        const scorePercentage = (result.overallScore / 5) * 100;

        return (
            <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4">
                <div className="max-w-3xl mx-auto">
                    {/* Header */}
                    <AnimatedSection className="text-center mb-12">
                        <div className="inline-flex items-center gap-2 bg-white dark:bg-dark-bgSecondary px-4 py-2 rounded-full shadow-sm mb-6">
                            <Sparkles className="w-4 h-4 text-brand-primary" />
                            <span className="text-sm font-semibold text-brand-primary">Assessment Complete</span>
                        </div>
                        <h1 className="text-4xl md:text-5xl font-serif font-bold text-brand-text dark:text-dark-text mb-4">
                            <AnimatedText text="Your Wellness Report" />
                        </h1>
                        <motion.p
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                            className="text-lg text-brand-textLight dark:text-dark-textLight max-w-xl mx-auto"
                        >
                            {feedback.message}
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
                                        stroke={feedback.color}
                                        strokeWidth="8"
                                        fill="none"
                                        strokeLinecap="round"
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
                                        {result.overallScore.toFixed(1)}
                                    </motion.span>
                                    <span className="text-sm text-brand-textLight dark:text-dark-textLight">out of 5</span>
                                </div>
                            </div>

                            {/* Score Info */}
                            <div className="flex-1 text-center md:text-left">
                                <span
                                    className="inline-block px-3 py-1 text-white text-sm font-semibold rounded-full mb-3"
                                    style={{ backgroundColor: feedback.color }}
                                >
                                    {feedback.level}
                                </span>
                                <h3 className="text-xl font-serif font-bold text-brand-text dark:text-dark-text mb-2">
                                    Your Selfcare Score
                                </h3>
                                <p className="text-brand-textLight dark:text-dark-textLight">
                                    Based on your responses across 9 wellness domains.
                                </p>
                            </div>
                        </div>
                    </motion.div>

                    {/* Domain Scores */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="bg-white dark:bg-dark-bgSecondary rounded-3xl shadow-sm border border-brand-text/5 dark:border-dark-border p-8 mb-8"
                    >
                        <h3 className="text-lg font-serif font-bold text-brand-text dark:text-dark-text mb-6">
                            Domain Breakdown
                        </h3>
                        <div className="space-y-4">
                            {result.domainScores.map((domain, index) => {
                                const domainFeedback = getScoreFeedback(domain.domainScore);
                                return (
                                    <motion.div
                                        key={domain.domainId}
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.5 + index * 0.05 }}
                                    >
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="font-medium text-brand-text dark:text-dark-text">
                                                {domain.domainName}
                                            </span>
                                            <span className="text-sm font-semibold" style={{ color: domainFeedback.color }}>
                                                {domain.domainScore.toFixed(1)}
                                            </span>
                                        </div>
                                        <div className="h-2 bg-brand-text/10 dark:bg-dark-border rounded-full overflow-hidden">
                                            <motion.div
                                                className="h-full rounded-full"
                                                style={{ backgroundColor: domainFeedback.color }}
                                                initial={{ width: 0 }}
                                                animate={{ width: `${(domain.domainScore / 5) * 100}%` }}
                                                transition={{ duration: 0.8, delay: 0.6 + index * 0.05, ease: premiumEase }}
                                            />
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </motion.div>

                    {/* CTA Section */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6 }}
                        className="bg-gradient-to-br from-brand-text to-brand-text/95 rounded-3xl p-8 text-white mb-8"
                    >
                        <h3 className="text-2xl font-serif font-bold mb-3">Continue Your Wellness Journey</h3>
                        <p className="text-white/80 mb-6">
                            Download the Lifeline app to access your personalized wellness plan, track your progress, and get daily guidance from Welly, your AI wellness coach.
                        </p>

                        <div className="flex flex-col sm:flex-row gap-3">
                            <Link to="/app">
                                <motion.button
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    className="w-full sm:w-auto bg-white text-brand-text px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2"
                                >
                                    <Download className="w-4 h-4" />
                                    Download App
                                </motion.button>
                            </Link>
                            <Link to="/programs">
                                <motion.button
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    className="w-full sm:w-auto bg-white/10 border border-white/20 text-white px-6 py-3 rounded-xl font-semibold"
                                >
                                    Explore Programs
                                </motion.button>
                            </Link>
                        </div>
                    </motion.div>

                    {/* Retake */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.7 }}
                        className="text-center"
                    >
                        <button
                            onClick={handleRetake}
                            className="inline-flex items-center gap-2 text-brand-textLight dark:text-dark-textLight hover:text-brand-primary text-sm font-medium transition-colors"
                        >
                            <RotateCcw className="w-4 h-4" />
                            Retake Assessment
                        </button>
                    </motion.div>
                </div>
            </section>
        );
    }

    // Loading fallback
    return (
        <section className="min-h-screen bg-brand-bg dark:bg-dark-bg pt-28 pb-20 px-4 flex items-center justify-center">
            <div className="text-center">
                <Loader2 className="w-10 h-10 animate-spin text-brand-primary mx-auto mb-4" />
                <p className="text-brand-textLight dark:text-dark-textLight">Loading...</p>
            </div>
        </section>
    );
};

export default SelfcareAssessmentPage;
