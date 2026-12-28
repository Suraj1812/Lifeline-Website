import React, { useState, useEffect } from 'react';
import { isStagingMode } from '@/services/collectionNames';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Clock, ArrowRight, ChevronDown, ArrowLeft, Sparkles, Users, Star, Loader2 } from 'lucide-react';
import PageHero from '../components/PageHero';
import ResidentialProgramDetail from '../components/ResidentialProgramDetail';
import ProgramDatesSection from '../components/schedules/ProgramDatesSection';
import DynamicProgramPage from '../components/programs/DynamicProgramPage';
import { PROGRAMS, PROGRAM_FAQS } from '../constants';
import { AnimatedSection, premiumEase } from '../components/AnimatedText';
import { firestoreProgramsApi } from '../services/firestorePrograms';
import StoriesSwitchGate from '../components/StoriesSwitchGate';
import { Program } from '../types/program';
import { getDefaultSectionsForProgram, ensureCTASection, createSectionsFromProgramData } from '../constants/programTemplates';
import { useHoldPage } from '@/hooks/usePageLoading';

// Shown while the program is on its way, and while the stories switch is (see StoriesSwitchGate).
const LoadingProgram: React.FC = () => {
    useHoldPage(true);
    return (
        <div className="min-h-screen bg-brand-bg dark:bg-dark-bg flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-brand-primary" />
        </div>
    );
};
const loadingScreen = <LoadingProgram />;

const ProgramDetailPage: React.FC = () => {
    const { programId } = useParams<{ programId: string }>();
    const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
    const [firestoreProgram, setFirestoreProgram] = useState<Program | null>(null);
    const [loading, setLoading] = useState(true);

    // First, try to fetch from Firestore
    useEffect(() => {
        const fetchFirestoreProgram = async () => {
            if (!programId) {
                setLoading(false);
                return;
            }

            try {
                // Try to fetch by slug
                const program = await firestoreProgramsApi.getBySlug(programId);
                // The test site also shows an unpublished program, so a page can be checked before it goes live.
                if (program && (program.isPublished || isStagingMode)) {
                    setFirestoreProgram(program);
                }
            } catch (error) {
                console.error('Error fetching program from Firestore:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchFirestoreProgram();
    }, [programId]);

    // Show loading state
    if (loading) {
        return loadingScreen;
    }

    // If we found a Firestore program, use its sections directly (fully admin-configurable)
    if (firestoreProgram) {
        const sectionsWithCTA = ensureCTASection(firestoreProgram.sections || []);
        return (
            <StoriesSwitchGate fallback={loadingScreen}>
                <DynamicProgramPage program={{ ...firestoreProgram, sections: sectionsWithCTA }} />
            </StoriesSwitchGate>
        );
    }

    // Fallback to constants-based program
    const allPrograms = [...PROGRAMS.digital, ...PROGRAMS.residential];
    const program = allPrograms.find(p => p.id === programId);
    const faqs = PROGRAM_FAQS[programId as keyof typeof PROGRAM_FAQS] || [];

    if (!program) {
        return (
            <div className="min-h-screen bg-brand-bg dark:bg-dark-bg flex items-center justify-center">
                <div className="text-center">
                    <h1 className="text-3xl font-bold text-brand-text dark:text-dark-text mb-4">Program Not Found</h1>
                    <Link to="/programs" className="text-brand-primary hover:underline">
                        Back to Programs
                    </Link>
                </div>
            </div>
        );
    }

    const isDigital = PROGRAMS.digital.some(p => p.id === programId);
    const isResidential = PROGRAMS.residential.some(p => p.id === programId);

    // Check if we have a rich template for this program
    const templateSections = getDefaultSectionsForProgram(programId || '');
    const hasRichTemplate = templateSections.length > 0 &&
        templateSections.some(s => s.type === 'story' || s.type === 'journey' || s.type === 'transformation');

    // If we have a rich template, use DynamicProgramPage
    if (hasRichTemplate) {
        // Set up enrollment config based on program type
        // Digital programs with price use payment model, residential use contact
        const enrollmentConfig = isDigital && (program as any).price
            ? {
                model: 'payment' as const,
                priceInCents: parseInt((program as any).price.replace(/[^0-9]/g, '')) * 100,
                paymentButtonText: 'Enroll Now',
            }
            : {
                model: 'contact' as const,
                contactButtonText: 'Get Info',
            };

        const programWithSections: Program = {
            id: program.id,
            name: program.name,
            slug: program.id,
            tagline: program.tagline,
            description: program.tagline,
            type: isDigital ? 'digital' : 'residential',
            duration: program.duration,
            price: (program as any).price || '',
            originalPrice: (program as any).originalPrice,
            isPublished: true,
            isFeatured: false,
            showInNavigation: false,
            forWhom: (program as any).forWhom || '',
            sections: templateSections,
            enrollmentConfig,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        return (
            <StoriesSwitchGate fallback={loadingScreen}>
                <DynamicProgramPage program={programWithSections} />
            </StoriesSwitchGate>
        );
    }

    // Use enhanced residential detail view for residential programs with rich content
    if (isResidential && (program as any).detailedFeatures) {
        return <ResidentialProgramDetail program={program as any} />;
    }

    // For programs without rich templates, create sections from their features/outcomes
    const generatedSections = createSectionsFromProgramData(
        program.features,
        program.outcomes,
        "/photos/yoga-mat.webp"
    );

    // Set up enrollment config for generated programs too
    const generatedEnrollmentConfig = isDigital && (program as any).price
        ? {
            model: 'payment' as const,
            priceInCents: parseInt((program as any).price.replace(/[^0-9]/g, '')) * 100,
            paymentButtonText: 'Enroll Now',
        }
        : {
            model: 'contact' as const,
            contactButtonText: 'Get Info',
        };

    const generatedProgram: Program = {
        id: program.id,
        name: program.name,
        slug: program.id,
        tagline: program.tagline,
        description: program.tagline,
        type: isDigital ? 'digital' : 'residential',
        duration: program.duration,
        price: (program as any).price || '',
        originalPrice: (program as any).originalPrice,
        isPublished: true,
        isFeatured: false,
        showInNavigation: false,
        forWhom: (program as any).forWhom || '',
        sections: generatedSections,
        enrollmentConfig: generatedEnrollmentConfig,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };

    return (
        <StoriesSwitchGate fallback={loadingScreen}>
            <DynamicProgramPage program={generatedProgram} />
        </StoriesSwitchGate>
    );
};

export default ProgramDetailPage;
