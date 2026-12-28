import {
    doc,
    getDoc,
    collection,
    writeBatch,
    Timestamp,
    query,
    where,
    getDocs
} from 'firebase/firestore';
import { db } from './firebase';
import {
    SELFCARE_PRODUCT_ID,
    DOMAINS,
    AssessmentQuestion,
    AnswerRecord,
    DomainScore,
    AssessmentResult
} from '../types/assessment';

/**
 * Fetch assessment questions from Firestore
 */
export async function fetchAssessmentQuestions(): Promise<AssessmentQuestion[]> {
    if (!db) {
        throw new Error('Firebase not configured');
    }

    const productDoc = await getDoc(doc(db, 'products', SELFCARE_PRODUCT_ID));

    if (!productDoc.exists()) {
        throw new Error('Assessment product not found');
    }

    const product = productDoc.data();
    const questions: AssessmentQuestion[] = (product.questions || [])
        .filter((q: any) => q.id && q.question && q.options?.length > 0)
        .sort((a: any, b: any) => a.number - b.number);

    return questions;
}

/**
 * Calculate scores from answers
 */
export function calculateScores(answers: AnswerRecord[]): AssessmentResult {
    if (answers.length === 0) {
        return { overallScore: 0, domainScores: [] };
    }

    // Overall score
    const overallScore = answers.reduce((sum, a) => sum + a.score, 0) / answers.length;

    // Domain scores
    const domainScores: DomainScore[] = DOMAINS.map(domain => {
        const domainAnswers = answers.filter(a => a.domain.id === domain.id);
        const domainScore = domainAnswers.length > 0
            ? domainAnswers.reduce((sum, a) => sum + a.score, 0) / domainAnswers.length
            : 0;

        return {
            domainId: domain.id,
            domainName: domain.name,
            domainScore: domainScore,
        };
    });

    return { overallScore, domainScores };
}

/**
 * Get score interpretation and feedback
 */
export function getScoreFeedback(score: number): { level: string; message: string; color: string } {
    if (score >= 4.5) {
        return {
            level: 'Excellent',
            message: "Hooray for a perfect score! You've truly mastered the art of selfcare.",
            color: '#4CAF50'
        };
    } else if (score >= 4) {
        return {
            level: 'Excellent',
            message: "Congratulations! Your commitment to selfcare shines bright.",
            color: '#4CAF50'
        };
    } else if (score >= 3) {
        return {
            level: 'Good',
            message: "You're on the right track! Enhance your selfcare routine to unlock its transformative power.",
            color: '#FFC107'
        };
    } else if (score >= 2) {
        return {
            level: 'Needs Improvement',
            message: "Your selfcare is getting a boost! Dive into discovering simple ways to elevate your well-being.",
            color: '#FF9800'
        };
    } else {
        return {
            level: 'Requires Attention',
            message: "You're at the beginning of your selfcare journey. Let's embark together, nurturing your well-being.",
            color: '#F44336'
        };
    }
}

/**
 * Create assessment record and save all answers atomically
 * Call this AFTER phone auth is complete
 */
export async function saveAssessmentToFirestore(
    userId: string,
    answers: AnswerRecord[],
    questions: AssessmentQuestion[]
): Promise<{ assessmentId: string; result: AssessmentResult }> {
    if (!db) {
        throw new Error('Firebase not configured');
    }

    const batch = writeBatch(db);
    const now = Timestamp.now();

    // Generate assessment ID
    const assessmentRef = doc(collection(db, 'assessment'));
    const assessmentId = assessmentRef.id;

    // Calculate scores
    const result = calculateScores(answers);

    // Create assessment document
    const assessmentData = {
        assessmentId: assessmentId,
        userId: userId,
        productId: SELFCARE_PRODUCT_ID,
        isActive: true,
        isAssessmentCompleted: true,
        isAssessmentJourneyCompleted: false,
        isAdvisoryGenerated: false,
        isCoachingCall: false,
        assessmentScore: result.overallScore,
        assessmentDomain: result.domainScores.map(d => ({
            domainId: d.domainId,
            domainName: d.domainName,
            domainScore: d.domainScore,
        })),
        assessmentSubDomain: null,
        assessmentCreationDate: now,
        assessmentLastModifiedDate: now,
        assessmentTakenDate: now,
        additionalData: {
            questionAnswered: answers.length,
            source: 'website',
        },
        packageId: '',
        subscriptionId: '',
        assessmentAttachmentPath: '',
        assessmentSetId: '',
    };

    batch.set(assessmentRef, assessmentData);

    // Create answer documents
    answers.forEach((answer) => {
        const answerId = `${assessmentId}_${answer.questionId}`;
        const answerRef = doc(db, 'users_answers', answerId);

        const answerData = {
            answerId: answerId,
            assessmentId: assessmentId,
            userId: userId,
            productId: SELFCARE_PRODUCT_ID,
            questionId: answer.questionId,
            optionId: answer.optionId,
            score: answer.score,
            answerType: 'mcq',
            answerText: '',
            domain: {
                id: answer.domain.id,
                name: answer.domain.name,
            },
            subDomain: answer.subDomain ? {
                id: answer.subDomain.id,
                name: answer.subDomain.name,
                domainId: answer.subDomain.domainId,
                productId: SELFCARE_PRODUCT_ID,
            } : null,
            timestamp: now,
        };

        batch.set(answerRef, answerData);
    });

    // Commit all writes atomically
    await batch.commit();

    return { assessmentId, result };
}

/**
 * Check if user has existing completed selfcare assessment
 */
export async function checkExistingAssessment(userId: string): Promise<boolean> {
    if (!db) return false;

    const q = query(
        collection(db, 'assessment'),
        where('userId', '==', userId),
        where('productId', '==', SELFCARE_PRODUCT_ID),
        where('isAssessmentCompleted', '==', true)
    );

    const snapshot = await getDocs(q);
    return !snapshot.empty;
}
