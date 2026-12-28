import { Timestamp } from 'firebase/firestore';

// Selfcare Assessment Product ID - DO NOT CHANGE
export const SELFCARE_PRODUCT_ID = 'E254zTTg3JKD1g9bUV1C';

// Domain definitions for scoring
export const DOMAINS = [
    { id: 1, name: 'Air' },
    { id: 2, name: 'Water' },
    { id: 3, name: 'Sunlight' },
    { id: 4, name: 'Exercise' },
    { id: 5, name: 'Rest' },
    { id: 6, name: 'Nutrition' },
    { id: 7, name: 'Trust' },
    { id: 8, name: 'Self Discipline' },
    { id: 9, name: 'Healthy Spaces' },
] as const;

export interface Option {
    id: number;
    optionText: string;
    point: number;
}

export interface QuestionDomain {
    id: number;
    name: string;
}

export interface QuestionSubDomain {
    id: number;
    name: string;
    domainId: number;
}

export interface AssessmentQuestion {
    id: number;
    number: number;
    productId: string;
    question: string;
    type: 'mcq';
    animationUrl?: string;
    imageUrl?: string;
    options: Option[];
    domain: QuestionDomain;
    subDomain?: QuestionSubDomain;
}

export interface DomainScore {
    domainId: number;
    domainName: string;
    domainScore: number;
}

export interface AnswerRecord {
    questionId: number;
    optionId: number;
    score: number;
    domain: QuestionDomain;
    subDomain?: QuestionSubDomain | null;
}

export interface AssessmentResult {
    overallScore: number;
    domainScores: DomainScore[];
}

// Firestore document types
export interface AssessmentDocument {
    assessmentId: string;
    userId: string;
    productId: string;
    isActive: boolean;
    isAssessmentCompleted: boolean;
    isAssessmentJourneyCompleted: boolean;
    isAdvisoryGenerated: boolean;
    isCoachingCall: boolean;
    assessmentScore: number | null;
    assessmentDomain: DomainScore[] | null;
    assessmentSubDomain: null;
    assessmentCreationDate: Timestamp;
    assessmentLastModifiedDate: Timestamp;
    assessmentTakenDate: Timestamp | null;
    additionalData: {
        questionAnswered: number;
        source?: 'website';
    };
    packageId: string;
    subscriptionId: string;
    assessmentAttachmentPath: string;
    assessmentSetId: string;
}

export interface UserAnswerDocument {
    answerId: string;
    assessmentId: string;
    userId: string;
    productId: string;
    questionId: number;
    optionId: number;
    score: number;
    answerType: 'mcq';
    answerText: string;
    domain: {
        id: number;
        name: string;
    };
    subDomain: {
        id?: number;
        name?: string;
        domainId?: number;
        productId?: string;
    } | null;
    timestamp: Timestamp;
}
