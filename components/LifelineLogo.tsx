import React from 'react';
import { motion } from 'framer-motion';

interface LifelineLogoProps {
    variant?: 'light' | 'dark'; // light = for dark backgrounds, dark = for light backgrounds
    size?: 'sm' | 'md' | 'lg' | 'xl';
    showText?: boolean;
    showSubtext?: boolean;
    animated?: boolean;
    className?: string;
}

export const LifelineLogo: React.FC<LifelineLogoProps> = ({
    variant = 'dark',
    size = 'md',
    showText = true,
    showSubtext = false,
    animated = true,
    className = ''
}) => {
    // Size configurations
    const sizes = {
        sm: { icon: 24, text: 'text-lg', subtext: 'text-[8px]' },
        md: { icon: 32, text: 'text-xl', subtext: 'text-[10px]' },
        lg: { icon: 48, text: 'text-3xl', subtext: 'text-xs' },
        xl: { icon: 64, text: 'text-4xl', subtext: 'text-sm' },
    };

    const currentSize = sizes[size];

    // Colors based on variant
    const colors = {
        light: {
            leaf: '#9DC44D', // Lime green
            person: '#FFFFFF',
            text: '#FFFFFF',
            subtext: '#9DC44D',
        },
        dark: {
            leaf: '#9DC44D', // Lime green (same)
            person: '#6B9AC4', // Blue-ish for light background
            text: '#4A7C9B', // Teal blue
            subtext: '#9DC44D',
        },
    };

    const currentColors = colors[variant];

    // Animation variants
    const heartAnimation = animated ? {
        initial: { scale: 0, rotate: -180 },
        animate: {
            scale: 1,
            rotate: 0,
            transition: { type: 'spring', stiffness: 200, damping: 15, delay: 0.1 }
        }
    } : {};

    const personAnimation = animated ? {
        initial: { opacity: 0, y: 10 },
        animate: {
            opacity: 1,
            y: 0,
            transition: { delay: 0.4, duration: 0.5 }
        }
    } : {};

    const textAnimation = animated ? {
        initial: { opacity: 0, x: -20 },
        animate: {
            opacity: 1,
            x: 0,
            transition: { delay: 0.3, duration: 0.5 }
        }
    } : {};

    const subtextAnimation = animated ? {
        initial: { opacity: 0 },
        animate: {
            opacity: 1,
            transition: { delay: 0.6, duration: 0.4 }
        }
    } : {};

    return (
        <div className={`flex items-center gap-1 ${className}`}>
            {/* Heart Icon with Person */}
            <motion.svg
                viewBox="0 0 50 50"
                width={currentSize.icon}
                height={currentSize.icon}
                className="flex-shrink-0"
                {...(animated ? { initial: "initial", animate: "animate" } : {})}
            >
                {/* Main heart/leaf shape */}
                <motion.path
                    d="M25 45 
                       C15 35, 5 28, 8 18 
                       C10 10, 18 8, 25 15 
                       C32 8, 40 10, 42 18 
                       C45 28, 35 35, 25 45Z"
                    fill={currentColors.leaf}
                    style={{ transition: 'fill 0.3s ease' }}
                    variants={heartAnimation}
                />

                {/* Top curved leaf accent */}
                <motion.path
                    d="M30 12 
                       C35 8, 42 10, 44 16 
                       C46 22, 42 26, 36 24 
                       C40 20, 38 14, 30 12Z"
                    fill={currentColors.leaf}
                    style={{ transition: 'fill 0.3s ease', opacity: 0.9 }}
                    variants={heartAnimation}
                />

                {/* Inner leaf curve */}
                <motion.path
                    d="M20 18 
                       C25 14, 32 16, 34 22 
                       C30 20, 24 20, 20 18Z"
                    fill={variant === 'light' ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.4)'}
                    style={{ transition: 'fill 0.3s ease' }}
                    variants={heartAnimation}
                />

                {/* Person figure - head */}
                <motion.circle
                    cx="25"
                    cy="24"
                    r="3.5"
                    fill={currentColors.person}
                    style={{ transition: 'fill 0.3s ease' }}
                    variants={personAnimation}
                />

                {/* Person figure - body with raised arms */}
                <motion.path
                    d="M25 28 
                       L25 36 
                       M25 30 
                       L19 25 
                       M25 30 
                       L31 25
                       M25 36
                       L21 42
                       M25 36
                       L29 42"
                    stroke={currentColors.person}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                    style={{ transition: 'stroke 0.3s ease' }}
                    variants={personAnimation}
                />
            </motion.svg>

            {/* Text */}
            {showText && (
                <motion.div
                    className="flex flex-col"
                    variants={textAnimation}
                    {...(animated ? { initial: "initial", animate: "animate" } : {})}
                >
                    <span
                        className={`font-serif italic font-bold ${currentSize.text} leading-none`}
                        style={{
                            color: currentColors.text,
                            transition: 'color 0.3s ease',
                            fontFamily: "'Playfair Display', 'Georgia', serif"
                        }}
                    >
                        Lifeline
                    </span>
                    {showSubtext && (
                        <motion.span
                            className={`font-sans tracking-[0.2em] uppercase ${currentSize.subtext} leading-tight`}
                            style={{
                                color: currentColors.subtext,
                                transition: 'color 0.3s ease'
                            }}
                            variants={subtextAnimation}
                            {...(animated ? { initial: "initial", animate: "animate" } : {})}
                        >
                            Wellness Institute
                        </motion.span>
                    )}
                </motion.div>
            )}
        </div>
    );
};

