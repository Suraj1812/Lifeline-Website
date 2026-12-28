import { useState, useCallback } from 'react';
import {
    AssessmentQuestion,
    AnswerRecord,
    AssessmentResult
} from '../types/assessment';
import {
    fetchAssessmentQuestions,
    calculateScores
} from '../services/assessmentService';
import { isFirebaseConfigured } from '../services/firebase';

interface UseAssessmentReturn {
    questions: AssessmentQuestion[];
    currentIndex: number;
    answers: AnswerRecord[];
    isLoading: boolean;
    error: string | null;
    result: AssessmentResult | null;
    currentQuestion: AssessmentQuestion | null;
    submitAnswer: (optionId: number) => void;
    goBack: () => void;
    isComplete: boolean;
    progress: number;
    reset: () => void;
    loadQuestions: () => Promise<boolean>;
    isFirebaseReady: boolean;
}

export function useAssessment(): UseAssessmentReturn {
    const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answers, setAnswers] = useState<AnswerRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [result, setResult] = useState<AssessmentResult | null>(null);

    const currentQuestion = questions[currentIndex] || null;
    const isComplete = currentIndex >= questions.length && questions.length > 0;
    const progress = questions.length > 0 ? (currentIndex / questions.length) * 100 : 0;

    // Load questions on demand
    const loadQuestions = useCallback(async (): Promise<boolean> => {
        if (!isFirebaseConfigured) {
            setError('Firebase is not configured. Please add environment variables.');
            return false;
        }

        setIsLoading(true);
        setError(null);

        try {
            const fetchedQuestions = await fetchAssessmentQuestions();
            setQuestions(fetchedQuestions);
            return true;
        } catch (e: any) {
            setError(e.message || 'Failed to load questions');
            return false;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const submitAnswer = useCallback((optionId: number) => {
        if (!currentQuestion) return;

        const option = currentQuestion.options.find(o => o.id === optionId);
        if (!option) return;

        const newAnswer: AnswerRecord = {
            questionId: currentQuestion.id,
            optionId: optionId,
            score: option.point,
            domain: currentQuestion.domain,
            subDomain: currentQuestion.subDomain || null,
        };

        // Check if already answered (going back and changing)
        const existingIndex = answers.findIndex(a => a.questionId === currentQuestion.id);

        let updatedAnswers: AnswerRecord[];
        if (existingIndex >= 0) {
            updatedAnswers = [...answers];
            updatedAnswers[existingIndex] = newAnswer;
        } else {
            updatedAnswers = [...answers, newAnswer];
        }

        setAnswers(updatedAnswers);

        // Move to next question or complete
        if (currentIndex < questions.length - 1) {
            setCurrentIndex(currentIndex + 1);
        } else {
            // Calculate final result
            setResult(calculateScores(updatedAnswers));
            setCurrentIndex(questions.length); // Mark as complete
        }
    }, [currentQuestion, currentIndex, questions, answers]);

    const goBack = useCallback(() => {
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
        }
    }, [currentIndex]);

    const reset = useCallback(() => {
        setCurrentIndex(0);
        setAnswers([]);
        setResult(null);
        setError(null);
        setQuestions([]);
    }, []);

    return {
        questions,
        currentIndex,
        answers,
        isLoading,
        error,
        result,
        currentQuestion,
        submitAnswer,
        goBack,
        isComplete,
        progress,
        reset,
        loadQuestions,
        isFirebaseReady: isFirebaseConfigured,
    };
}

