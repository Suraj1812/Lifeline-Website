import React, { useState, useEffect } from 'react';
import SwipeDots from '@/components/common/SwipeDots';
import MotionInView from './MotionInView';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import '@/styles/home.css';
import { AnimatedText, premiumEase } from './AnimatedText';
import { firestoreSchedulesApi } from '../services/firestoreSchedules';
import { firestoreProgramsApi } from '../services/firestorePrograms';
import { ProgramSchedule } from '../types/programSchedule';
import { Program, HeroSection } from '../types/program';
import { trackEventRegisterClick } from '@/services/analytics';
import { fetchKyhCamps } from '../hooks/useKyhCampDates';
import { toLocalDateKey } from '@/utils/campDates';
import { formatBatchDay, formatBatchEnd, formatEnrollBy } from '@/utils/programSchedule';
import { lightPhoto } from '@/utils/lightPhoto';
import { useHoldPage } from '@/hooks/usePageLoading';

type DisplaySchedule = ProgramSchedule & {
    isKyhCamp?: boolean;
    bookingUrl?: string;
};

interface UpcomingEventsProps {
    hideViewAllLink?: boolean;
}

// Default fallback image
const DEFAULT_PROGRAM_IMAGE = '/photos/community.webp';

// Extract hero image from program data
const getHeroImageFromProgram = (program: Program): string => {
    // First check the direct heroImage field
    if (program.heroImage) {
        return program.heroImage;
    }
    // Then check the hero section's backgroundImage
    const heroSection = program.sections?.find(s => s.type === 'hero') as HeroSection | undefined;
    if (heroSection?.backgroundImage) {
        return heroSection.backgroundImage;
    }
    return DEFAULT_PROGRAM_IMAGE;
};

