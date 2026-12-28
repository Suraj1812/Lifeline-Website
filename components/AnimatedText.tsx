import React from 'react';
import { motion, Variants } from 'framer-motion';
import { useReliableInView } from '../hooks/useReliableInView';

// Premium easing curve
export const premiumEase: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const smoothEase: [number, number, number, number] = [0.4, 0, 0.2, 1];

// Word-by-word reveal animation variants
export const wordRevealContainer: Variants = {
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.08,
            delayChildren: 0.1,
        },
    },
};

export const wordRevealChild: Variants = {
    hidden: {
        opacity: 0,
        y: 20,
    },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.6,
            ease: premiumEase,
        },
    },
};

// Fade up with blur
export const fadeUpBlur: Variants = {
    hidden: {
        opacity: 0,
        y: 30,
    },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.8,
            ease: premiumEase,
        },
    },
};

// Staggered card container
export const staggerContainer = (delay = 0): Variants => ({
    hidden: { opacity: 0 },
    visible: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1,
            delayChildren: delay,
        },
    },
});

// Card entrance with blur
export const cardReveal: Variants = {
    hidden: {
        opacity: 0,
        y: 40,
    },
    visible: {
        opacity: 1,
        y: 0,
        transition: {
            duration: 0.7,
            ease: premiumEase,
        },
    },
};

// Scale reveal
export const scaleReveal: Variants = {
    hidden: {
        opacity: 0,
    },
    visible: {
        opacity: 1,
        transition: {
            duration: 0.8,
            ease: premiumEase,
        },
    },
};

// Slide in from side
export const slideInLeft: Variants = {
    hidden: {
        opacity: 0,
        x: -60,
    },
    visible: {
        opacity: 1,
        x: 0,
        transition: {
            duration: 0.8,
            ease: premiumEase,
        },
    },
};

export const slideInRight: Variants = {
    hidden: {
        opacity: 0,
        x: 60,
    },
    visible: {
        opacity: 1,
        x: 0,
        transition: {
            duration: 0.8,
            ease: premiumEase,
        },
    },
};

// Text reveal component - word by word
interface AnimatedTextProps {
    text: string;
    className?: string;
    highlightWords?: string[];
    highlightClassName?: string;
    delay?: number;
}

/** A heading. It is there from the start: text that has to animate in cannot be read while it does. */
export const AnimatedText: React.FC<AnimatedTextProps> = ({ text, className }) => (
    <span className={className}>{text}</span>
);

// Character-by-character typewriter effect
interface TypewriterTextProps {
    text: string;
    className?: string;
    delay?: number;
    speed?: number;
}

export const TypewriterText: React.FC<TypewriterTextProps> = ({
    text,
    className = "",
    delay = 0,
    speed = 0.05,
}) => {
    const characters = Array.from(text);
    const { ref, isVisible } = useReliableInView({ once: true });

    return (
        <motion.span
            ref={ref}
            className={className}
            initial="hidden"
            animate={isVisible ? "visible" : "hidden"}
            variants={{
                hidden: { opacity: 0 },
                visible: {
                    opacity: 1,
                    transition: {
                        staggerChildren: speed,
                        delayChildren: delay,
                    },
                },
            }}
        >
            {characters.map((char, index) => (
                <motion.span
                    key={index}
                    className="inline-block"
                    style={{ display: char === " " ? "inline" : "inline-block" }}
                    variants={{
                        hidden: { opacity: 0, y: 10 },
                        visible: {
                            opacity: 1,
                            y: 0,
                            transition: { duration: 0.3, ease: smoothEase },
                        },
                    }}
                >
                    {char === " " ? "\u00A0" : char}
                </motion.span>
            ))}
        </motion.span>
    );
};

// Section wrapper with reveal animation
interface AnimatedSectionProps {
    children: React.ReactNode;
    className?: string;
    delay?: number;
}

export const AnimatedSection: React.FC<AnimatedSectionProps> = ({
    children,
    className = "",
    delay = 0,
}) => {
    const { ref, isVisible } = useReliableInView({ once: true });

    return (
        <motion.div
            ref={ref}
            className={className}
            initial={{ opacity: 0, y: 12 }}
            animate={isVisible ? {
                opacity: 1,
                y: 0,
                transition: {
                    duration: 0.5,
                    ease: premiumEase,
                    delay: Math.min(delay, 0.1),
                },
            } : undefined}
        >
            {children}
        </motion.div>
    );
};

// Animated card wrapper for async-loaded content grids
interface AnimatedCardProps {
    children: React.ReactNode;
    className?: string;
    index?: number;
    delay?: number;
}

export const AnimatedCard: React.FC<AnimatedCardProps> = ({
    children,
    className = "",
    index = 0,
    delay = 0,
}) => {
    const { ref, isVisible } = useReliableInView({ once: true });

    return (
        <motion.div
            ref={ref}
            className={className}
            initial={{ opacity: 0, y: 12 }}
            animate={isVisible ? {
                opacity: 1,
                y: 0,
                transition: {
                    delay: Math.min(delay + index * 0.05, 0.2),
                    duration: 0.5,
                    ease: premiumEase,
                },
            } : undefined}
        >
            {children}
        </motion.div>
    );
};

export default AnimatedText;