// Small icon-only version for favicons, app icons, etc.
export const LifelineIcon: React.FC<{
    size?: number;
    variant?: 'light' | 'dark';
    animated?: boolean;
    className?: string;
}> = ({ size = 32, variant = 'dark', animated = true, className = '' }) => {
    const colors = {
        light: { leaf: '#9DC44D', person: '#FFFFFF' },
        dark: { leaf: '#9DC44D', person: '#6B9AC4' },
    };
    const c = colors[variant];

    return (
        <motion.svg
            viewBox="0 0 50 50"
            width={size}
            height={size}
            className={className}
            initial={animated ? { scale: 0, rotate: -180 } : undefined}
            animate={animated ? { scale: 1, rotate: 0 } : undefined}
            transition={animated ? { type: 'spring', stiffness: 200, damping: 15 } : undefined}
        >
            {/* Heart/leaf shape */}
            <path
                d="M25 45 
                   C15 35, 5 28, 8 18 
                   C10 10, 18 8, 25 15 
                   C32 8, 40 10, 42 18 
                   C45 28, 35 35, 25 45Z"
                fill={c.leaf}
                style={{ transition: 'fill 0.3s ease' }}
            />

            {/* Top leaf accent */}
            <path
                d="M30 12 
                   C35 8, 42 10, 44 16 
                   C46 22, 42 26, 36 24 
                   C40 20, 38 14, 30 12Z"
                fill={c.leaf}
                style={{ transition: 'fill 0.3s ease', opacity: 0.9 }}
            />

            {/* Person head */}
            <motion.circle
                cx="25"
                cy="24"
                r="3.5"
                fill={c.person}
                style={{ transition: 'fill 0.3s ease' }}
                initial={animated ? { opacity: 0 } : undefined}
                animate={animated ? { opacity: 1 } : undefined}
                transition={animated ? { delay: 0.3 } : undefined}
            />

            {/* Person body */}
            <motion.path
                d="M25 28 L25 36 M25 30 L19 25 M25 30 L31 25 M25 36 L21 42 M25 36 L29 42"
                stroke={c.person}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                style={{ transition: 'stroke 0.3s ease' }}
                initial={animated ? { opacity: 0 } : undefined}
                animate={animated ? { opacity: 1 } : undefined}
                transition={animated ? { delay: 0.3 } : undefined}
            />
        </motion.svg>
    );
};

export default LifelineLogo;
