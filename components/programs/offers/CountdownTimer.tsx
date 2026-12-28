import React, { useState, useEffect } from "react";
import { getTimeRemaining, TimeRemaining } from "../../../utils/offerUtils";

interface CountdownTimerProps {
  targetDate: string;
  variant?: "inline" | "badge";
  onExpire?: () => void;
}

export default function CountdownTimer({
  targetDate,
  variant = "inline",
  onExpire,
}: CountdownTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState<TimeRemaining | null>(() =>
    getTimeRemaining(targetDate)
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = getTimeRemaining(targetDate);
      setTimeRemaining(remaining);
      if (!remaining && onExpire) {
        onExpire();
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [targetDate, onExpire]);

  if (!timeRemaining) {
    return null;
  }

  // Format time string
  const formatTime = () => {
    if (timeRemaining.days > 0) {
      return `${timeRemaining.days}d ${timeRemaining.hours}h left`;
    }
    if (timeRemaining.hours > 0) {
      return `${timeRemaining.hours}h ${timeRemaining.minutes}m left`;
    }
    return `${timeRemaining.minutes}m ${timeRemaining.seconds}s left`;
  };

  // Urgency check
  const isUrgent = timeRemaining.totalSeconds < 24 * 60 * 60;

  if (variant === "badge") {
    return (
      <span
        className={`px-3 py-1 rounded-full text-sm font-medium ${
          isUrgent
            ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
            : "bg-gray-100 text-gray-700 dark:bg-dark-bgTertiary dark:text-gray-300"
        }`}
      >
        {formatTime()}
      </span>
    );
  }

  // Inline variant
  return (
    <span className={`font-medium tabular-nums ${isUrgent ? "text-brand-secondary" : ""}`}>
      {formatTime()}
    </span>
  );
}