const UpcomingEvents: React.FC<UpcomingEventsProps> = ({ hideViewAllLink = false }) => {
    const navigate = useNavigate();
    const [schedules, setSchedules] = useState<DisplaySchedule[]>([]);
    const [programImages, setProgramImages] = useState<Record<string, string>>({});
    const [loading, setLoading] = useState(true);
    useHoldPage(loading);

    useEffect(() => {
        const fetchSchedulesAndPrograms = async () => {
            try {
                // Fetch both in parallel
                const [upcoming, kyhCamps] = await Promise.all([
                    // Every open schedule, not the first 10: a run of weekly Detox batches
                    // would otherwise push the residential dates out of the list.
                    firestoreSchedulesApi.getUpcoming(),
                    fetchKyhCamps(),
                ]);

                // Transform KYH camps into DisplaySchedule shape (max 1 to prevent flooding)
                const kyhSchedules: DisplaySchedule[] = kyhCamps.length > 0
                    ? [{
                        id: `kyh-${kyhCamps[0].eventTypeId}-${kyhCamps[0].date}`,
                        programId: 'kyh',
                        programType: 'digital' as const,
                        programName: 'Know Your Health',
                        startDate: kyhCamps[0].date,
                        endDate: kyhCamps[0].date,
                        capacity: 0,
                        enrolledCount: 0,
                        status: 'upcoming' as const,
                        location: kyhCamps[0].location,
                        isVisible: true,
                        isFeatured: false,
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                        isKyhCamp: true,
                        bookingUrl: kyhCamps[0].bookingUrl,
                    }]
                    : [];

                const allSchedules: DisplaySchedule[] = [...upcoming, ...kyhSchedules];

                if (allSchedules.length > 0) {
                    // Split by type
                    const residential = allSchedules.filter(s => s.programType === 'residential');
                    const kyh = allSchedules.filter(s => s.isKyhCamp);
                    const digital = allSchedules.filter(s => s.programType !== 'residential' && !s.isKyhCamp);

                    const byDate = (a: DisplaySchedule, b: DisplaySchedule) =>
                        a.startDate.localeCompare(b.startDate);
                    residential.sort(byDate);
                    digital.sort(byDate);
                    kyh.sort(byDate);

                    // Build top 3: guarantee 1 digital slot, allow max 1 KYH, rest residential
                    let topSchedules: DisplaySchedule[];
                    if (kyh.length > 0 && residential.length > 0 && digital.length > 0) {
                        topSchedules = [residential[0], digital[0], kyh[0]];
                    } else if (kyh.length > 0 && residential.length >= 2) {
                        topSchedules = [...residential.slice(0, 2), kyh[0]];
                    } else if (kyh.length > 0 && digital.length > 0) {
                        topSchedules = [digital[0], kyh[0], ...(residential.length > 0 ? [residential[0]] : digital.slice(1, 2))].slice(0, 3);
                    } else if (digital.length > 0 && residential.length >= 2) {
                        topSchedules = [...residential.slice(0, 2), ...digital.slice(0, 1)];
                    } else if (digital.length > 0 && residential.length === 1) {
                        topSchedules = [...residential.slice(0, 1), ...digital.slice(0, 2)];
                    } else {
                        topSchedules = [...residential, ...digital, ...kyh].slice(0, 3);
                    }

                    // Sort final selection by date
                    topSchedules.sort(byDate);
                    setSchedules(topSchedules);

                    // Fetch program data to get hero images
                    const uniqueProgramIds = [...new Set(topSchedules.map(s => s.programId))];
                    const images: Record<string, string> = {};

                    await Promise.all(
                        uniqueProgramIds.map(async (programId) => {
                            try {
                                const program = await firestoreProgramsApi.getBySlug(programId);
                                if (program) {
                                    images[programId] = getHeroImageFromProgram(program);
                                }
                            } catch (error) {
                                console.error(`Error fetching program ${programId}:`, error);
                            }
                        })
                    );

                    setProgramImages(images);
                }
            } catch (error) {
                console.error('Error fetching schedules:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchSchedulesAndPrograms();
    }, []);

    const handleRegister = (schedule: DisplaySchedule) => {
        trackEventRegisterClick(schedule);
        if (schedule.isKyhCamp && schedule.bookingUrl) {
            navigate(schedule.bookingUrl);
        } else {
            navigate(`/programs/${schedule.programId}/enroll?scheduleId=${schedule.id}`);
        }
    };

    if (loading) {
        return (
            <section className="events">
                <div className="section-wait"><Loader2 className="animate-spin" aria-hidden="true" /></div>
            </section>
        );
    }

    if (schedules.length === 0) {
        return null; // Don't show section if no schedules
    }

    // The viewer's own day: the same clock the schedule service uses for its cut-off rule.
    const todayKey = toLocalDateKey(new Date());

    return (
        <section className="events">
            <div className="events-head">
                <div>
                    <p className="kicker">Upcoming Programs</p>
                    <h2 className="display"><AnimatedText text="Join Our Next Batch" /></h2>
                </div>
                {!hideViewAllLink && (
                    <Link to="/programs" className="more">View All Programs <ArrowRight size={18} aria-hidden="true" /></Link>
                )}
            </div>

            <ol className="events-list">
                {schedules.map((schedule, idx) => {
                    const spotsLeft = Math.max(0, schedule.capacity - schedule.enrolledCount);
                    const image = programImages[schedule.programId] || DEFAULT_PROGRAM_IMAGE;
                    const endLabel = formatBatchEnd(schedule.startDate, schedule.endDate);
                    const deadline = schedule.isKyhCamp
                        ? undefined
                        : formatEnrollBy(
                            schedule.lastEnrollmentDate,
                            todayKey,
                            schedule.programType === 'residential' ? 'reserve' : 'enroll',
                        );

                    return (
                        <MotionInView
                            as="li"
                            key={schedule.id}
                            initial={{ opacity: 0, y: 40 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.08, duration: 1, ease: premiumEase }}
                            className="event"
                        >
                            {/* Start day leads; the end follows in lighter text */}
                            <p className="event-when">
                                <span>{endLabel ? `Starts ${formatBatchDay(schedule.startDate)}` : formatBatchDay(schedule.startDate)}</span>
                                {endLabel && <small>· ends {endLabel}</small>}
                            </p>
                            <div className="event-photo"><img src={lightPhoto(image)} alt={schedule.programName} loading="lazy" /></div>
                            <div className="event-what">
                                <p className="event-kind">{schedule.isKyhCamp ? 'KYH Camp' : schedule.programType === 'residential' ? 'Residential' : 'Digital'}</p>
                                <h3>{schedule.programName}</h3>
                                <ul>
                                    {deadline && <li>{deadline}</li>}
                                    <li>{schedule.location || (schedule.programType === 'digital' ? 'Online' : 'Knoxville, IL')}</li>
                                    {!schedule.isKyhCamp && <li>{spotsLeft > 0 ? `${spotsLeft} spots left` : 'Fully booked'}</li>}
                                </ul>
                            </div>
                            <div className="event-act">
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => handleRegister(schedule)}
                                    disabled={!schedule.isKyhCamp && spotsLeft === 0}
                                >
                                    {schedule.isKyhCamp ? 'Book Assessment' : spotsLeft > 0 ? 'Reserve Your Spot' : 'Sold Out'}
                                    <ArrowRight size={20} aria-hidden="true" />
                                </button>
                                <Link to={`/programs/${schedule.programId}`} className="more">
                                    View Full Details <ArrowRight size={16} aria-hidden="true" />
                                </Link>
                            </div>
                        </MotionInView>
                    );
                })}
            </ol>
            <SwipeDots />
        </section>
    );
};

export default UpcomingEvents;
